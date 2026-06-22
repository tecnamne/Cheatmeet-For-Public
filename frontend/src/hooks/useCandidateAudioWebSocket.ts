/**
 * Хук для отправки аудио данных микрофона кандидата в WebSocket
 * Использует тот же формат, что и основная запись интервью
 */
import { useRef, useCallback, useEffect } from "react";
import { getWebSocketToken } from "../lib/webSocketAuth";

interface UseCandidateAudioWebSocketOptions {
  sessionId?: string;
  onError?: (error: Error) => void;
}

interface UseCandidateAudioWebSocketReturn {
  isConnected: boolean;
  sendAudioData: (audioData: Uint8Array) => void;
  connect: () => void;
  disconnect: () => void;
}

export const useCandidateAudioWebSocket = (
  options: UseCandidateAudioWebSocketOptions = {},
): UseCandidateAudioWebSocketReturn => {
  const { sessionId, onError } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const isConnectedRef = useRef(false);

  const connect = useCallback(async () => {
    if (!sessionId) {
      console.warn(
        "⚠️ Нет sessionId для подключения к candidate audio WebSocket",
      );
      return;
    }

    try {
      console.log("🔐 Получаем WebSocket токен для candidate audio...");
      const tokenData = await getWebSocketToken(
        sessionId,
        "candidate-transcription",
      );

      const wsUrl = `${process.env.NEXT_PUBLIC_WS_URL}/ws/candidate-transcription/${sessionId}?token=${tokenData.token}`;
      console.log(
        `🔌 Подключаемся к candidate audio WebSocket (token expires in ${tokenData.expires_in}s)`,
      );

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("✅ Candidate audio WebSocket подключен");
        isConnectedRef.current = true;
      };

      ws.onclose = (event) => {
        console.log(
          "🔌 Candidate audio WebSocket отключен:",
          event.code,
          event.reason,
        );
        isConnectedRef.current = false;

        // Обработка security close codes
        if (event.code === 4400) {
          // AUTH_TOKEN_EXPIRED
          console.log(
            "🔄 WebSocket токен истёк, попробуем переподключиться...",
          );
          // Можно добавить автоматическое переподключение
        }
      };

      ws.onerror = (error) => {
        console.error("❌ Ошибка candidate audio WebSocket:", error);
        isConnectedRef.current = false;
        onError?.(new Error("Ошибка подключения к candidate audio WebSocket"));
      };
    } catch (error) {
      console.error("❌ Ошибка создания candidate audio WebSocket:", error);
      if (
        error instanceof Error &&
        error.message.includes("Failed to get WebSocket token")
      ) {
        onError?.(new Error("Ошибка аутентификации WebSocket"));
      } else {
        onError?.(
          error instanceof Error ? error : new Error("Неизвестная ошибка"),
        );
      }
    }
  }, [sessionId, onError]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      console.log("🔌 Отключаемся от candidate audio WebSocket");
      wsRef.current.close();
      wsRef.current = null;
      isConnectedRef.current = false;
    }
  }, []);

  const sendAudioData = useCallback((audioData: Uint8Array) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(audioData);
    } else if (wsRef.current?.readyState === WebSocket.CONNECTING) {
      console.warn("⚠️ WebSocket еще подключается, данные не отправлены");
    } else {
      console.warn("⚠️ WebSocket не подключен, аудио данные не отправлены");
    }
  }, []);

  // Очистка при размонтировании
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected: isConnectedRef.current,
    sendAudioData,
    connect,
    disconnect,
  };
};
