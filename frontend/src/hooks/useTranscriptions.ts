/**
 * Hook для управления транскрипциями через бэкенд WebSocket
 */

import { useState, useCallback, useRef } from "react";
import type { TranscriptionItem } from "../types/interview";
import { useTranscriptionWebSocket } from "./useTranscriptionWebSocket";

interface UseTranscriptionsProps {
  onError?: (error: Error) => void;
  onActivityWarning?: (
    message: string,
    countdownSeconds: number,
    sessionId: string,
  ) => void;
  onLowMinutesWarning?: (remainingMinutes: number, message: string) => void;
}

interface UseTranscriptionsReturn {
  transcriptions: Array<{
    id: string;
    text: string;
    timestamp: Date;
    isFinal: boolean;
  }>;
  isConnected: boolean;
  startTranscription: () => Promise<void>;
  stopTranscription: () => void;
  sendAudioData: (audioData: Uint8Array) => void;
  clearTranscriptions: () => void;
}

export function useTranscriptions({
  onError,
  onActivityWarning,
  onLowMinutesWarning,
}: UseTranscriptionsProps = {}): UseTranscriptionsReturn {
  const [transcriptions, setTranscriptions] = useState<TranscriptionItem[]>([]);
  const currentInterimIdRef = useRef<string | null>(null); // ID текущей interim карточки

  // Обработчик получения транскрипции от бэкенда
  const handleTranscription = useCallback(
    (transcription: {
      id: string;
      text: string;
      timestamp: string;
      isFinal: boolean;
      confidence: number;
    }) => {
      const transcriptionItem: TranscriptionItem = {
        id: transcription.id,
        text: transcription.text,
        timestamp: new Date(transcription.timestamp).getTime(),
        isFinal: transcription.isFinal,
        confidence: transcription.confidence,
      };

      if (transcription.isFinal) {
        // Финальная транскрипция
        if (currentInterimIdRef.current) {
          // Обновляем существующую interim карточку как финальную
          setTranscriptions((prev) =>
            prev.map((item) =>
              item.id === currentInterimIdRef.current
                ? { ...transcriptionItem, id: currentInterimIdRef.current }
                : item,
            ),
          );
          currentInterimIdRef.current = null;
        } else {
          // Добавляем новую финальную карточку ВВЕРХ (если не было interim)
          setTranscriptions((prev) => [transcriptionItem, ...prev]);
        }
      } else {
        // Промежуточная транскрипция
        if (currentInterimIdRef.current) {
          // Обновляем существующую interim карточку
          setTranscriptions((prev) =>
            prev.map((item) =>
              item.id === currentInterimIdRef.current
                ? { ...transcriptionItem, id: currentInterimIdRef.current }
                : item,
            ),
          );
        } else {
          // Создаем новую interim карточку ВВЕРХ
          currentInterimIdRef.current = transcription.id;
          setTranscriptions((prev) => [transcriptionItem, ...prev]);
        }
      }
    },
    [],
  );

  // Обработчик изменения статуса
  const handleStatusChange = useCallback(
    (status: "processing" | "ready" | "stopped", message: string) => {
      console.log("📊 Статус транскрипции изменился:", status, message);
      // Здесь можно добавить дополнительную логику, если нужно
    },
    [],
  );

  // Обработчик ошибок WebSocket
  const handleWebSocketError = useCallback(
    (error: string) => {
      console.error("❌ Ошибка транскрипции WebSocket:", error);
      onError?.(new Error(error));
    },
    [onError],
  );

  // Инициализируем WebSocket для передачи аудио на бэкенд
  const { initializeWebSocket, sendAudioChunk, disconnect, isConnected } =
    useTranscriptionWebSocket({
      onError: handleWebSocketError,
      onTranscription: handleTranscription,
      onStatusChange: handleStatusChange,
      onActivityWarning,
      onLowMinutesWarning,
    });

  /**
   * Запускает подключение к бэкенду для передачи аудио
   */
  const startTranscription = useCallback(async (): Promise<void> => {
    if (isConnected()) {
      return; // Уже подключены
    }

    try {
      await initializeWebSocket();
      console.log("✅ Транскрипция переключена на бэкенд WebSocket");
    } catch (error) {
      const transcriptionError =
        error instanceof Error
          ? error
          : new Error("Failed to start transcription");
      handleWebSocketError(transcriptionError.message);
    }
  }, [initializeWebSocket, isConnected, handleWebSocketError]);

  /**
   * Останавливает передачу аудио
   */
  const stopTranscription = useCallback(() => {
    disconnect();
    currentInterimIdRef.current = null;
    console.log("🛑 Передача аудио на бэкенд остановлена");
  }, [disconnect]);

  /**
   * Отправляет аудио данные на бэкенд
   */
  const sendAudioData = useCallback(
    (audioData: Uint8Array) => {
      if (isConnected()) {
        sendAudioChunk(audioData);
      } else {
        console.warn("⚠️ WebSocket не подключен, аудио чанк пропущен");
      }
    },
    [sendAudioChunk, isConnected],
  );

  /**
   * Очищает список транскрипций
   */
  const clearTranscriptions = useCallback(() => {
    setTranscriptions([]);
    currentInterimIdRef.current = null;
  }, []);

  return {
    transcriptions: transcriptions.map((item) => ({
      id: item.id,
      text: item.text,
      timestamp: new Date(item.timestamp),
      isFinal: item.isFinal,
    })),
    isConnected: isConnected(),
    startTranscription,
    stopTranscription,
    sendAudioData,
    clearTranscriptions,
  };
}
