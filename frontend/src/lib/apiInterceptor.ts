/**
 * Глобальный перехватчик для обработки 401 и 5xx ошибок
 * - 401: Автоматически пытается обновить токены через /api/backend/auth/refresh
 * - 5xx: Показывает модальное окно с user-friendly сообщением
 */

import { secureLogout } from "./secureAuth";

// Глобальное состояние для отображения модального окна ошибок сервера
type ErrorModalHandler = (errorCode?: number, errorMessage?: string) => void;

let showServerErrorModal: ErrorModalHandler | null = null;

export function setServerErrorModalHandler(
  handler: ErrorModalHandler,
) {
  showServerErrorModal = handler;
}

export function reportServerError(
  errorCode?: number,
  errorMessage?: string,
): void {
  if (!showServerErrorModal) return;
  showServerErrorModal(errorCode, errorMessage);
}

const MAX_ERROR_MESSAGE_LENGTH = 300;

const normalizeErrorMessage = (message: string): string => {
  return message.trim().replace(/\s+/g, " ").slice(0, MAX_ERROR_MESSAGE_LENGTH);
};

const getStringValue = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

const extractMessageFromObject = (
  data: Record<string, unknown>,
): string | undefined => {
  const nestedError =
    data.error && typeof data.error === "object"
      ? (data.error as Record<string, unknown>)
      : null;

  const nestedMessage =
    (nestedError && getStringValue(nestedError.error)) ||
    (nestedError && getStringValue(nestedError.message)) ||
    (nestedError && getStringValue(nestedError.detail));

  if (nestedMessage) return nestedMessage;

  if (Array.isArray(data.detail)) {
    const firstDetail = data.detail[0];
    if (typeof firstDetail === "string") return firstDetail;
    if (firstDetail && typeof firstDetail === "object") {
      const detailObj = firstDetail as Record<string, unknown>;
      return (
        getStringValue(detailObj.msg) ||
        getStringValue(detailObj.message) ||
        getStringValue(detailObj.detail)
      );
    }
  }

  return (
    getStringValue(data.detail) ||
    getStringValue(data.message) ||
    getStringValue(data.error)
  );
};

const isHtmlResponse = (text: string): boolean => {
  const normalized = text.toLowerCase();
  return normalized.includes("<!doctype html") || normalized.includes("<html");
};

export async function extractErrorMessageFromResponse(
  response: Response,
): Promise<string | undefined> {
  try {
    const clone = response.clone();
    const contentType = clone.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const json = (await clone.json().catch(() => null)) as
        | Record<string, unknown>
        | null;
      if (json) {
        const message = extractMessageFromObject(json);
        return message ? normalizeErrorMessage(message) : undefined;
      }
      return undefined;
    }

    const text = await clone.text();
    if (!text || isHtmlResponse(text)) {
      return undefined;
    }

    return normalizeErrorMessage(text);
  } catch {
    return undefined;
  }
}

/**
 * Проверяет ответ API на 401 и 5xx ошибки
 * - 401: Выполняет автоматический logout
 * - 5xx: Показывает модальное окно с ошибкой
 */
interface WindowAuthDebug extends Window {
  __lastLoginSuccessTs?: number;
  __lastProfileSuccessTs?: number;
  __soft401Count?: number;
  __soft401Budget?: number;
}

// Narrowed window accessor
function getW(): WindowAuthDebug | undefined {
  return typeof window !== "undefined"
    ? (window as WindowAuthDebug)
    : undefined;
}

/**
 * Обрабатывает 5xx ошибки сервера
 */
async function handle5xxResponse(
  response: Response,
  requestUrl?: string,
): Promise<Response> {
  if (response.status >= 500 && response.status < 600) {
    console.error("🚨 5xx Server Error:", {
      url: requestUrl || "unknown",
      status: response.status,
      statusText: response.statusText,
      ts: new Date().toISOString(),
    });

    const errorMessage = await extractErrorMessageFromResponse(response);
    reportServerError(response.status, errorMessage);
  }

  return response;
}

interface Handle401Options {
  /** Пропустить попытку refresh (например, после повторного запроса) */
  readonly skipRefresh?: boolean;
}

export async function handle401Response(
  response: Response,
  requestUrl?: string,
  retryRequest?: () => Promise<Response>,
  options: Handle401Options = {},
): Promise<Response> {
  if (response.status === 401) {
    // Clone response to inspect body without consuming original
    let bodySnippet: string | undefined;
    try {
      const clone = response.clone();
      const text = await clone.text();
      bodySnippet = text.slice(0, 300);
    } catch {
      bodySnippet = undefined;
    }
    const w = getW();
    const lastLoginTs: number | undefined = w?.__lastLoginSuccessTs;
    const sinceLoginMs = lastLoginTs ? Date.now() - lastLoginTs : undefined;
    const lastProfileTs: number | undefined = w?.__lastProfileSuccessTs;
    const sinceProfileMs = lastProfileTs
      ? Date.now() - lastProfileTs
      : undefined;
    // Soft observe-only logic
    if (w && w.__soft401Count === undefined) w.__soft401Count = 0;
    const critical = requestUrl
      ? /\/api\/(auth\/refresh|auth\/logout)/.test(requestUrl)
      : false;
    const isEarly = sinceLoginMs !== undefined && sinceLoginMs < 2500;
    // Вводим «бюджет» мягких 401 чтобы несколько первых запросов (разные эндпоинты) не инициировали logout
    if (w && w.__soft401Budget === undefined) w.__soft401Budget = 2;
    const firstSoftCandidate = false; // legacy placeholder
    const softAllowed =
      !critical && isEarly && (w ? (w.__soft401Budget || 0) > 0 : false);

    console.warn("🚨 401 intercept", {
      url: requestUrl || "unknown",
      status: response.status,
      ts: new Date().toISOString(),
      sinceLoginMs,
      sinceProfileMs,
      recentLogin: isEarly,
      softCandidate: firstSoftCandidate,
      bodyPreview: bodySnippet,
    });

    if (softAllowed) {
      if (w) {
        w.__soft401Count = (w.__soft401Count || 0) + 1;
        if (typeof w.__soft401Budget === "number")
          w.__soft401Budget = w.__soft401Budget - 1;
        console.log(
          `🟡 Soft 401 observe-only: пропускаем auto logout (budget left=${w.__soft401Budget})`,
        );
      }
      return response;
    }

    const shouldAttemptRefresh =
      !options.skipRefresh && !critical && typeof retryRequest === "function";

    console.log("🔍 [401-DEBUG]", {
      shouldAttemptRefresh,
      skipRefresh: options.skipRefresh,
      critical,
      hasRetryRequest: typeof retryRequest === "function",
      requestUrl,
    });

    if (shouldAttemptRefresh) {
      console.log(
        "🔄 Попытка автоматического refresh токена через /api/backend/auth/refresh...",
      );

      try {
        // Используем тот же endpoint что и в secureFetch.ts
        // Динамический импорт для device fingerprinting
        const { getDeviceId } = await import("./utils/deviceFingerprint");
        const deviceId = getDeviceId();

        const refreshResponse = await fetch("/api/backend/auth/refresh", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(deviceId ? { "X-Device-Id": deviceId } : {}),
          },
          body: JSON.stringify({}), // Пустое тело - токен из cookie
        });

        if (refreshResponse.ok) {
          console.log("✅ Refresh токена успешен, повторяем исходный запрос");

          if (typeof retryRequest === "function") {
            const retryResponse = await retryRequest();
            if (retryResponse.status !== 401) {
              return retryResponse;
            }

            // Повторный 401 после успешного refresh – прекращаем попытки и переходим к logout
            return await handle401Response(
              retryResponse,
              requestUrl,
              undefined,
              { skipRefresh: true },
            );
          }
        } else {
          console.warn(
            "⚠️ Refresh токена не удался, status:",
            refreshResponse.status,
          );
        }
      } catch (refreshError) {
        console.error("❌ Ошибка при refresh токена:", refreshError);
      }
    } else {
      console.warn("⚠️ Пропускаем автоматический refresh", {
        reason: critical
          ? "critical endpoint"
          : !retryRequest
            ? "no retry function"
            : "skipRefresh flag",
      });
    }

    try {
      // Проверяем, что мы не находимся уже на странице логина
      const currentPath = window.location.pathname;
      if (currentPath === "/login" || currentPath === "/register") {
        console.log(
          "📍 Уже на странице аутентификации, пропускаем перенаправление",
        );
        return response;
      }

      // Выполняем logout только если не на auth страницах
      console.log("🔄 Выполняем автоматическую очистку токенов...");

      // Используем безопасный logout вместо прямого доступа к localStorage
      try {
        await secureLogout();
        console.log("✅ Безопасная очистка выполнена");
      } catch (logoutError) {
        console.warn(
          "⚠️ Ошибка безопасного logout, используем fallback:",
          logoutError,
        );

        // Fallback: минимальная очистка localStorage (только для критических случаев)
        if (typeof window !== "undefined") {
          localStorage.removeItem("authToken");
          localStorage.removeItem("auth_token");
          localStorage.removeItem("auth_user");
        }
      }

      // Перенаправляем на страницу входа
      const loginUrl = `/login${currentPath !== "/login" ? `?from=${encodeURIComponent(currentPath)}` : ""}`;

      console.log("🔄 Перенаправляем на страницу входа:", loginUrl);
      window.location.href = loginUrl;
    } catch (error) {
      console.error("❌ Ошибка при автоматическом logout:", error);
      // В случае ошибки всё равно перенаправляем на login
      window.location.href = "/login";
    }
  }

  return response;
}

/**
 * Обёртка над fetch с автоматической обработкой 401 и 5xx ошибок
 */
export async function fetchWithAuth(
  url: string,
  options?: RequestInit,
): Promise<Response> {
  const request = new Request(url, options);

  const performFetch = async (): Promise<Response> => {
    const rawResponse = await fetch(request.clone());
    return await handle5xxResponse(rawResponse, url);
  };

  try {
    const responseAfter5xx = await performFetch();
    return await handle401Response(responseAfter5xx, url, performFetch);
  } catch (error) {
    console.error("❌ Ошибка сетевого запроса:", error);
    throw error;
  }
}

/**
 * Утилита для API запросов с автоматической обработкой JSON и 401 ошибок
 */
export async function apiRequest<T = unknown>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetchWithAuth(url, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Монки-патч для глобального fetch (опциональный)
 * Можно вызвать один раз в приложении для автоматической обработки всех fetch запросов
 */
export function enableGlobalFetchInterceptor() {
  // Проверяем, не установлен ли уже перехватчик
  if (
    (window.fetch as unknown as { __interceptorEnabled?: boolean })
      .__interceptorEnabled
  ) {
    console.log(
      "✅ [INTERCEPTOR] Уже активирован, пропускаем повторную установку",
    );
    return;
  }

  const originalFetch = window.fetch;

  window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    // Быстрая проверка без парсинга - исключаем всё что не строка или не URL
    let url: string;
    try {
      url = typeof input === "string" ? input : input.toString();
    } catch {
      // Если не можем распарсить URL - просто пропускаем без перехвата
      return originalFetch(input, init);
    }

    // Пропускаем Next.js internal, Webpack HMR, все относительные URL
    const isNextJsInternal =
      url.includes("__nextjs") ||
      url.startsWith("/_next") ||
      url.includes("__webpack");
    const isRelativeUrl =
      !url.startsWith("http://") && !url.startsWith("https://");
    const isSourceMap = url.endsWith(".map") || url.includes(".map?");
    const isHMR = url.includes("hot-update") || url.includes("webpack-hmr");
    const isBlobUrl = url.startsWith("blob:");
    const isDataUrl = url.startsWith("data:");

    // Пропускаем всё что не является абсолютным HTTP URL или служебное
    if (
      isNextJsInternal ||
      isRelativeUrl ||
      isSourceMap ||
      isHMR ||
      isBlobUrl ||
      isDataUrl
    ) {
      return originalFetch(input, init);
    }

    // Полностью отключаем логирование в development (только критичные ошибки)
    const debugMode =
      typeof localStorage !== "undefined" &&
      localStorage.getItem("debug_fetch") === "true";

    const request = createRequest(input, init);
    const requestUrl = request.url;

    const performFetch = async (): Promise<Response> => {
      const rawResponse = await originalFetch(request.clone());

      if (debugMode) {
        console.log("🌐 [GLOBAL-FETCH]:", {
          url: requestUrl,
          method: request.method,
          status: rawResponse.status,
          ok: rawResponse.ok,
        });
      }

      return await handle5xxResponse(rawResponse, requestUrl);
    };

    try {
      const responseAfter5xx = await performFetch();
      return await handle401Response(
        responseAfter5xx,
        requestUrl,
        performFetch,
      );
    } catch (error) {
      if (debugMode) {
        console.error("🌐 [GLOBAL-FETCH] Ошибка:", {
          url: requestUrl,
          error,
        });
      }
      throw error;
    }
  };

  // Помечаем перехватчик как активированный
  (
    window.fetch as unknown as { __interceptorEnabled?: boolean }
  ).__interceptorEnabled = true;

  console.log("✅ [INTERCEPTOR] Глобальный fetch перехватчик активирован");
  // (для дебага: localStorage.setItem('debug_fetch', 'true'))
}

function createRequest(input: RequestInfo | URL, init?: RequestInit): Request {
  if (input instanceof Request) {
    const base = input.clone();
    if (init) {
      return new Request(base, init);
    }
    return base;
  }

  return new Request(input, init);
}
