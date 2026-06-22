/**
 * WebSocket Security Authentication Helper
 *
 * Вспомогательные функции для работы с новой системой WebSocket Security
 * - Получение эфемерных токенов для WebSocket подключений
 * - Обработка security close codes (4400-4469)
 * - Управление переподключениями
 */

export type WSChannel = "chat" | "transcription" | "candidate-transcription";

export interface WSTokenResponse {
  token: string;
  expires_in: number;
}

export interface WSTokenApiResponse {
  success: boolean;
  data: WSTokenResponse;
  _meta?: {
    hop: number;
    source: string;
    backendStatus: number;
  };
}

export interface WSTokenRequest {
  session_id: string;
  channel: WSChannel;
}

/**
 * Получение WebSocket токена для соединения с timeout защитой
 * @param sessionId - UUID сессии интервью
 * @param channel - Канал WebSocket ('chat', 'transcription', 'candidate-transcription')
 * @param timeoutMs - Таймаут запроса в миллисекундах (по умолчанию 15 секунд)
 * @returns Promise с токеном и временем жизни
 * @throws Error если сервер не ответил за timeoutMs или вернул ошибку
 */
export async function getWebSocketToken(
  sessionId: string,
  channel: WSChannel,
  timeoutMs: number = 15000,
): Promise<WSTokenResponse> {
  console.log(
    `🔐 Requesting WebSocket token for session=${sessionId} channel=${channel} timeout=${timeoutMs}ms`,
  );

  try {
    // Создаем Promise для timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(
          new Error(
            `WebSocket token request timeout after ${timeoutMs}ms (возможно сервер недоступен)`,
          ),
        );
      }, timeoutMs);
    });

    // Создаем Promise для fetch запроса
    const fetchPromise = fetch("/api/auth/ws-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include", // Для отправки HttpOnly cookies
      body: JSON.stringify({
        session_id: sessionId,
        channel: channel,
      }),
    });

    // Гонка между timeout и fetch
    const response = await Promise.race([fetchPromise, timeoutPromise]);

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;

      try {
        const errorData = await response.json();
        errorMessage = errorData.error || errorMessage;
        console.error(`❌ WebSocket token error:`, errorData);
      } catch (parseError) {
        console.error(
          `❌ Failed to parse WebSocket token error response:`,
          parseError,
        );
      }

      throw new Error(`Failed to get WebSocket token: ${errorMessage}`);
    }

    const apiResponse: WSTokenApiResponse = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(
        `WebSocket API response invalid: ${JSON.stringify(apiResponse)}`,
      );
    }

    const tokenData = apiResponse.data;

    if (!tokenData.token) {
      throw new Error(
        `WebSocket token missing in data: ${JSON.stringify(tokenData)}`,
      );
    }

    console.log(
      `✅ WebSocket token received: expires_in=${tokenData.expires_in}s token_preview=${tokenData.token.substring(0, 10)}...`,
    );

    return tokenData;
  } catch (error) {
    console.error(
      `❌ WebSocket token request failed for session=${sessionId} channel=${channel}:`,
      error,
    );
    throw error;
  }
}

/**
 * Security Close Codes для WebSocket подключений
 */
export const SecurityCloseCodes = {
  // Authentication & Session (4400-4409)
  AUTH_TOKEN_EXPIRED: 4400,
  AUTH_TOKEN_INVALID: 4401,
  AUTH_TOKEN_MISSING: 4402,
  SESSION_NOT_FOUND: 4403,
  SESSION_INACTIVE: 4404,
  SESSION_EXPIRED: 4405,
  USER_MISMATCH: 4406,
  PERMISSION_DENIED: 4407,
  ACCOUNT_SUSPENDED: 4408,
  INVALID_SESSION_STATE: 4409,

  // Connection Management (4410-4419)
  CONNECTION_LIMIT_EXCEEDED: 4410,
  DUPLICATE_CONNECTION: 4411,
  CONNECTION_REJECTED: 4412,
  RESOURCE_UNAVAILABLE: 4413,
  SERVICE_UNAVAILABLE: 4414,
  MAINTENANCE_MODE: 4415,

  // Rate Limiting (4420-4429)
  RATE_LIMIT_BURST_EXCEEDED: 4420,
  RATE_LIMIT_OVERALL_EXCEEDED: 4421,
  MESSAGE_SIZE_EXCEEDED: 4422,
  CONNECTION_RATE_LIMITED: 4423,

  // Heartbeat & Monitoring (4430-4439)
  HEARTBEAT_TIMEOUT: 4430,
  CONNECTION_TIMEOUT: 4431,
  IDLE_TIMEOUT: 4432,
  MONITORING_VIOLATION: 4433,

  // Payload Validation (4440-4449)
  PAYLOAD_FRAME_TOO_LARGE: 4440,
  PAYLOAD_INVALID_FORMAT: 4441,
  PAYLOAD_MALFORMED: 4442,
  UNSUPPORTED_MESSAGE_TYPE: 4443,

  // Business Logic (4450-4459)
  INSUFFICIENT_MINUTES: 4450,
  SUBSCRIPTION_EXPIRED: 4451,
  FEATURE_NOT_AVAILABLE: 4452,
  QUOTA_EXCEEDED: 4453,

  // System Maintenance (4460-4469)
  SCHEDULED_MAINTENANCE: 4460,
  EMERGENCY_SHUTDOWN: 4461,
  SYSTEM_OVERLOAD: 4462,
  DATABASE_UNAVAILABLE: 4463,
} as const;

export type SecurityCloseCode =
  (typeof SecurityCloseCodes)[keyof typeof SecurityCloseCodes];

/**
 * Проверяет, является ли код закрытия security close code
 */
export function isSecurityCloseCode(code: number): code is SecurityCloseCode {
  return code >= 4400 && code <= 4469;
}

/**
 * Определяет, нужно ли автоматически переподключаться при данном коде закрытия
 */
export function shouldAutoReconnect(code: number): boolean {
  const autoReconnectCodes = [
    SecurityCloseCodes.AUTH_TOKEN_EXPIRED, // 4400 - истек токен, получим новый
    SecurityCloseCodes.HEARTBEAT_TIMEOUT, // 4430 - потеряли heartbeat
    SecurityCloseCodes.CONNECTION_TIMEOUT, // 4431 - таймаут соединения
    SecurityCloseCodes.IDLE_TIMEOUT, // 4432 - таймаут неактивности
    1001, // GOING_AWAY - сервер перезагружается
    1006, // ABNORMAL_CLOSURE - неожиданный разрыв
  ];

  return autoReconnectCodes.includes(code);
}

/**
 * Обработка security close codes с соответствующими действиями
 *
 * @param code - Код закрытия WebSocket
 * @param reason - Причина закрытия
 * @param onReconnect - Callback для переподключения
 * @param onUserMessage - Callback для показа сообщения пользователю
 * @param onRedirect - Callback для редиректа
 */
export function handleSecurityCloseCode(
  code: number,
  reason: string,
  callbacks: {
    onReconnect?: () => void;
    onUserMessage?: (
      message: string,
      type?: "info" | "warning" | "error",
    ) => void;
    onRedirect?: (url: string) => void;
    onPageReload?: () => void;
  } = {},
) {
  const { onReconnect, onUserMessage, onRedirect, onPageReload } = callbacks;

  console.log(`🔒 Handling security close code: ${code} - ${reason}`);

  if (!isSecurityCloseCode(code)) {
    console.log(`ℹ️ Not a security close code: ${code}`);
    return false; // Не security код, пусть обрабатывается как обычно
  }

  switch (code) {
    // Authentication & Session Issues
    case SecurityCloseCodes.AUTH_TOKEN_EXPIRED:
      onUserMessage?.("Сессия истекла. Переподключаемся...", "info");
      onReconnect?.();
      break;

    case SecurityCloseCodes.AUTH_TOKEN_INVALID:
    case SecurityCloseCodes.AUTH_TOKEN_MISSING:
      onUserMessage?.("Ошибка аутентификации. Обновите страницу.", "error");
      setTimeout(() => onPageReload?.(), 2000);
      break;

    case SecurityCloseCodes.SESSION_NOT_FOUND:
    case SecurityCloseCodes.SESSION_INACTIVE:
    case SecurityCloseCodes.SESSION_EXPIRED:
      onUserMessage?.(
        "Сессия интервью недоступна. Создайте новую сессию.",
        "warning",
      );
      onRedirect?.("/dashboard");
      break;

    case SecurityCloseCodes.USER_MISMATCH:
    case SecurityCloseCodes.PERMISSION_DENIED:
      onUserMessage?.("Нет доступа к данной сессии.", "error");
      onRedirect?.("/dashboard");
      break;

    case SecurityCloseCodes.ACCOUNT_SUSPENDED:
      onUserMessage?.("Аккаунт заблокирован. Обратитесь в поддержку.", "error");
      onRedirect?.("/dashboard");
      break;

    // Connection Management
    case SecurityCloseCodes.CONNECTION_LIMIT_EXCEEDED:
      onUserMessage?.(
        "Превышен лимит подключений. Закройте другие вкладки с интервью.",
        "warning",
      );
      break;

    case SecurityCloseCodes.DUPLICATE_CONNECTION:
      onUserMessage?.(
        "Обнаружено дублирующее подключение. Используйте только одну вкладку.",
        "warning",
      );
      break;

    case SecurityCloseCodes.SERVICE_UNAVAILABLE:
    case SecurityCloseCodes.MAINTENANCE_MODE:
      onUserMessage?.("Сервис временно недоступен. Попробуйте позже.", "info");
      break;

    // Rate Limiting
    case SecurityCloseCodes.RATE_LIMIT_BURST_EXCEEDED:
    case SecurityCloseCodes.RATE_LIMIT_OVERALL_EXCEEDED:
      onUserMessage?.("Слишком много сообщений. Подождите немного.", "warning");
      setTimeout(() => onReconnect?.(), 5000);
      break;

    case SecurityCloseCodes.MESSAGE_SIZE_EXCEEDED:
    case SecurityCloseCodes.PAYLOAD_FRAME_TOO_LARGE:
      onUserMessage?.(
        "Сообщение слишком большое. Попробуйте отправить меньше данных.",
        "warning",
      );
      break;

    // Heartbeat & Monitoring
    case SecurityCloseCodes.HEARTBEAT_TIMEOUT:
    case SecurityCloseCodes.CONNECTION_TIMEOUT:
      onUserMessage?.("Соединение потеряно. Переподключаемся...", "info");
      onReconnect?.();
      break;

    case SecurityCloseCodes.IDLE_TIMEOUT:
      onUserMessage?.(
        "Соединение закрыто из-за неактивности. Переподключаемся...",
        "info",
      );
      onReconnect?.();
      break;

    // Business Logic
    case SecurityCloseCodes.INSUFFICIENT_MINUTES:
      onUserMessage?.("Недостаточно минут для продолжения сессии.", "warning");
      onRedirect?.("/upgrade");
      break;

    case SecurityCloseCodes.SUBSCRIPTION_EXPIRED:
      onUserMessage?.("Подписка истекла. Обновите тарифный план.", "warning");
      onRedirect?.("/upgrade");
      break;

    case SecurityCloseCodes.QUOTA_EXCEEDED:
      onUserMessage?.(
        "Превышен лимит использования. Обновите тарифный план.",
        "warning",
      );
      onRedirect?.("/upgrade");
      break;

    // System Issues
    case SecurityCloseCodes.SCHEDULED_MAINTENANCE:
    case SecurityCloseCodes.EMERGENCY_SHUTDOWN:
      onUserMessage?.(
        "Техническое обслуживание. Сервис будет доступен позже.",
        "info",
      );
      break;

    case SecurityCloseCodes.SYSTEM_OVERLOAD:
      onUserMessage?.("Высокая нагрузка на сервер. Попробуйте позже.", "info");
      setTimeout(() => onReconnect?.(), 10000);
      break;

    default:
      onUserMessage?.(
        `Соединение закрыто по соображениям безопасности: ${reason}`,
        "warning",
      );
      if (shouldAutoReconnect(code)) {
        onReconnect?.();
      }
  }

  return true; // Security код обработан
}

/**
 * Получение человекочитаемого описания security close code
 */
export function getSecurityCloseCodeDescription(code: number): string {
  const descriptions: Record<number, string> = {
    [SecurityCloseCodes.AUTH_TOKEN_EXPIRED]: "Токен авторизации истек",
    [SecurityCloseCodes.AUTH_TOKEN_INVALID]:
      "Недействительный токен авторизации",
    [SecurityCloseCodes.AUTH_TOKEN_MISSING]: "Отсутствует токен авторизации",
    [SecurityCloseCodes.SESSION_NOT_FOUND]: "Сессия не найдена",
    [SecurityCloseCodes.SESSION_INACTIVE]: "Сессия неактивна",
    [SecurityCloseCodes.SESSION_EXPIRED]: "Сессия истекла",
    [SecurityCloseCodes.USER_MISMATCH]: "Пользователь не соответствует сессии",
    [SecurityCloseCodes.PERMISSION_DENIED]: "Доступ запрещен",
    [SecurityCloseCodes.ACCOUNT_SUSPENDED]: "Аккаунт заблокирован",
    [SecurityCloseCodes.CONNECTION_LIMIT_EXCEEDED]:
      "Превышен лимит подключений",
    [SecurityCloseCodes.DUPLICATE_CONNECTION]: "Дублирующее подключение",
    [SecurityCloseCodes.RATE_LIMIT_BURST_EXCEEDED]:
      "Превышен лимит частоты сообщений",
    [SecurityCloseCodes.RATE_LIMIT_OVERALL_EXCEEDED]:
      "Превышен общий лимит сообщений",
    [SecurityCloseCodes.HEARTBEAT_TIMEOUT]: "Таймаут heartbeat",
    [SecurityCloseCodes.CONNECTION_TIMEOUT]: "Таймаут соединения",
    [SecurityCloseCodes.PAYLOAD_FRAME_TOO_LARGE]: "Слишком большое сообщение",
    [SecurityCloseCodes.INSUFFICIENT_MINUTES]: "Недостаточно минут",
    [SecurityCloseCodes.SUBSCRIPTION_EXPIRED]: "Подписка истекла",
    [SecurityCloseCodes.SCHEDULED_MAINTENANCE]: "Плановое обслуживание",
    [SecurityCloseCodes.SYSTEM_OVERLOAD]: "Перегрузка системы",
  };

  return descriptions[code] || `Неизвестный security код: ${code}`;
}
