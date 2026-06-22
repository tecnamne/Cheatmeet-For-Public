import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { csrfLogger } from "@/lib/loggers/csrfLogger";

const DEFAULT_BACKEND_BASE = "https://interview-copilot.example.com/api";
const BACKEND_REFRESH_ENDPOINT =
  process.env.BACKEND_REFRESH_ENDPOINT ?? "backend/auth/refresh";
/** Header name forwarded from the client to upstream when CSRF token is present. */
const CSRF_HEADER = "x-csrf-token";

/**
 * Proxies requests to the backend while handling auth and token refresh mechanics.
 */
// Overloaded signatures (EN in code, RU for logs):
// 1) Legacy: proxyRequestWithAuth(request, 'backend/path', 'GET', body?)
// 2) New unified: proxyRequestWithAuth('backend/path', request, { method?: 'GET'|'POST'|..., body?: any })
export async function proxyRequestWithAuth(
  request: NextRequest,
  backendPath: string,
  method?: string,
  body?: Record<string, unknown>,
): Promise<NextResponse>;
export async function proxyRequestWithAuth(
  backendPath: string,
  request: NextRequest,
  options?: { method?: string; body?: Record<string, unknown> },
): Promise<NextResponse>;
export async function proxyRequestWithAuth(
  arg1: NextRequest | string,
  arg2: string | NextRequest,
  arg3?: string | { method?: string; body?: Record<string, unknown> },
  arg4?: Record<string, unknown>,
): Promise<NextResponse> {
  // Normalize arguments
  let request: NextRequest;
  let backendPath: string;
  let method: string = "GET";
  let body: Record<string, unknown> | undefined;

  if (typeof arg1 !== "string") {
    // Legacy signature
    request = arg1;
    backendPath = arg2 as string;
    if (typeof arg3 === "string") method = arg3;
    if (arg4) body = arg4;
  } else {
    // New signature
    backendPath = arg1;
    request = arg2 as NextRequest;
    if (arg3 && typeof arg3 === "object") {
      method = arg3.method || "GET";
      body = arg3.body;
    }
  }

  // Hop counter (detect nested proxy passes) — read incoming hop header if present
  const incomingHop = (request.headers.get("x-proxy-hop") || "0").replace(
    /[^0-9]/g,
    "",
  );
  const hop = (parseInt(incomingHop || "0", 10) || 0) + 1;

  // Production: логируем только критичные ошибки

  try {
    // Получаем токены из HttpOnly cookies (разрешаем обновление access через refresh)
    const cookieStore = await cookies();
    let accessToken = cookieStore.get("access_token")?.value;
    let refreshToken = cookieStore.get("refresh_token")?.value;
    const pendingTokens: PendingTokensState = {};
    const refreshSetCookieHeaders: string[] = [];

    // --- Backend base URL resolution ---
    // Prefer explicit BACKEND_URL (e.g. https://backend:8000/api) to avoid self-proxy on prod
    // Fallback to public domain only if env not provided (mainly for local dev convenience)
    const explicitBase =
      process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL;
    // Remove trailing slashes
    const normalizedBase = (
      explicitBase ? explicitBase : DEFAULT_BACKEND_BASE
    ).replace(/\/$/, "");
    // If explicitBase already ends with /api and backendPath begins with backend/, avoid double /api
    // We assume backendPath already starts WITHOUT leading slash (as enforced by callers)
    const url = `${normalizedBase}/${backendPath}`;

    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");

    const originalCookieHeader = request.headers.get("cookie") || "";
    const cookieMap = parseCookieHeader(originalCookieHeader);
    if (refreshToken) {
      cookieMap.set("refresh_token", refreshToken);
    }

    const csrfToken = request.headers.get(CSRF_HEADER);

    console.warn("🔍 Token check:", {
      backendPath,
      hop,
      hasAccessToken: Boolean(accessToken),
      hasRefreshToken: Boolean(refreshToken),
      hasCsrfToken: Boolean(csrfToken),
      accessTokenPreview: accessToken ? `${accessToken.slice(0, 20)}...` : null,
    });

    if (!accessToken && refreshToken) {
      console.warn("🔄 Access token missing, attempting refresh...", {
        backendPath,
        hop,
        hasCsrfToken: Boolean(csrfToken),
      });

      const refreshed = await attemptTokensRefresh({
        normalizedBase,
        refreshToken,
        hop,
        backendPath,
        cookieMap,
        csrfToken,
        origin,
        referer,
      });

      if (refreshed) {
        accessToken = refreshed.accessToken;
        if (refreshed.refreshToken) {
          refreshToken = refreshed.refreshToken;
          cookieMap.set("refresh_token", refreshToken);
          pendingTokens.refreshToken = refreshed.refreshToken;
        }
        cookieMap.set("access_token", accessToken);
        pendingTokens.accessToken = refreshed.accessToken;
        if (refreshed.setCookieHeaders.length) {
          refreshSetCookieHeaders.push(...refreshed.setCookieHeaders);
        }
      } else {
        const response = NextResponse.json(
          {
            success: false,
            error: "Требуется повторная авторизация",
            requireAuth: true,
            _meta: { hop, source: "proxy", phase: "pre-refresh-failed" },
          },
          { status: 401 },
        );
        appendPendingCookies(response, pendingTokens, refreshSetCookieHeaders);
        return response;
      }
    }

    if (accessToken) {
      cookieMap.set("access_token", accessToken);
    }

    if (!accessToken) {
      console.error("❌ Токен доступа не найден в cookies");
      const response = NextResponse.json(
        {
          success: false,
          error: "Токен доступа не найден",
          requireAuth: true,
          _meta: { hop, source: "proxy", phase: "no-access-token" },
        },
        { status: 401 },
      );
      appendPendingCookies(response, pendingTokens, refreshSetCookieHeaders);
      return response;
    }

    // Detect potential self-proxy (frontend domain == backend host) for /api/backend/* routes in production
    try {
      const reqHost = (request.headers.get("host") || "").toLowerCase();
      const backendHost = new URL(normalizedBase).host.toLowerCase();
      const selfProxy = reqHost && backendHost && reqHost === backendHost;
      if (selfProxy && backendPath.startsWith("backend/")) {
        console.warn(
          "⚠️ self-proxy detected: frontend and backend share host. Consider setting BACKEND_URL to internal upstream to prevent recursion.",
          {
            reqHost,
            backendHost,
            backendPath,
            hop,
          },
        );
      }
    } catch {
      /* noop */
    }

    // Подготавливаем опции запроса
    const serializedCookieHeader = serializeCookieMap(cookieMap);

    const baseHeaders: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json, text/plain, */*",
    };
    if (method !== "GET") {
      baseHeaders["Content-Type"] = "application/json";
    }

    // Передаем Origin и Referer для CSRF защиты бэкенда
    if (origin) {
      baseHeaders["Origin"] = origin;
    }
    if (referer) {
      baseHeaders["Referer"] = referer;
    }

    // Передаем CSRF токен если он есть в оригинальном запросе
    // Forward CSRF token so upstream endpoints can enforce double submit cookie flow.
    if (csrfToken) {
      baseHeaders["X-CSRF-Token"] = csrfToken;
      csrfLogger.debug("Пробрасываем CSRF токен к бэкенду", {
        backendPath,
        hop,
      });
    }

    // 🔥 КРИТИЧНО: Пробрасываем все cookies от клиента к бэкенду (включая csrftoken для Django)
    // Django CSRF защита требует cookie csrftoken + заголовок X-CSRF-Token с тем же значением
    if (serializedCookieHeader) {
      baseHeaders["Cookie"] = serializedCookieHeader;
      console.warn("🍪 Пробрасываем cookies к бэкенду:", {
        backendPath,
        hop,
        hasCsrfToken: serializedCookieHeader.includes("csrftoken"),
      });
    }

    // Настраиваем таймаут для fetch запроса (защита от зависших соединений)
    // WebSocket токены требуют больше времени из-за потенциальной нагрузки на бэкенд
    const timeoutMs = backendPath.includes("ws-token") ? 60000 : 30000;
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      abortController.abort();
      console.error(`⏱️ Backend request timeout after ${timeoutMs}ms`, {
        backendPath,
        method,
        hop,
      });
    }, timeoutMs);

    const fetchOptions: RequestInit & { duplex?: string } = {
      method,
      headers: baseHeaders,
      // Disable Next.js fetch cache for auth-protected dynamic resources
      cache: "no-store",
      signal: abortController.signal,
    };

    // Добавляем body если есть
    if (body && method !== "GET") {
      fetchOptions.body = JSON.stringify(body);
      // Для streaming body (включая JSON) нужно указать duplex
      fetchOptions.duplex = "half";
    } else if (method !== "GET" && (method === "POST" || method === "PUT")) {
      // Для файловых операций получаем FormData из оригинального запроса
      try {
        const contentType = request.headers.get("content-type") || "";
        if (
          contentType.includes("multipart/form-data") ||
          contentType.includes("application/x-www-form-urlencoded")
        ) {
          // В Next.js используем request.formData() для получения данных формы
          const formData = await request.formData();
          fetchOptions.body = formData;
          // Для streaming body (включая FormData) нужно указать duplex
          fetchOptions.duplex = "half";
          // Убираем Content-Type чтобы браузер установил правильный boundary для FormData
          delete (fetchOptions.headers as Record<string, string>)[
            "Content-Type"
          ];
        }
      } catch (error) {
        console.warn(
          "Ошибка при обработке FormData, используем пустое тело:",
          error,
        );
      }
    }

    // Attach hop header so that if this response re-enters proxy we can detect recursion
    (fetchOptions.headers as Record<string, string>)["X-Proxy-Hop"] =
      String(hop);

    let backendResponse: Response;
    try {
      backendResponse = await fetch(url, fetchOptions);
      clearTimeout(timeoutId); // Очищаем таймер при успешном ответе
    } catch (fetchError) {
      clearTimeout(timeoutId); // Очищаем таймер при ошибке

      // Проверяем, не был ли запрос прерван по таймауту
      if (fetchError instanceof Error && fetchError.name === "AbortError") {
        console.error(`❌ Backend request aborted (timeout=${timeoutMs}ms)`, {
          backendPath,
          method,
          hop,
        });
        throw new Error(
          `Backend request timeout after ${timeoutMs}ms - сервер не отвечает`,
        );
      }

      // Другая ошибка fetch (сетевая и т.д.)
      throw fetchError;
    }
    // Fallback: some upstream endpoints may require trailing slash and return 401 (rather than 307) without it
    if (backendResponse.status === 401 && !/\/$/.test(url)) {
      try {
        const slashUrl = url + "/";
        // Используем тот же abortController для retry запросов
        const retryTimeoutId = setTimeout(
          () => abortController.abort(),
          timeoutMs,
        );
        const retryResp = await fetch(slashUrl, fetchOptions);
        clearTimeout(retryTimeoutId);
        if (retryResp.status !== 401) {
          backendResponse = retryResp;
        }
      } catch (e) {
        console.warn(
          "⚠️ 401 trailing-slash fallback error",
          e instanceof Error ? e.message : String(e),
        );
      }
    }
    // Manual redirect follow to preserve Authorization if backend normalizes paths (e.g., trailing slash)
    if (backendResponse.status >= 300 && backendResponse.status < 400) {
      const location = backendResponse.headers.get("location");
      if (location) {
        try {
          const redirectUrl = location.startsWith("http")
            ? location
            : new URL(location, url).toString();
          // Используем тот же abortController для redirect запросов
          const redirectTimeoutId = setTimeout(
            () => abortController.abort(),
            timeoutMs,
          );
          backendResponse = await fetch(redirectUrl, fetchOptions);
          clearTimeout(redirectTimeoutId);
        } catch (e) {
          console.warn("⚠️ upstream.redirect.error (using original response)", {
            hop,
            error: e instanceof Error ? e.message : String(e),
          });
        }
      }
    }

    // Проверяем Content-Type перед парсингом JSON
    const contentType = backendResponse.headers.get("content-type");
    let responseData: unknown;

    if (contentType?.includes("application/json")) {
      try {
        responseData = await backendResponse.json();
      } catch (jsonError) {
        const responseText = await backendResponse.text();
        console.error("❌ proxy.json.parse.error", {
          hop,
          status: backendResponse.status,
          contentType,
          responseText: responseText.substring(0, 200),
          error:
            jsonError instanceof Error ? jsonError.message : String(jsonError),
        });
        throw new Error(
          `Invalid JSON response from backend: ${responseText.substring(0, 100)}`,
        );
      }
    } else {
      // Не JSON ответ - читаем как текст
      const responseText = await backendResponse.text();
      console.warn("⚠️ proxy.non.json.response", {
        hop,
        status: backendResponse.status,
        contentType,
        responseText: responseText.substring(0, 200),
      });
      responseData = { message: responseText };
    }

    // Production: логируем только ошибки
    if (!backendResponse.ok) {
      console.error(`❌ Backend error hop=${hop}:`, {
        status: backendResponse.status,
        path: backendPath,
        method,
        responseData: responseData, // Добавляем детали ошибки от бэкенда
      });
    }

    // Создаем ответ клиенту
    let response = NextResponse.json(
      {
        success: true,
        data: responseData,
        _meta: {
          hop,
          source: "upstream",
          backendStatus: backendResponse.status,
        },
      },
      { status: backendResponse.status },
    );
    response.headers.set("X-Proxy-Hop", String(hop));
    response.headers.set(
      "X-Proxy-Backend-Status",
      String(backendResponse.status),
    );

    // Если получили 401 или 403 и есть refresh токен, пытаемся обновить
    if (
      (backendResponse.status === 401 || backendResponse.status === 403) &&
      refreshToken
    ) {
      const refreshed = await attemptTokensRefresh({
        normalizedBase,
        refreshToken,
        hop,
        backendPath,
        cookieMap,
        csrfToken,
        origin,
        referer,
      });

      if (refreshed) {
        accessToken = refreshed.accessToken;
        pendingTokens.accessToken = refreshed.accessToken;

        if (refreshed.refreshToken) {
          refreshToken = refreshed.refreshToken;
          pendingTokens.refreshToken = refreshed.refreshToken;
          cookieMap.set("refresh_token", refreshToken);
        }

        if (refreshed.setCookieHeaders.length) {
          refreshSetCookieHeaders.push(...refreshed.setCookieHeaders);
        }

        cookieMap.set("access_token", accessToken);
        const serializedAfterRefresh = serializeCookieMap(cookieMap);

        const retryAbortController = new AbortController();
        const retryTimeoutId = setTimeout(() => {
          retryAbortController.abort();
          console.error("⏱️ Retry request timeout after refresh", {
            backendPath,
            hop,
          });
        }, timeoutMs);

        const retryHeaders: Record<string, string> = {
          ...(fetchOptions.headers as Record<string, string>),
          Authorization: `Bearer ${accessToken}`,
        };

        if (serializedAfterRefresh) {
          retryHeaders["Cookie"] = serializedAfterRefresh;
        } else {
          delete retryHeaders["Cookie"];
        }

        const retryOptions: RequestInit & { duplex?: string } = {
          ...fetchOptions,
          headers: retryHeaders,
          signal: retryAbortController.signal,
        };

        let retryResponse: Response;
        try {
          retryResponse = await fetch(url, retryOptions);
          clearTimeout(retryTimeoutId);
        } catch (retryFetchError) {
          clearTimeout(retryTimeoutId);
          if (
            retryFetchError instanceof Error &&
            retryFetchError.name === "AbortError"
          ) {
            console.error(
              "❌ Retry request aborted (timeout after token refresh)",
            );
            const timeoutResponse = NextResponse.json(
              {
                success: false,
                error: "Retry request timeout after refresh",
                requireAuth: false,
                _meta: { hop, source: "proxy", phase: "retry-timeout" },
              },
              { status: 504 },
            );
            appendPendingCookies(
              timeoutResponse,
              pendingTokens,
              refreshSetCookieHeaders,
            );
            return timeoutResponse;
          }

          console.error("❌ retry.fetch.error", retryFetchError);
          const fetchErrorResponse = NextResponse.json(
            {
              success: false,
              error: "Ошибка повтора запроса после обновления токена",
              requireAuth: false,
              _meta: { hop, source: "proxy", phase: "retry-fetch-error" },
            },
            { status: 502 },
          );
          appendPendingCookies(
            fetchErrorResponse,
            pendingTokens,
            refreshSetCookieHeaders,
          );
          return fetchErrorResponse;
        }

        backendResponse = retryResponse;
        const retryContentType = retryResponse.headers.get("content-type");
        if (retryContentType?.includes("application/json")) {
          try {
            responseData = await retryResponse.json();
          } catch (jsonError) {
            const responseText = await retryResponse.text();
            console.error("❌ proxy.retry.json.parse.error", {
              hop,
              status: retryResponse.status,
              contentType: retryContentType,
              responseText: responseText.substring(0, 200),
              error:
                jsonError instanceof Error
                  ? jsonError.message
                  : String(jsonError),
            });
            const parseErrorResponse = NextResponse.json(
              {
                success: false,
                error: "Invalid JSON response from backend",
                requireAuth: false,
                _meta: { hop, source: "proxy", phase: "retry-json-parse" },
              },
              { status: 502 },
            );
            appendPendingCookies(
              parseErrorResponse,
              pendingTokens,
              refreshSetCookieHeaders,
            );
            return parseErrorResponse;
          }
        } else {
          const responseText = await retryResponse.text();
          console.warn("⚠️ proxy.retry.non.json.response", {
            hop,
            status: retryResponse.status,
            contentType: retryContentType,
            responseText: responseText.substring(0, 200),
          });
          responseData = { message: responseText };
        }

        response = NextResponse.json(
          {
            success: true,
            data: responseData,
            _meta: {
              hop,
              source: "upstream-retry",
              backendStatus: retryResponse.status,
            },
          },
          { status: retryResponse.status },
        );
        response.headers.set("X-Proxy-Hop", String(hop));
        response.headers.set(
          "X-Proxy-Backend-Status",
          String(retryResponse.status),
        );
      } else {
        const originalStatus = backendResponse.status;
        const failureResponse = NextResponse.json(
          {
            success: false,
            error: originalStatus === 401 ? "Not authenticated" : "Forbidden",
            requireAuth: true,
            _meta: { hop, source: "proxy", phase: "refresh-failed" },
          },
          { status: originalStatus },
        );
        appendPendingCookies(
          failureResponse,
          pendingTokens,
          refreshSetCookieHeaders,
        );
        return failureResponse;
      }
    }

    // Обновляем токены если пришли новые (учитывая возможный retry)
    updateTokensFromResponse(response, backendResponse);

    if (!backendResponse.ok) {
      // Оставляем error лог для критичных ошибок

      // Если это 401 или 403 и у нас нет refresh токена, возвращаем специальную ошибку
      if (
        (backendResponse.status === 401 || backendResponse.status === 403) &&
        !refreshToken
      ) {
        const errorMsg =
          backendResponse.status === 401 ? "Not authenticated" : "Forbidden";
        console.error(
          `❌ ${backendResponse.status} без refresh токена - требуется повторная авторизация`,
        );
        const noRefreshResponse = NextResponse.json(
          {
            success: false,
            error: errorMsg,
            requireAuth: backendResponse.status === 401,
            _meta: { hop, source: "proxy", phase: "no-refresh-token" },
          },
          { status: backendResponse.status },
        );
        appendPendingCookies(
          noRefreshResponse,
          pendingTokens,
          refreshSetCookieHeaders,
        );
        return noRefreshResponse;
      }

      const errorMessage =
        (responseData as { message?: string; detail?: string })?.message ||
        (responseData as { message?: string; detail?: string })?.detail ||
        "Ошибка сервера";

      const errorResponse = NextResponse.json(
        {
          success: false,
          error: errorMessage,
          _meta: {
            hop,
            source: "upstream",
            backendStatus: backendResponse.status,
          },
        },
        { status: backendResponse.status },
      );
      appendPendingCookies(
        errorResponse,
        pendingTokens,
        refreshSetCookieHeaders,
      );
      return errorResponse;
    }

    // Production: возвращаем успешный ответ
    appendPendingCookies(response, pendingTokens, refreshSetCookieHeaders);
    return response;
  } catch (error) {
    console.error("❌ proxy.exception", { hop, error });

    return NextResponse.json(
      {
        success: false,
        error: "Ошибка сервера",
        _meta: { hop, source: "proxy", phase: "exception" },
      },
      { status: 500 },
    );
  }
}

/**
 * Sync refreshed access/refresh tokens from upstream response headers into cookies.
 */
interface RefreshAttemptContext {
  normalizedBase: string;
  refreshToken: string;
  hop: number;
  backendPath: string;
  cookieMap: Map<string, string>;
  csrfToken?: string | null;
  origin?: string | null;
  referer?: string | null;
}

interface RefreshAttemptResult {
  accessToken: string;
  refreshToken?: string;
  setCookieHeaders: string[];
}

interface PendingTokensState {
  accessToken?: string;
  refreshToken?: string;
}

async function attemptTokensRefresh(
  context: RefreshAttemptContext,
): Promise<RefreshAttemptResult | null> {
  const {
    normalizedBase,
    refreshToken,
    hop,
    backendPath,
    cookieMap,
    csrfToken,
    origin,
    referer,
  } = context;
  if (!refreshToken) {
    return null;
  }

  const refreshBase = normalizedBase.endsWith("/")
    ? normalizedBase
    : `${normalizedBase}/`;
  const refreshUrl = new URL(BACKEND_REFRESH_ENDPOINT, refreshBase).toString();

  const serializedCookies = serializeCookieMap(cookieMap);

  console.warn("🔄 Refresh token request details:", {
    url: refreshUrl,
    hasRefreshToken: Boolean(refreshToken),
    refreshTokenPreview: refreshToken
      ? `${refreshToken.slice(0, 12)}...${refreshToken.slice(-6)}`
      : null,
    hop,
    backendPath,
    hasCsrfToken: Boolean(csrfToken),
    hasCookies: Boolean(serializedCookies),
  });

  const refreshAbortController = new AbortController();
  const refreshTimeoutId = setTimeout(() => {
    refreshAbortController.abort();
    console.error("⏱️ Refresh token request timeout after 30s", {
      backendPath,
      hop,
    });
  }, 30000);

  let refreshResponse: Response;
  try {
    const refreshHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    if (serializedCookies) {
      refreshHeaders["Cookie"] = serializedCookies;
    }

    if (csrfToken) {
      refreshHeaders["X-CSRF-Token"] = csrfToken;
    }

    if (origin) {
      refreshHeaders["Origin"] = origin;
    }

    if (referer) {
      refreshHeaders["Referer"] = referer;
    }

    refreshResponse = await fetch(refreshUrl, {
      method: "POST",
      headers: refreshHeaders,
      body: JSON.stringify({
        refresh_token: refreshToken,
      }),
      signal: refreshAbortController.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      console.error("❌ Refresh token request aborted (timeout)", {
        backendPath,
        hop,
      });
    } else {
      console.error("❌ refresh.fetch.error", error);
    }
    return null;
  } finally {
    clearTimeout(refreshTimeoutId);
  }

  if (!refreshResponse.ok) {
    const errorText = await refreshResponse.text().catch(() => "Unknown error");
    console.error("❌ refresh token failed:", {
      status: refreshResponse.status,
      statusText: refreshResponse.statusText,
      error: errorText,
      url: refreshUrl,
      hop,
      backendPath,
    });
    return null;
  }

  let refreshData: {
    access_token?: string;
    refresh_token?: string;
    token_type?: string;
  };
  try {
    refreshData = await refreshResponse.json();
  } catch (error) {
    console.error("❌ refresh.parse.error", error);
    return null;
  }

  console.warn("✅ Refresh token response success:", {
    hasAccessToken: Boolean(refreshData.access_token),
    hasRefreshToken: Boolean(refreshData.refresh_token),
    tokenType: refreshData.token_type,
    hop,
    backendPath,
  });

  if (!refreshData.access_token) {
    console.error("❌ refresh token response без access_token", {
      hop,
      backendPath,
    });
    return null;
  }

  const setCookieHeaders: string[] = [];
  refreshResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") {
      setCookieHeaders.push(value);
    }
  });

  return {
    accessToken: refreshData.access_token,
    refreshToken: refreshData.refresh_token,
    setCookieHeaders,
  };
}

function appendPendingCookies(
  response: NextResponse,
  tokens: PendingTokensState,
  extraSetCookieHeaders: string[],
) {
  if (tokens.accessToken) {
    response.cookies.set("access_token", tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 86400,
      path: "/",
    });
  }

  if (tokens.refreshToken) {
    response.cookies.set("refresh_token", tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 604800,
      path: "/",
    });
  }

  extraSetCookieHeaders.forEach((cookie) => {
    response.headers.append("Set-Cookie", cookie);
  });
}

function parseCookieHeader(header: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!header) {
    return map;
  }

  header.split(";").forEach((part) => {
    const trimmed = part.trim();
    if (!trimmed) return;
    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) return;
    const name = trimmed.slice(0, separatorIndex);
    const value = trimmed.slice(separatorIndex + 1);
    if (name) {
      map.set(name, value);
    }
  });

  return map;
}

function serializeCookieMap(map: Map<string, string>): string {
  return Array.from(map.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

export function updateTokensFromResponse(
  response: NextResponse,
  backendResponse: Response,
) {
  // Production: обрабатываем токены без verbose логирования

  // Проверяем заголовки ответа бэкенда на наличие новых токенов
  const newAuthToken =
    backendResponse.headers.get("X-New-Auth-Token") ||
    backendResponse.headers.get("Authorization") ||
    backendResponse.headers.get("X-Auth-Token") ||
    backendResponse.headers.get("access-token") ||
    backendResponse.headers.get("x-access-token");

  const newRefreshToken =
    backendResponse.headers.get("X-New-Refresh-Token") ||
    backendResponse.headers.get("X-Refresh-Token") ||
    backendResponse.headers.get("refresh-token") ||
    backendResponse.headers.get("x-refresh-token");

  // Если есть новый access token, обновляем cookie
  if (newAuthToken) {
    // Убираем "Bearer " если есть
    const token = newAuthToken.replace("Bearer ", "");
    response.cookies.set("access_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 24 * 60 * 60, // 24 часа
      path: "/",
    });
  }

  // Если есть новый refresh token, обновляем cookie
  if (newRefreshToken) {
    response.cookies.set("refresh_token", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 дней
      path: "/",
    });
  }

  // 🔥 КРИТИЧНО: Пробрасываем Set-Cookie заголовки от бэкенда (включая csrftoken для Django)
  // Django устанавливает csrftoken cookie, который нужен для CSRF защиты на бэкенде

  // Используем headers.entries() вместо getSetCookie() для совместимости
  const setCookieHeaders: string[] = [];
  backendResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") {
      setCookieHeaders.push(value);
    }
  });

  if (setCookieHeaders.length > 0) {
    console.warn("🍪 Пробрасываем Set-Cookie от бэкенда:", {
      count: setCookieHeaders.length,
      cookies: setCookieHeaders.map((c) => {
        const cookieName = c.split("=")[0];
        return cookieName;
      }),
    });

    // Пробрасываем все Set-Cookie заголовки от бэкенда
    setCookieHeaders.forEach((cookie) => {
      response.headers.append("Set-Cookie", cookie);
    });
  } else {
    console.warn("⚠️ Set-Cookie заголовки от бэкенда отсутствуют");
  }

  return response;
}

/**
 * Convenience helper for simple proxy calls that only need token refresh logic.
 */
export async function proxyRequestWithTokenRefresh(
  url: string,
  options: RequestInit,
): Promise<NextResponse> {
  try {
    const backendResponse = await fetch(url, options);
    const responseData = await backendResponse.json();

    // Создаем ответ клиенту
    const response = NextResponse.json(responseData, {
      status: backendResponse.status,
    });

    // Обновляем токены если они есть в ответе
    updateTokensFromResponse(response, backendResponse);

    return response;
  } catch (error) {
    console.error("Proxy request error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
