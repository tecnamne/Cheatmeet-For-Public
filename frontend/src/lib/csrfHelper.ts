import {
  ANON_SESSION_COOKIE_NAME,
  ANON_SESSION_TTL_SECONDS,
  generateAnonSessionId,
} from "@/lib/anonSession";
import { reportServerError } from "@/lib/apiInterceptor";

/**
 * CSRF Token Management Utility
 * Управление CSRF токенами для защиты от атак Cross-Site Request Forgery
 */

export interface CSRFTokenResponse {
  csrf_token: string;
  expires_at: number;
  expires_in: number;
  session_id: string;
}

export interface CSRFError {
  error: string;
  message: string;
  code?: number;
  retry_after?: number;
}

/**
 * Circuit breaker для CSRF токенов
 */
interface CircuitBreakerState {
  failureCount: number;
  lastFailureTime: number;
  blockedUntil: number;
  state: "CLOSED" | "OPEN" | "HALF_OPEN";
}

const circuitBreaker: CircuitBreakerState = {
  failureCount: 0,
  lastFailureTime: 0,
  blockedUntil: 0,
  state: "CLOSED",
};

const CIRCUIT_BREAKER_CONFIG = {
  failureThreshold: 3, // Количество ошибок для открытия
  blockDuration: 60000, // Базовая блокировка на 60 секунд
  halfOpenTimeout: 30000, // Полуоткрытое состояние на 30 секунд
  maxBackoffTime: 300000, // Максимальный backoff 5 минут
  backoffMultiplier: 2, // Экспоненциальный множитель
};

/**
 * Вычисление времени блокировки с экспоненциальным backoff
 */
function calculateBackoffTime(failureCount: number): number {
  const backoffTime =
    CIRCUIT_BREAKER_CONFIG.blockDuration *
    Math.pow(
      CIRCUIT_BREAKER_CONFIG.backoffMultiplier,
      failureCount - CIRCUIT_BREAKER_CONFIG.failureThreshold,
    );

  return Math.min(backoffTime, CIRCUIT_BREAKER_CONFIG.maxBackoffTime);
}

/**
 * Получение или создание анонимной сессии из cookies
 */
function getOrCreateAnonSession(): string {
  if (typeof document === "undefined") {
    // Server-side: генерируем новый ID
    return generateAnonSessionId();
  }

  // Client-side: проверяем существующий cookie
  const cookies = document.cookie.split(";");
  const anonSessionCookie = cookies.find((cookie) =>
    cookie.trim().startsWith(`${ANON_SESSION_COOKIE_NAME}=`),
  );

  if (anonSessionCookie) {
    return anonSessionCookie.split("=")[1].trim();
  }

  // Создаем новую анонимную сессию
  const newSessionId = generateAnonSessionId();
  const secureAttribute = location.protocol === "https:" ? "; Secure" : "";
  // Срок действия 30 минут, совпадает с временем жизни анонимного CSRF токена
  document.cookie = `${ANON_SESSION_COOKIE_NAME}=${newSessionId}; Path=/; Max-Age=${ANON_SESSION_TTL_SECONDS}; SameSite=Strict${secureAttribute}`;
  return newSessionId;
}

/**
 * Проверка состояния circuit breaker
 */
function checkCircuitBreaker(): { canProceed: boolean; reason?: string } {
  const now = Date.now();

  if (circuitBreaker.state === "OPEN") {
    if (now >= circuitBreaker.blockedUntil) {
      circuitBreaker.state = "HALF_OPEN";
      console.log("🔓 CSRF circuit breaker: переход в HALF_OPEN состояние");
      return { canProceed: true };
    }
    return {
      canProceed: false,
      reason: `Circuit breaker открыт до ${new Date(circuitBreaker.blockedUntil).toISOString()}`,
    };
  }

  return { canProceed: true };
}

/**
 * Обновление состояния circuit breaker
 */
function updateCircuitBreaker(success: boolean): void {
  const now = Date.now();

  if (success) {
    // Успешный запрос - сброс счетчика
    circuitBreaker.failureCount = 0;
    circuitBreaker.state = "CLOSED";
    console.log("✅ CSRF circuit breaker: успешный запрос, сброс состояния");
  } else {
    // Неудачный запрос - увеличение счетчика
    circuitBreaker.failureCount++;
    circuitBreaker.lastFailureTime = now;

    if (
      circuitBreaker.failureCount >= CIRCUIT_BREAKER_CONFIG.failureThreshold
    ) {
      circuitBreaker.state = "OPEN";
      const backoffTime = calculateBackoffTime(circuitBreaker.failureCount);
      circuitBreaker.blockedUntil = now + backoffTime;
      console.warn(
        `🚫 CSRF circuit breaker: ОТКРЫТ после ${circuitBreaker.failureCount} ошибок. Блокировка до ${new Date(circuitBreaker.blockedUntil).toISOString()} (${Math.round(backoffTime / 1000)}с)`,
      );
    } else {
      console.warn(
        `⚠️ CSRF circuit breaker: ошибка ${circuitBreaker.failureCount}/${CIRCUIT_BREAKER_CONFIG.failureThreshold}`,
      );
    }
  }
}

/**
 * Получение анонимного CSRF токена для неавторизованных операций
 */
export async function getAnonymousCSRFToken(): Promise<CSRFTokenResponse> {
  const breakerCheck = checkCircuitBreaker();
  if (!breakerCheck.canProceed) {
    throw new Error(`CSRF service недоступен: ${breakerCheck.reason}`);
  }

  const anonSessionId = getOrCreateAnonSession();
  console.log(`🔐 Получение CSRF токена для сессии: ${anonSessionId}`);

  try {
    const response = await fetch("/api/backend/auth/csrf-token/anonymous", {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorData: CSRFError = await response.json().catch(() => ({
        error: "CSRF_REQUEST_FAILED",
        message: `HTTP ${response.status}: ${response.statusText}`,
      }));

      reportServerError(response.status, errorData.message);

      console.error(`🔐 Ошибка получения CSRF токена:`, {
        status: response.status,
        statusText: response.statusText,
        url: response.url,
        sessionId: anonSessionId,
        error: errorData,
        circuitBreakerState: circuitBreaker.state,
        failureCount: circuitBreaker.failureCount,
      });

      updateCircuitBreaker(false);
      throw new Error(`CSRF Error: ${errorData.message}`);
    }

    const tokenData = await response.json();
    updateCircuitBreaker(true);
    console.log(`✅ CSRF токен получен успешно`);
    return tokenData;
  } catch (error) {
    updateCircuitBreaker(false);
    throw error;
  }
}

/**
 * Кэш CSRF токенов для избежания избыточных запросов
 */
interface CSRFTokenCache {
  token: string;
  expiresAt: number;
  sessionId: string;
}

let csrfTokenCache: CSRFTokenCache | null = null;

/**
 * Получение CSRF токена с кэшированием
 */
export async function getCachedCSRFToken(): Promise<string> {
  const now = Date.now();

  // Проверяем кэш (с запасом 60 секунд до истечения)
  if (csrfTokenCache && csrfTokenCache.expiresAt > now + 60000) {
    return csrfTokenCache.token;
  }

  // Получаем новый токен
  const tokenData = await getAnonymousCSRFToken();
  csrfTokenCache = {
    token: tokenData.csrf_token,
    expiresAt: tokenData.expires_at * 1000, // Конвертируем в миллисекунды
    sessionId: tokenData.session_id,
  };

  return tokenData.csrf_token;
}

/**
 * Очистка кэша CSRF токена (при ошибках валидации)
 */
export function clearCSRFTokenCache(): void {
  csrfTokenCache = null;
}

/**
 * Добавление CSRF токена в заголовки запроса с fallback
 */
export async function addCSRFHeaders(
  headers: HeadersInit = {},
): Promise<{ headers: HeadersInit; hasCSRF: boolean; error?: string }> {
  try {
    const csrfToken = await getCachedCSRFToken();
    return {
      headers: {
        ...headers,
        "X-CSRF-Token": csrfToken,
      },
      hasCSRF: true,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown CSRF error";
    console.warn(
      "🚨 CSRF токен недоступен, продолжаем без защиты:",
      errorMessage,
    );

    // Circuit breaker активен - показываем пользователю предупреждение
    if (circuitBreaker.state === "OPEN") {
      console.warn(
        "⚠️ CSRF сервис временно недоступен. Аутентификация может быть ограничена.",
      );
    }

    return {
      headers,
      hasCSRF: false,
      error: errorMessage,
    };
  }
}

/**
 * Получение статуса CSRF сервиса
 */
export function getCSRFServiceStatus(): {
  available: boolean;
  state: string;
  failureCount: number;
  blockedUntil?: number;
} {
  return {
    available: circuitBreaker.state !== "OPEN",
    state: circuitBreaker.state,
    failureCount: circuitBreaker.failureCount,
    blockedUntil:
      circuitBreaker.state === "OPEN" ? circuitBreaker.blockedUntil : undefined,
  };
}

/**
 * Проверка, является ли ошибка CSRF-связанной
 */
export function isCSRFError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const errorObj = error as Record<string, unknown>;
  const errorCode = errorObj.error || errorObj.code;
  return typeof errorCode === "string" && errorCode.startsWith("CSRF_");
}

/**
 * Обработка CSRF ошибок с автоматическим retry
 */
export async function handleCSRFError<T>(
  error: unknown,
  retryCallback: () => Promise<T>,
): Promise<T> {
  if (!isCSRFError(error)) {
    throw error;
  }

  // Очищаем кэш и пытаемся снова
  clearCSRFTokenCache();

  // Для rate limit ошибки ждем
  const errorObj = error as CSRFError;
  if (errorObj.error === "CSRF_RATE_LIMIT_EXCEEDED" && errorObj.retry_after) {
    await new Promise((resolve) =>
      setTimeout(resolve, (errorObj.retry_after || 60) * 1000),
    );
  }

  return retryCallback();
}
