import { useRef, useCallback, useEffect } from "react";
import { safeJsonParse, interviewSessionSchema } from "@/utils/safeJson";
import { getWebSocketToken } from "@/lib/webSocketAuth";
import { wsRegistry } from "@/lib/wsRegistry";

interface WebSocketChatMessage {
  type: "chat";
  message: string;
}

interface WebSocketImageMessage {
  type: "image";
  image_data: string;
  message: string;
}

interface WebSocketImageResponseMessage {
  type: "image_response";
  response: string;
  message_id: string;
  image_path: string;
  timestamp: string;
}

interface WebSocketStatusMessage {
  type: "status";
  status: string;
  message: string;
  timestamp: string;
}

interface WebSocketResponseMessage {
  type: "response";
  response: string;
  message_id: string;
  timestamp: string;
}

interface WebSocketErrorMessage {
  type: "error";
  error: string;
  timestamp: string;
}

interface WebSocketActivityWarningMessage {
  type: "activity_warning";
  message: string;
  countdown_seconds: number;
  action_required: "continue_session";
  timestamp: string;
}

interface WebSocketLowMinutesWarningMessage {
  type: "low_minutes_warning";
  message: string;
  remaining_minutes: number;
}

interface WebSocketResponseChunkMessage {
  type: "response_chunk";
  chunk: string;
  temp_message_id: string;
  timestamp: string;
}

interface WebSocketResponseCompleteMessage {
  type: "response_complete";
  final_message_id: string;
  temp_message_id: string;
  timestamp: string;
  response_type: "quick" | "detailed" | "final";
  thinking_budget?: number; // 0, 1, 2, 3
  has_detailed_pending?: boolean;
  replaces_message_id?: string;
}

interface WebSocketImageResponseChunkMessage {
  type: "image_response_chunk";
  chunk: string;
  temp_message_id: string;
  timestamp: string;
}

interface WebSocketImageResponseCompleteMessage {
  type: "image_response_complete";
  final_message_id: string;
  temp_message_id: string;
  timestamp: string;
}

type WebSocketMessage =
  | WebSocketStatusMessage
  | WebSocketResponseMessage
  | WebSocketImageResponseMessage
  | WebSocketErrorMessage
  | WebSocketActivityWarningMessage
  | WebSocketLowMinutesWarningMessage
  | WebSocketResponseChunkMessage
  | WebSocketResponseCompleteMessage
  | WebSocketImageResponseChunkMessage
  | WebSocketImageResponseCompleteMessage;

// Internal discriminated union helper
const isOfType = <T extends WebSocketMessage["type"]>(
  msg: WebSocketMessage,
  type: T,
): msg is Extract<WebSocketMessage, { type: T }> => msg.type === type;

interface UseWebSocketChatOptions {
  sessionId?: string;
  baseUrl?: string;
  onResponse: (response: WebSocketResponseMessage) => void;
  onImageResponse?: (response: WebSocketImageResponseMessage) => void;
  onError?: (error: string) => void;
  onActivityWarning?: (
    message: string,
    countdownSeconds: number,
    sessionId: string,
  ) => void;
  onLowMinutesWarning?: (remainingMinutes: number, message: string) => void;
  onStreamingChunk?: (chunk: string, tempMessageId: string) => void;
  onStreamingComplete?: (
    finalMessageId: string,
    tempMessageId: string,
    responseType?: "quick" | "detailed" | "final",
    thinkingBudget?: number,
    hasDetailedPending?: boolean,
    replacesMessageId?: string,
  ) => void;
  onImageStreamingChunk?: (chunk: string, tempMessageId: string) => void;
  onImageStreamingComplete?: (
    finalMessageId: string,
    tempMessageId: string,
  ) => void;
  onStatus?: (status: string, message: string) => void;
}

export const useWebSocketChat = ({
  sessionId,
  baseUrl = "wss://interview-copilot.example.com",
  onResponse,
  onImageResponse,
  onError,
  onActivityWarning,
  onLowMinutesWarning,
  onStreamingChunk,
  onStreamingComplete,
  onImageStreamingChunk,
  onImageStreamingComplete,
  onStatus,
}: UseWebSocketChatOptions) => {
  const wsRef = useRef<WebSocket | null>(null);
  const isConnectedRef = useRef(false);
  const isInitializingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasCriticalErrorRef = useRef(false); // Флаг критической ошибки (504, timeout)
  const lastChatSendRef = useRef(0);
  const CHANNEL = "chat" as const;
  const sendingQueueRef = useRef<Array<string | ArrayBuffer | Uint8Array>>([]);
  const flushTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastMessageTimestampRef = useRef<number>(Date.now());

  const MAX_RECONNECT_DELAY_MS = 10_000;
  const BASE_RECONNECT_MS = 500;
  const CHAT_THROTTLE_MS = 300;
  const MAX_QUEUE_SIZE = 50;

  const sessionKeyRef = useRef<string | null>(null);

  // Функция для получения session_id
  const getSessionId = useCallback(() => {
    if (sessionId) return sessionId;

    try {
      const sessionData = localStorage.getItem("interviewSession");
      if (sessionData) {
        const parsedSession = safeJsonParse(
          sessionData,
          interviewSessionSchema,
          null,
        );
        return parsedSession?.session_id || null;
      }
    } catch (error) {
      console.error("❌ Ошибка получения session_id:", error);
    }
    return null;
  }, [sessionId]);

  // Инициализация WebSocket подключения
  const flushQueue = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    while (sendingQueueRef.current.length) {
      const item = sendingQueueRef.current.shift();
      if (item === undefined) break;
      try {
        wsRef.current.send(item);
      } catch {
        /* ignore single send errors */
      }
    }
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) return;
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      flushQueue();
    }, 50);
  }, [flushQueue]);

  const enqueueToSend = useCallback(
    (payload: string | ArrayBuffer | Uint8Array) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(payload);
        } catch {}
        return;
      }
      if (sendingQueueRef.current.length >= MAX_QUEUE_SIZE) {
        // Drop oldest
        sendingQueueRef.current.shift();
      }
      sendingQueueRef.current.push(payload);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const backoffDelay = useCallback(() => {
    const attempt = reconnectAttemptsRef.current;
    const exp = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_MS * Math.pow(2, attempt),
    );
    // jitter ±20%
    const jitter = exp * (0.2 * (Math.random() - 0.5));
    return Math.round(exp + jitter);
  }, []);

  const cleanupTimers = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  const initializeWebSocket = useCallback(async () => {
    // Предотвращаем множественные инициализации
    if (isInitializingRef.current) {
      console.log("🔌 WebSocket уже инициализируется, пропускаем...");
      return;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    isInitializingRef.current = true;

    const currentSessionId = getSessionId();

    if (!currentSessionId) {
      console.warn("⚠️ Session ID не найден для WebSocket");
      isInitializingRef.current = false;
      return;
    }

    try {
      // WebSocket Security: Получаем эфемерный токен
      console.log(
        `🔐 Получение WebSocket токена для чата сессии ${currentSessionId}`,
      );
      const tokenData = await getWebSocketToken(
        String(currentSessionId),
        "chat",
      );

      // Подключаемся с токеном
      const wsUrl = `${baseUrl}/api/backend/ws/chat/${currentSessionId}?token=${tokenData.token}`;
      console.log(
        `🔌 Подключение к WebSocket чата с токеном (expires in ${tokenData.expires_in}s)`,
      );
      console.log(`📡 WebSocket Chat URL: ${wsUrl}`);

      const ws = new WebSocket(wsUrl);
      const registryKey = `${CHANNEL}:${currentSessionId}`;
      sessionKeyRef.current = registryKey;
      wsRegistry.register(CHANNEL, String(currentSessionId), ws);

      ws.onopen = () => {
        console.log("✅ WebSocket чат подключен с Security токеном");
        isConnectedRef.current = true;
        isInitializingRef.current = false;
        reconnectAttemptsRef.current = 0;
        flushQueue();
      };

      ws.onmessage = (event) => {
        // Обновляем timestamp последнего сообщения для мониторинга активности
        lastMessageTimestampRef.current = Date.now();

        // Логируем ВСЕ входящие сообщения для диагностики
        const messageType = typeof event.data;
        const messagePreview =
          typeof event.data === "string"
            ? event.data.substring(0, 100)
            : `[${messageType}] ${event.data instanceof ArrayBuffer ? `ArrayBuffer(${event.data.byteLength} bytes)` : "Blob"}`;

        console.log(`📨 [CHAT-WS] Message received:`, {
          type: messageType,
          preview: messagePreview,
          timestamp: new Date().toISOString(),
          sessionId: currentSessionId,
          readyState: ws.readyState,
          bufferedAmount: ws.bufferedAmount,
          queueLength: sendingQueueRef.current.length,
          documentVisible: !document.hidden,
        });

        // ШАГ 1: Проверить тип данных (текст или бинарные)
        if (typeof event.data !== "string") {
          // Бинарные данные (если есть) - обработать отдельно
          console.log(
            `📦 [CHAT-WS] Received binary data (${event.data instanceof ArrayBuffer ? event.data.byteLength : "unknown"} bytes)`,
          );
          return;
        }

        // ШАГ 2: Распарсить JSON
        let parsedData: WebSocketMessage | { type: "ping"; timestamp?: number };
        try {
          parsedData = JSON.parse(event.data);
        } catch {
          console.warn(
            `❌ [CHAT-WS] Failed to parse message as JSON:`,
            event.data.substring(0, 200),
          );
          return;
        }

        // ШАГ 3: Обработать ping НЕМЕДЛЕННО (высший приоритет)
        if (parsedData.type === "ping") {
          const now = new Date().toISOString();
          console.log(`🏓 [CHAT-WS] Ping received at ${now}`, {
            timestamp:
              "timestamp" in parsedData ? parsedData.timestamp : undefined,
            sessionId: currentSessionId,
            readyState: ws.readyState,
            bufferedAmount: ws.bufferedAmount,
            queueLength: sendingQueueRef.current.length,
          });

          // Отправить pong как JSON объект (требование бэкенда)
          const pongMessage = JSON.stringify({ type: "pong" });
          ws.send(pongMessage);

          console.log(`🏓 [CHAT-WS] Pong sent at ${new Date().toISOString()}`, {
            readyState: ws.readyState,
            bufferedAmount: ws.bufferedAmount,
          });
          return; // НЕ продолжать обработку
        }

        // ШАГ 4: Обработать остальные типы сообщений
        // Если не ping, то это WebSocketMessage - безопасно кастовать
        const data = parsedData as WebSocketMessage;
        wsRegistry.updateActivity(CHANNEL, String(currentSessionId));

        if (isOfType(data, "status")) {
          onStatus?.(data.status, data.message);
          return;
        }
        if (isOfType(data, "response")) {
          onResponse(data);
          return;
        }

        if (isOfType(data, "image_response")) {
          onImageResponse?.(data);
          return;
        }
        if (isOfType(data, "error")) {
          onError?.(data.error);
          return;
        }
        if (isOfType(data, "activity_warning") && currentSessionId) {
          onActivityWarning?.(
            data.message,
            data.countdown_seconds,
            String(currentSessionId),
          );
          return;
        }
        if (isOfType(data, "low_minutes_warning")) {
          onLowMinutesWarning?.(data.remaining_minutes, data.message);
          return;
        }
        if (isOfType(data, "response_chunk")) {
          onStreamingChunk?.(data.chunk, data.temp_message_id);
          return;
        }
        if (isOfType(data, "response_complete")) {
          onStreamingComplete?.(
            data.final_message_id,
            data.temp_message_id,
            data.response_type,
            data.thinking_budget,
            data.has_detailed_pending,
            data.replaces_message_id,
          );
          return;
        }
        if (isOfType(data, "image_response_chunk")) {
          console.log("📸 [CHAT-WS] Image streaming chunk received:", {
            tempMessageId: data.temp_message_id,
            chunkLength: data.chunk.length,
          });
          onImageStreamingChunk?.(data.chunk, data.temp_message_id);
          return;
        }
        if (isOfType(data, "image_response_complete")) {
          console.log("✅ [CHAT-WS] Image streaming complete:", {
            finalMessageId: data.final_message_id,
            tempMessageId: data.temp_message_id,
          });
          onImageStreamingComplete?.(
            data.final_message_id,
            data.temp_message_id,
          );
          return;
        }
      };

      ws.onclose = (event) => {
        const closeTime = new Date().toISOString();
        console.log(`🔌 [CHAT-WS] WebSocket closed at ${closeTime}`, {
          code: event.code,
          reason: event.reason || "(no reason)",
          wasClean: event.wasClean,
          sessionId: currentSessionId,
          reconnectAttempts: reconnectAttemptsRef.current,
          hasCriticalError: hasCriticalErrorRef.current,
          queueLength: sendingQueueRef.current.length,
        });

        // Дополнительное логирование для Heartbeat timeout
        if (event.code === 1001 && event.reason.includes("Heartbeat")) {
          console.warn(`⚠️ [CHAT-WS] HEARTBEAT TIMEOUT DETECTED`, {
            message: "Server did not receive pong from client",
            possibleCauses: [
              "Browser tab throttled",
              "Network issues",
              "Client frozen",
            ],
            sessionId: currentSessionId,
          });
        }

        // Abnormal closure - соединение разорвано
        if (event.code === 1006) {
          console.error(`❌ [CHAT-WS] ABNORMAL CLOSURE (1006)`, {
            message: "Connection failed before handshake completed",
            possibleCauses: [
              "Nginx timeout",
              "Backend crashed",
              "Network issues",
              "SSL problems",
            ],
            sessionId: currentSessionId,
            url: ws.url.substring(0, 150),
          });
        }

        isConnectedRef.current = false;
        isInitializingRef.current = false;
        wsRegistry.unregister(CHANNEL, String(currentSessionId));

        // Проверка на критическую ошибку - не переподключаемся если сервер недоступен
        if (hasCriticalErrorRef.current) {
          console.log("🚫 Критическая ошибка активна, пропускаем reconnect");
          return;
        }

        // WebSocket Security: Обработка security close codes
        if (event.code >= 4400 && event.code <= 4469) {
          console.log(`🔒 Security close code: ${event.code}`);
          // Автоматически переподключаемся для токенов с истекшим сроком
          if (event.code === 4400) {
            // AUTH_TOKEN_EXPIRED
            console.log("🔄 Токен истек, переподключаемся с новым токеном...");
            const delay = backoffDelay();
            reconnectAttemptsRef.current++;
            reconnectTimerRef.current = setTimeout(() => {
              initializeWebSocket();
            }, delay);
          } else {
            // Для других security кодов показываем ошибку
            onError?.(`Ошибка безопасности WebSocket: ${event.reason}`);
          }
        } else if (event.code !== 1000) {
          // Стандартная логика переподключения
          const delay = backoffDelay();
          reconnectAttemptsRef.current++;
          reconnectTimerRef.current = setTimeout(() => {
            initializeWebSocket();
          }, delay);
        }
      };

      ws.onerror = (error) => {
        console.error(
          `❌ [CHAT-WS] WebSocket error at ${new Date().toISOString()}`,
          {
            readyState: ws.readyState,
            readyStateText: ["CONNECTING", "OPEN", "CLOSING", "CLOSED"][
              ws.readyState
            ],
            sessionId: currentSessionId,
            url: ws.url.substring(0, 150),
            queueLength: sendingQueueRef.current.length,
            error: error,
          },
        );
        isConnectedRef.current = false;
        isInitializingRef.current = false;
      };

      wsRef.current = ws;
    } catch (error) {
      console.error("❌ Ошибка инициализации WebSocket чата:", error);
      isInitializingRef.current = false;

      // Проверка на критические ошибки (504, timeout)
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (
        errorMsg.includes("timeout") ||
        errorMsg.includes("504") ||
        errorMsg.includes("недоступен")
      ) {
        console.error(
          "🚨 Критическая ошибка WebSocket: сервер недоступен, прекращаем reconnect попытки",
        );
        hasCriticalErrorRef.current = true;
        onError?.("Сервер временно недоступен. Пожалуйста, попробуйте позже.");
        return; // Прекращаем reconnect
      }

      // WebSocket Security: Специальная обработка ошибок токена
      if (
        error instanceof Error &&
        error.message.includes("Failed to get WebSocket token")
      ) {
        onError?.("Не удалось получить токен для WebSocket подключения");
      } else {
        onError?.("Ошибка подключения к WebSocket чата");
      }
    }
  }, [
    getSessionId,
    onResponse,
    onImageResponse,
    onError,
    onActivityWarning,
    onLowMinutesWarning,
    onStreamingChunk,
    onStreamingComplete,
    onImageStreamingChunk,
    onImageStreamingComplete,
    onStatus,
    baseUrl,
    backoffDelay,
    flushQueue,
  ]);

  // Функция для отправки сообщения
  const sendMessage = useCallback(
    (message: string) => {
      const trimmed = message.trim();
      if (!trimmed) return false;
      const now = Date.now();
      if (now - lastChatSendRef.current < CHAT_THROTTLE_MS) {
        // Drop (можно позже сделать merge)
        return false;
      }
      lastChatSendRef.current = now;
      const chatMessage: WebSocketChatMessage = {
        type: "chat",
        message: trimmed,
      };
      try {
        enqueueToSend(JSON.stringify(chatMessage));
        return true;
      } catch {
        return false;
      }
    },
    [enqueueToSend],
  );

  // Функция для отправки изображения
  const sendImage = useCallback(
    (imageData: string, message?: string) => {
      if (!imageData) {
        console.warn("⚠️ Нет данных изображения для отправки");
        return false;
      }

      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        console.error("❌ WebSocket не подключен");
        if (onError) {
          onError("Нет подключения к AI сервису");
        }
        return false;
      }

      try {
        const imageMessage: WebSocketImageMessage = {
          type: "image",
          image_data: imageData,
          message:
            message || "Получил эту задачу на интервью, помоги мне её решить",
        };

        console.log("📤 Отправляем изображение в WebSocket");
        wsRef.current.send(JSON.stringify(imageMessage));
        return true;
      } catch (error) {
        console.error("❌ Ошибка отправки изображения:", error);
        if (onError) {
          onError("Ошибка отправки изображения");
        }
        return false;
      }
    },
    [onError],
  );

  // Функция для закрытия подключения
  const disconnect = useCallback(() => {
    cleanupTimers();
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, "Manual disconnect");
      } catch {}
      wsRef.current = null;
    }
    if (sessionKeyRef.current) {
      const [, sid] = sessionKeyRef.current.split(":");
      wsRegistry.unregister(CHANNEL, sid);
      sessionKeyRef.current = null;
    }
    isConnectedRef.current = false;
    isInitializingRef.current = false;
  }, [cleanupTimers]);
  // Auto cleanup on unmount
  useEffect(() => {
    return () => disconnect();
  }, [disconnect]);

  // Мониторинг состояния браузерной вкладки
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isVisible = !document.hidden;
      const timeSinceLastMessage = Date.now() - lastMessageTimestampRef.current;

      console.log(`👁️ [CHAT-WS] Page visibility changed:`, {
        visible: isVisible,
        state: document.visibilityState,
        wsConnected: isConnectedRef.current,
        wsReadyState: wsRef.current?.readyState,
        timeSinceLastMessage: `${Math.round(timeSinceLastMessage / 1000)}s`,
        queueLength: sendingQueueRef.current.length,
        sessionId: sessionKeyRef.current,
      });

      if (isVisible && timeSinceLastMessage > 30000 && isConnectedRef.current) {
        console.warn(
          `⚠️ [CHAT-WS] Tab was hidden for ${Math.round(timeSinceLastMessage / 1000)}s, WebSocket may have timed out`,
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Проверка состояния подключения
  const isConnected = useCallback(() => {
    return (
      wsRef.current?.readyState === WebSocket.OPEN && isConnectedRef.current
    );
  }, []);

  // Проверка состояния "подключается"
  const isConnecting = useCallback(() => {
    return isInitializingRef.current;
  }, []);

  return {
    initializeWebSocket,
    sendMessage,
    sendImage,
    disconnect,
    isConnected,
    isConnecting,
  };
};
