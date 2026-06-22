import { csrfManager } from "./csrfManager";
import { csrfConfig, type CsrfScope } from "./csrfConfig";
import { csrfLogger } from "./loggers/csrfLogger";
import {
  extractErrorMessageFromResponse,
  reportServerError,
} from "./apiInterceptor";

/**
 * Extra knobs on top of `fetch` that allow callers to steer CSRF handling.
 */
export interface SecureFetchOptions extends RequestInit {
  csrfScope?: CsrfScope;
  forceRefreshCsrf?: boolean;
  /** Внутренний флаг для предотвращения бесконечных ретраев */
  _isRetry?: boolean;
  /** Отключает показ модалки при ошибках ответа */
  suppressErrorModal?: boolean;
}

/** Ensure we always operate on a fresh `Headers` instance to avoid mutation bugs. */
const mergeHeaders = (headers: HeadersInit | undefined): Headers => {
  if (!headers) {
    return new Headers();
  }

  if (headers instanceof Headers) {
    return new Headers(headers);
  }

  return new Headers(headers);
};

/**
 * Drop-in replacement for `fetch` that automatically attaches CSRF tokens based
 * on request URL. Callers may also provide an explicit scope when the URL is
 * computed dynamically or when we execute non-standard requests.
 *
 * При получении 401 от /api/backend/* автоматически вызывает refresh endpoint
 * и повторяет запрос с новыми токенами.
 */
export const secureFetch = async (
  input: RequestInfo | URL,
  options: SecureFetchOptions = {},
): Promise<Response> => {
  const {
    csrfScope,
    forceRefreshCsrf,
    _isRetry,
    suppressErrorModal,
    ...requestInit
  } = options;

  const resolvedScope = csrfScope ?? resolveScopeFromInput(input);
  const requestUrl = resolveUrlFromInput(input);

  csrfLogger.debug("secureFetch вызывается", {
    url: requestUrl,
    resolvedScope,
    providedScope: csrfScope,
    isRetry: _isRetry,
  });

  const headers = mergeHeaders(requestInit.headers);

  if (resolvedScope) {
    const token = await csrfManager.getToken(resolvedScope, {
      forceRefresh: forceRefreshCsrf,
    });
    headers.set("X-CSRF-Token", token);

    const config = csrfConfig.get(resolvedScope);
    if (config.fetchMode === "authenticated") {
      requestInit.credentials = requestInit.credentials ?? "include";
    }

    csrfLogger.debug("CSRF токен добавлен к запросу", {
      url: requestUrl,
      resolvedScope,
    });
  } else {
    csrfLogger.debug("CSRF scope не найден, пропускаем установку токена", {
      url: requestUrl,
    });
  }

  requestInit.headers = headers;
  requestInit.credentials = requestInit.credentials ?? "include";

  try {
    const response = await fetch(input, requestInit);

    csrfLogger.debug("secureFetch получил ответ", {
      url: requestUrl,
      status: response.status,
    });

    // Если 401 от /api/backend/* и это не retry - пробуем обновить токены
    if (
      response.status === 401 &&
      !_isRetry &&
      requestUrl.includes("/api/backend/")
    ) {
      console.warn(
        "🔄 [secureFetch] 401 от backend, пытаемся обновить токены...",
        { url: requestUrl },
      );

      try {
        // Динамический импорт утилиты device fingerprinting
        const { getDeviceId } = await import("./utils/deviceFingerprint");
        const deviceId = getDeviceId();

        // Вызываем refresh endpoint БЕЗ CSRF (защита через SameSite cookies + Origin)
        // Бэкенд сам возьмёт refresh_token из HttpOnly cookie
        const refreshResponse = await fetch("/api/backend/auth/refresh", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            // Origin header добавляется браузером автоматически
            ...(deviceId ? { "X-Device-Id": deviceId } : {}),
          },
          body: JSON.stringify({}), // Бэкенд требует пустое тело
        });

        if (refreshResponse.ok) {
          console.warn(
            "✅ [secureFetch] Токены обновлены, invalidating старые CSRF токены",
          );

          // Инвалидируем все CSRF токены (access_token изменился)
          csrfManager.invalidateAll();

          // Повторяем оригинальный запрос с новыми токенами
          return secureFetch(input, { ...options, _isRetry: true });
        } else {
          // Обработка различных ошибок refresh
          const errorData = await refreshResponse
            .json()
            .catch(() => ({ detail: "Unknown error" }));

          // Reuse detection - все сессии аннулированы
          if (
            refreshResponse.status === 401 &&
            errorData.detail?.includes("reuse")
          ) {
            console.error(
              "🚨 [secureFetch] Token reuse detected! Все сессии аннулированы",
              errorData,
            );
          } else {
            console.error(
              "❌ [secureFetch] Refresh failed:",
              refreshResponse.status,
              errorData,
            );
          }

          // Динамический импорт чтобы избежать circular dependencies
          const { secureLogout } = await import("./secureAuth");
          await secureLogout();

          // Редирект на страницу логина
          if (typeof window !== "undefined") {
            const reason = errorData.detail?.includes("reuse")
              ? "security_alert"
              : "session_expired";
            window.location.href = `/login?reason=${reason}`;
          }
        }
      } catch (refreshError) {
        console.error(
          "❌ [secureFetch] Ошибка при обновлении токенов:",
          refreshError,
        );
      }
    }

    if (!response.ok && !suppressErrorModal) {
      const errorMessage = await extractErrorMessageFromResponse(response);
      reportServerError(response.status, errorMessage);
    }

    return response;
  } catch (error) {
    csrfLogger.error("secureFetch завершился с ошибкой сети", {
      url: requestUrl,
      error,
    });

    if (!suppressErrorModal) {
      const errorMessage =
        error instanceof Error ? error.message : "Ошибка сети";
      reportServerError(undefined, errorMessage);
    }
    throw error;
  }
};

/**
 * Deterministically resolve the CSRF scope from a variety of inputs accepted by
 * `fetch`. This allows the wrapper to be used with Request objects or strings.
 */
const resolveScopeFromInput = (
  input: RequestInfo | URL,
): CsrfScope | undefined => {
  let raw: string | undefined;

  if (typeof input === "string") {
    raw = input;
  } else if (input instanceof URL) {
    raw = input.pathname;
  } else if (typeof Request !== "undefined" && input instanceof Request) {
    raw = input.url;
  } else {
    raw = input.toString();
  }

  if (!raw) return undefined;

  const path = raw.startsWith("/api/") ? raw.slice("/api/".length) : raw;
  const match = csrfConfig.findByBackendPath(path);
  return match?.scope;
};

/** Provide debugging friendly representation regardless of input shape. */
const resolveUrlFromInput = (input: RequestInfo | URL): string => {
  if (typeof input === "string") {
    return input;
  }

  if (input instanceof URL) {
    return input.toString();
  }

  if (typeof Request !== "undefined" && input instanceof Request) {
    return input.url;
  }

  try {
    return String(input);
  } catch {
    return "[object UnknownRequest]";
  }
};
