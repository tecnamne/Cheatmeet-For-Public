/**
 * Hook для управления WebSocket подключением для передачи аудио кандидата на бэкенд
 * Поддерживает как WebSocket Security (новый), так и явную передачу токена (legacy)
 * Унифицированный API с wsRegistry, backoff, cleanup
 */

import { useRef, useCallback, useEffect } from "react";
import { getWebSocketToken } from "../lib/webSocketAuth";
import { safeJsonParse, interviewSessionSchema } from "../utils/safeJson";
import { wsRegistry } from "../lib/wsRegistry";
import { WEBSOCKET_BACKPRESSURE_CONFIG } from "../utils/constants";

interface UseCandidateTranscriptionWebSocketOptions {
  sessionId?: string;
  token?: string;
  baseUrl?: string;
  onError?: (error: string) => void;
  onTranscription?: (transcription: {
    id: string;
    text: string;
    timestamp: string;
    isFinal: boolean;
    confidence: number;
  }) => void;
}

export const useCandidateTranscriptionWebSocket = ({
  sessionId,
  token,
  baseUrl = "wss://interview-copilot.example.com",
  onError,
  onTranscription,
}: UseCandidateTranscriptionWebSocketOptions) => {
  // Убеждаемся, что базовый URL использует wss://
  const secureBaseUrl = baseUrl.startsWith("ws://")
    ? baseUrl.replace("ws://", "wss://")
    : baseUrl;

  const wsRef = useRef<WebSocket | null>(null);
  const isConnectedRef = useRef(false);
  const isInitializingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasCriticalErrorRef = useRef(false); // Флаг критической ошибки (504, timeout)
  const CHANNEL = "candidate" as const;
  const sessionKeyRef = useRef<string | null>(null);
  const BASE_RECONNECT_MS = 500;
  const MAX_RECONNECT_DELAY_MS = 10_000;
  const peakBufferedAmountRef = useRef(0);
  const lastBackpressureLogRef = useRef(0);
  const droppedChunksRef = useRef(0);
  const lastMessageTimestampRef = useRef<number>(Date.now()); // Для мониторинга активности

  const backoffDelay = useCallback(() => {
    const attempt = reconnectAttemptsRef.current;
    const exp = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_MS * Math.pow(2, attempt),
    );
    const jitter = exp * (0.2 * (Math.random() - 0.5));
    return Math.round(exp + jitter);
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

  // Инициализация WebSocket подключения для передачи аудио кандидата
  const initializeWebSocket = useCallback(async () => {
    // Предотвращаем множественные инициализации
    if (isInitializingRef.current) {
      console.log("🎙️ Candidate WebSocket уже инициализируется, пропускаем...");
      return;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    isInitializingRef.current = true;

    const currentSessionId = getSessionId();

    if (!currentSessionId) {
      console.warn("⚠️ Session ID не найден для Candidate WebSocket");
      isInitializingRef.current = false;
      return;
    }

    try {
      let wsToken: string;

      // Поддержка двух режимов: WebSocket Security (новый) и legacy токен
      if (token) {
        // Legacy режим: используем переданный токен
        console.log(
          `🔑 Candidate WebSocket: используем переданный токен (legacy)`,
        );
        wsToken = token;
      } else {
        // WebSocket Security: получаем эфемерный токен
        console.log(
          `🔐 Получение WebSocket токена для candidate сессии ${currentSessionId}`,
        );
        const tokenData = await getWebSocketToken(
          String(currentSessionId),
          "candidate-transcription",
        );
        wsToken = tokenData.token;
        console.log(
          `🔌 Candidate WebSocket Security: expires in ${tokenData.expires_in}s`,
        );
      }

      const wsUrl = `${secureBaseUrl}/api/backend/ws/candidate-transcription/${currentSessionId}?token=${wsToken}`;
      console.log(`📡 WebSocket Candidate Transcription URL: ${wsUrl}`);
      if (!wsUrl.startsWith("wss://")) {
        isInitializingRef.current = false;
        return;
      }

      const ws = new WebSocket(wsUrl);
      sessionKeyRef.current = `${CHANNEL}:${currentSessionId}`;
      wsRegistry.register(CHANNEL, String(currentSessionId), ws);

      ws.onopen = () => {
        console.log("✅ WebSocket candidate подключен");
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

        console.log(`📨 [CANDIDATE-WS] Message received:`, {
          type: messageType,
          preview: messagePreview,
          timestamp: new Date().toISOString(),
          sessionId: currentSessionId,
          readyState: ws.readyState,
          bufferedAmount: ws.bufferedAmount,
          documentVisible: !document.hidden,
          timeSinceLastMessage: 0, // Это текущее сообщение
        });

        // ШАГ 1: Проверить тип данных (текст или бинарные)
        if (typeof event.data !== "string") {
          // Бинарные данные (если есть) - обработать отдельно
          console.log(
            `📦 [CANDIDATE-WS] Received binary data (${event.data instanceof ArrayBuffer ? event.data.byteLength : "unknown"} bytes)`,
          );
          return;
        }

        // ШАГ 2: Распарсить JSON
        let parsedData: { type: string; [key: string]: unknown };
        try {
          parsedData = JSON.parse(event.data);
        } catch {
          console.warn(
            `❌ [CANDIDATE-WS] Failed to parse message as JSON:`,
            event.data.substring(0, 200),
          );
          return;
        }

        // ШАГ 3: Обработать ping НЕМЕДЛЕННО (высший приоритет)
        if (parsedData.type === "ping") {
          const now = new Date().toISOString();
          console.log(`🏓 [CANDIDATE-WS] Ping received at ${now}`, {
            timestamp: parsedData.timestamp,
            sessionId: currentSessionId,
            readyState: ws.readyState,
            bufferedAmount: ws.bufferedAmount,
          });

          // Отправить pong как JSON объект (требование бэкенда)
          const pongMessage = JSON.stringify({ type: "pong" });
          ws.send(pongMessage);

          console.log(
            `🏓 [CANDIDATE-WS] Pong sent at ${new Date().toISOString()}`,
            {
              readyState: ws.readyState,
              bufferedAmount: ws.bufferedAmount,
            },
          );
          return; // НЕ продолжать обработку
        }

        // ШАГ 4: Обработать остальные типы сообщений
        if (parsedData.type === "transcription") {
          onTranscription?.({
            id: String(parsedData.id || ""),
            text: String(parsedData.text || ""),
            timestamp: String(parsedData.timestamp || ""),
            isFinal: Boolean(parsedData.is_final),
            confidence: Number(parsedData.confidence || 0),
          });
        } else if (parsedData.type === "error") {
          onError?.(String(parsedData.error || "Unknown error"));
        }
      };

      ws.onclose = (event) => {
        const closeTime = new Date().toISOString();
        console.log(`🔌 [CANDIDATE-WS] WebSocket closed at ${closeTime}`, {
          code: event.code,
          reason: event.reason || "(no reason)",
          wasClean: event.wasClean,
          sessionId: currentSessionId,
          reconnectAttempts: reconnectAttemptsRef.current,
          hasCriticalError: hasCriticalErrorRef.current,
        });

        // Дополнительное логирование для Heartbeat timeout
        if (event.code === 1001 && event.reason.includes("Heartbeat")) {
          console.warn(`⚠️ [CANDIDATE-WS] HEARTBEAT TIMEOUT DETECTED`, {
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
          console.error(`❌ [CANDIDATE-WS] ABNORMAL CLOSURE (1006)`, {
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
          `❌ [CANDIDATE-WS] WebSocket error at ${new Date().toISOString()}`,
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
      console.error("❌ Ошибка инициализации Candidate WebSocket:", error);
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
        onError?.("Ошибка подключения к WebSocket candidate");
      }
    }
  }, [
    getSessionId,
    token,
    onError,
    onTranscription,
    secureBaseUrl,
    backoffDelay,
  ]);

  // Функция для отправки аудио чанка
  const sendAudioChunk = useCallback(
    (audioData: Uint8Array) => {
      const ws = wsRef.current;

      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn(
          "⚠️ Candidate WebSocket не подключен, пропускаем аудио чанк",
        );
        return false;
      }

      const bufferedAmount = ws.bufferedAmount;
      if (bufferedAmount > peakBufferedAmountRef.current) {
        peakBufferedAmountRef.current = bufferedAmount;
        console.warn("📈 [CANDIDATE-WS] Новый пик bufferedAmount", {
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
        console.warn("⚠️ [CANDIDATE-WS] Очередь отправки растет", {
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
            "🚫 [CANDIDATE-WS] Пропускаем аудио-чанк из-за backpressure",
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
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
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
  }, []);
  useEffect(() => () => disconnect(), [disconnect]);

  // Мониторинг состояния браузерной вкладки (Page Visibility API)
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isVisible = !document.hidden;
      const timeSinceLastMessage = Date.now() - lastMessageTimestampRef.current;

      console.log(`👁️ [CANDIDATE-WS] Page visibility changed:`, {
        visible: isVisible,
        state: document.visibilityState,
        wsConnected: isConnectedRef.current,
        wsReadyState: wsRef.current?.readyState,
        timeSinceLastMessage: `${Math.round(timeSinceLastMessage / 1000)}s`,
        sessionId: sessionKeyRef.current,
      });

      // Если вкладка была скрыта долго и есть активное соединение, логируем предупреждение
      if (isVisible && timeSinceLastMessage > 30000 && isConnectedRef.current) {
        console.warn(
          `⚠️ [CANDIDATE-WS] Tab was hidden for ${Math.round(timeSinceLastMessage / 1000)}s, WebSocket may have timed out`,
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
    // Legacy API support
    connect: initializeWebSocket,
  };
};

// Legacy export for backward compatibility
export const useCandidateTranscription = useCandidateTranscriptionWebSocket;
