/**
 * Hook для управления WebSocket подключением для передачи аудио чанков на бэкенд
 * С поддержкой WebSocket Security (двухэтапная аутентификация)
 */

import { useRef, useCallback, useEffect } from "react";
import { safeJsonParse, interviewSessionSchema } from "../utils/safeJson";
import { getWebSocketToken } from "../lib/webSocketAuth";
import { wsRegistry } from "../lib/wsRegistry";
import { WEBSOCKET_BACKPRESSURE_CONFIG } from "../utils/constants";

interface WebSocketMessage {
  type:
    | "error"
    | "transcription"
    | "status"
    | "activity_warning"
    | "low_minutes_warning";
  timestamp: string;
}

interface WebSocketErrorMessage extends WebSocketMessage {
  type: "error";
  error: string;
}

interface WebSocketTranscriptionMessage extends WebSocketMessage {
  type: "transcription";
  is_final: boolean;
  text: string;
  confidence: number;
  id: string;
}

interface WebSocketStatusMessage extends WebSocketMessage {
  type: "status";
  status: "processing" | "ready" | "stopped";
  message: string;
}

interface WebSocketActivityWarningMessage extends WebSocketMessage {
  type: "activity_warning";
  message: string;
  countdown_seconds: number;
  action_required: "continue_session";
}

interface WebSocketLowMinutesWarningMessage extends WebSocketMessage {
  type: "low_minutes_warning";
  message: string;
  remaining_minutes: number;
}

interface UseTranscriptionWebSocketOptions {
  sessionId?: string;
  baseUrl?: string;
  onError?: (error: string) => void;
  onTranscription?: (transcription: {
    id: string;
    text: string;
    timestamp: string;
    isFinal: boolean;
    confidence: number;
  }) => void;
  onStatusChange?: (
    status: "processing" | "ready" | "stopped",
    message: string,
  ) => void;
  onActivityWarning?: (
    message: string,
    countdownSeconds: number,
    sessionId: string,
  ) => void;
  onLowMinutesWarning?: (remainingMinutes: number, message: string) => void;
}

export const useTranscriptionWebSocket = ({
  sessionId,
  baseUrl = "wss://interview-copilot.example.com",
  onError,
  onTranscription,
  onStatusChange,
  onActivityWarning,
  onLowMinutesWarning,
}: UseTranscriptionWebSocketOptions) => {
  const wsRef = useRef<WebSocket | null>(null);
  const isConnectedRef = useRef(false);
  const isInitializingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasCriticalErrorRef = useRef(false); // Флаг критической ошибки (504, timeout)
  const CHANNEL = "transcription" as const;
  const sessionKeyRef = useRef<string | null>(null);
  const BASE_RECONNECT_MS = 500;
  const MAX_RECONNECT_DELAY_MS = 10_000;
  const peakBufferedAmountRef = useRef(0);
  const lastBackpressureLogRef = useRef(0);
  const droppedChunksRef = useRef(0);
  const lastMessageTimestampRef = useRef<number>(Date.now());

  const backoffDelay = useCallback(() => {
    const attempt = reconnectAttemptsRef.current;
    const exp = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_MS * Math.pow(2, attempt),
    );
    const jitter = exp * (0.2 * (Math.random() - 0.5));
    return Math.round(exp + jitter);
  }, []);

  const cleanupTimers = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  // Функция для получения session_id
  const getSessionId = useCallback(() => {
    if (sessionId) return sessionId;

    try {
      const sessionData = localStorage.getItem("interviewSession");
      if (sessionData) {
        const sessionInfo = safeJsonParse(
          sessionData,
          interviewSessionSchema,
          null,
        );
        return sessionInfo?.session_id || null;
      }
    } catch (error) {
      console.error("❌ Ошибка получения session_id:", error);
    }
    return null;
  }, [sessionId]);

  // Инициализация WebSocket подключения для передачи аудио
  const initializeWebSocket = useCallback(async () => {
    // Предотвращаем множественные инициализации
    if (isInitializingRef.current) {
      console.log(
        "🎤 Transcription WebSocket уже инициализируется, пропускаем...",
      );
      return;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    isInitializingRef.current = true;

    const currentSessionId = getSessionId();

    if (!currentSessionId) {
      console.warn("⚠️ Session ID не найден для Transcription WebSocket");
      isInitializingRef.current = false;
      return;
    }

    try {
      // WebSocket Security: Получаем эфемерный токен
      console.log(
        `🔐 Получение WebSocket токена для сессии ${currentSessionId}`,
      );
      const tokenData = await getWebSocketToken(
        String(currentSessionId),
        "transcription",
      );

      // Подключаемся с токеном
      const wsUrl = `${baseUrl}/api/backend/ws/transcription/${currentSessionId}?token=${tokenData.token}`;
      console.log(
        `🔌 Подключение к WebSocket с токеном (expires in ${tokenData.expires_in}s)`,
      );
      console.log(`📡 WebSocket Transcription URL: ${wsUrl}`);

      const ws = new WebSocket(wsUrl);
      sessionKeyRef.current = `${CHANNEL}:${currentSessionId}`;
      wsRegistry.register(CHANNEL, String(currentSessionId), ws);

      ws.onopen = () => {
        console.log("✅ WebSocket транскрипция подключен с Security токеном");
        isConnectedRef.current = true;
        isInitializingRef.current = false;
        reconnectAttemptsRef.current = 0;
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

        console.log(`📨 [TRANSCRIPTION-WS] Message received:`, {
          type: messageType,
          preview: messagePreview,
          timestamp: new Date().toISOString(),
          sessionId: currentSessionId,
          readyState: ws.readyState,
          bufferedAmount: ws.bufferedAmount,
          documentVisible: !document.hidden,
        });

        // ШАГ 1: Проверить тип данных (текст или бинарные)
        if (typeof event.data !== "string") {
          // Бинарные данные от Deepgram или других источников
          console.log(
            `📦 [TRANSCRIPTION-WS] Received binary data (${event.data instanceof ArrayBuffer ? event.data.byteLength : "unknown"} bytes)`,
          );
          return;
        }

        // ШАГ 2: Распарсить JSON
        let parsedData: WebSocketMessage | { type: "ping"; timestamp?: number };
        try {
          parsedData = JSON.parse(event.data);
        } catch {
          console.warn(
            `❌ [TRANSCRIPTION-WS] Failed to parse message as JSON:`,
            event.data.substring(0, 200),
          );
          return;
        }

        // ШАГ 3: Обработать ping НЕМЕДЛЕННО (высший приоритет)
        if (parsedData.type === "ping") {
          const now = new Date().toISOString();
          console.log(`🏓 [TRANSCRIPTION-WS] Ping received at ${now}`, {
            timestamp:
              "timestamp" in parsedData ? parsedData.timestamp : undefined,
            sessionId: currentSessionId,
            readyState: ws.readyState,
            bufferedAmount: ws.bufferedAmount,
          });

          // Отправить pong как JSON объект (требование бэкенда)
          const pongMessage = JSON.stringify({ type: "pong" });
          ws.send(pongMessage);

          console.log(
            `🏓 [TRANSCRIPTION-WS] Pong sent at ${new Date().toISOString()}`,
            {
              readyState: ws.readyState,
              bufferedAmount: ws.bufferedAmount,
            },
          );
          return; // НЕ продолжать обработку
        }

        // ШАГ 4: Обработать остальные типы сообщений
        // Если не ping, то это WebSocketMessage - безопасно кастовать
        const data = parsedData as WebSocketMessage;
        wsRegistry.updateActivity(CHANNEL, String(currentSessionId));
        switch (data.type) {
          case "error":
            onError?.((data as WebSocketErrorMessage).error);
            break;
          case "transcription":
            const t = data as WebSocketTranscriptionMessage;
            onTranscription?.({
              id: t.id,
              text: t.text,
              timestamp: t.timestamp,
              isFinal: t.is_final,
              confidence: t.confidence,
            });
            break;
          case "status":
            const s = data as WebSocketStatusMessage;
            onStatusChange?.(s.status, s.message);
            break;
          case "activity_warning":
            const aw = data as WebSocketActivityWarningMessage;
            if (currentSessionId)
              onActivityWarning?.(
                aw.message,
                aw.countdown_seconds,
                String(currentSessionId),
              );
            break;
          case "low_minutes_warning":
            const lm = data as WebSocketLowMinutesWarningMessage;
            onLowMinutesWarning?.(lm.remaining_minutes, lm.message);
            break;
        }
      };

      ws.onclose = (event) => {
        const closeTime = new Date().toISOString();
        console.log(`🔌 [TRANSCRIPTION-WS] WebSocket closed at ${closeTime}`, {
          code: event.code,
          reason: event.reason || "(no reason)",
          wasClean: event.wasClean,
          sessionId: currentSessionId,
          reconnectAttempts: reconnectAttemptsRef.current,
          hasCriticalError: hasCriticalErrorRef.current,
        });

        // Дополнительное логирование для Heartbeat timeout
        if (event.code === 1001 && event.reason.includes("Heartbeat")) {
          console.warn(`⚠️ [TRANSCRIPTION-WS] HEARTBEAT TIMEOUT DETECTED`, {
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
          console.error(`❌ [TRANSCRIPTION-WS] ABNORMAL CLOSURE (1006)`, {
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

        // Legacy error handling
        if (event.code === 1008)
          onError?.("Ошибка аутентификации или сессия уже активна");
        if (event.code === 1011)
          onError?.("Ошибка сервера при обработке аудио");
      };

      ws.onerror = (error) => {
        console.error(
          `❌ [TRANSCRIPTION-WS] WebSocket error at ${new Date().toISOString()}`,
          {
            readyState: ws.readyState,
            readyStateText: ["CONNECTING", "OPEN", "CLOSING", "CLOSED"][
              ws.readyState
            ],
            sessionId: currentSessionId,
            url: ws.url.substring(0, 150),
            error: error,
          },
        );
        isConnectedRef.current = false;
        isInitializingRef.current = false;
      };

      wsRef.current = ws;
    } catch (error) {
      console.error("❌ Ошибка инициализации Transcription WebSocket:", error);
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
        onError?.("Ошибка подключения к WebSocket");
      }
    }
  }, [
    getSessionId,
    onError,
    onTranscription,
    onStatusChange,
    onActivityWarning,
    onLowMinutesWarning,
    baseUrl,
    backoffDelay,
  ]);

  // Функция для отправки аудио чанка
  const sendAudioChunk = useCallback(
    (audioData: Uint8Array) => {
      const ws = wsRef.current;

      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn(
          "⚠️ Transcription WebSocket не подключен, пропускаем аудио чанк",
        );
        return false;
      }

      const bufferedAmount = ws.bufferedAmount;
      if (bufferedAmount > peakBufferedAmountRef.current) {
        peakBufferedAmountRef.current = bufferedAmount;
        console.warn("📈 [TRANSCRIPTION-WS] Новый пик bufferedAmount", {
          bytes: bufferedAmount,
          threshold: WEBSOCKET_BACKPRESSURE_CONFIG.MAX_BUFFERED_BYTES,
        });
      }

      const now = Date.now();
      if (
        bufferedAmount >
          WEBSOCKET_BACKPRESSURE_CONFIG.WARNING_THRESHOLD_BYTES &&
        now - lastBackpressureLogRef.current >=
          WEBSOCKET_BACKPRESSURE_CONFIG.LOG_THROTTLE_MS
      ) {
        console.warn("⚠️ [TRANSCRIPTION-WS] Очередь отправки растет", {
          bufferedAmount,
          threshold: WEBSOCKET_BACKPRESSURE_CONFIG.MAX_BUFFERED_BYTES,
        });
        lastBackpressureLogRef.current = now;
      }

      if (bufferedAmount > WEBSOCKET_BACKPRESSURE_CONFIG.MAX_BUFFERED_BYTES) {
        droppedChunksRef.current += 1;
        if (
          now - lastBackpressureLogRef.current >=
          WEBSOCKET_BACKPRESSURE_CONFIG.LOG_THROTTLE_MS
        ) {
          console.warn(
            "🚫 [TRANSCRIPTION-WS] Пропускаем аудио-чанк из-за backpressure",
            {
              bufferedAmount,
              maxBufferedBytes:
                WEBSOCKET_BACKPRESSURE_CONFIG.MAX_BUFFERED_BYTES,
              droppedChunks: droppedChunksRef.current,
            },
          );
          lastBackpressureLogRef.current = now;
        }
        return false;
      }

      try {
        // Отправляем бинарные данные напрямую
        ws.send(audioData);
        return true;
      } catch (error) {
        console.error("❌ Ошибка отправки аудио чанка:", error);
        if (onError) {
          onError("Ошибка отправки аудио данных");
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
    }
    wsRef.current = null;
    if (sessionKeyRef.current) {
      const [, sid] = sessionKeyRef.current.split(":");
      wsRegistry.unregister(CHANNEL, sid);
      sessionKeyRef.current = null;
    }
    isConnectedRef.current = false;
    isInitializingRef.current = false;
  }, [cleanupTimers]);
  useEffect(() => () => disconnect(), [disconnect]);

  // Мониторинг состояния браузерной вкладки
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isVisible = !document.hidden;
      const timeSinceLastMessage = Date.now() - lastMessageTimestampRef.current;

      console.log(`👁️ [TRANSCRIPTION-WS] Page visibility changed:`, {
        visible: isVisible,
        state: document.visibilityState,
        wsConnected: isConnectedRef.current,
        wsReadyState: wsRef.current?.readyState,
        timeSinceLastMessage: `${Math.round(timeSinceLastMessage / 1000)}s`,
        sessionId: sessionKeyRef.current,
      });

      if (isVisible && timeSinceLastMessage > 30000 && isConnectedRef.current) {
        console.warn(
          `⚠️ [TRANSCRIPTION-WS] Tab was hidden for ${Math.round(timeSinceLastMessage / 1000)}s, WebSocket may have timed out`,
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

  return {
    initializeWebSocket,
    sendAudioChunk,
    disconnect,
    isConnected,
  };
};
