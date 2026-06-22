/**
 * Основной hook для управления интервью
 */

import { useState, useCallback, useEffect } from "react";
import type {
  GPTResponse,
  InterviewSessionState,
  LayoutState,
} from "../types/interview";
import { useAudioRecording } from "./useAudioRecording";
import { useTranscriptions } from "./useTranscriptions";
import { DEFAULT_PANEL_SIZES } from "../utils/constants";
import { secureFetch } from "@/lib/secureFetch";

interface UseInterviewReturn {
  // Состояние сессии
  sessionState: InterviewSessionState;

  // Управление записью
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  pauseRecording: () => void;
  resumeRecording: () => void;

  // Транскрипции
  transcriptions: ReturnType<typeof useTranscriptions>["transcriptions"];
  clearTranscriptions: () => void;

  // GPT ответы
  gptResponses: GPTResponse[];
  gptLoading: boolean;
  sendGPTPrompt: (prompt: string) => Promise<void>;

  // Управление интерфейсом
  layoutState: LayoutState;
  updateLayoutState: (updates: Partial<LayoutState>) => void;

  // Обработка ошибок
  error: Error | null;
  clearError: () => void;
}

export function useInterview(): UseInterviewReturn {
  // Состояние сессии
  const [sessionState, setSessionState] = useState<InterviewSessionState>({
    sessionId: null,
    startTime: null,
    isActive: false,
    recordingState: {
      isRecording: false,
      isLoading: false,
      isPaused: false,
      duration: 0,
      audioLevel: 0,
    },
  });

  // Состояние GPT
  const [gptResponses, setGptResponses] = useState<GPTResponse[]>([]);
  const [gptLoading, setGptLoading] = useState(false);

  // Состояние интерфейса
  const [layoutState, setLayoutState] = useState<LayoutState>({
    showVideoPanel: true,
    layoutType: "sidebar",
    panelSizes: DEFAULT_PANEL_SIZES,
  });

  // Ошибки
  const [error, setError] = useState<Error | null>(null);

  // Обработчики ошибок
  const handleError = useCallback((error: Error) => {
    console.error("❌ Ошибка интервью:", error);
    setError(error);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Hooks для аудио и транскрипций
  const {
    recordingState,
    startRecording: startAudioRecording,
    stopRecording: stopAudioRecording,
    pauseRecording,
    resumeRecording,
    isSupported: isAudioSupported,
  } = useAudioRecording({
    onAudioData: (audioData) => {
      sendAudioData(audioData);
    },
    onError: handleError,
  });

  const {
    transcriptions,
    startTranscription,
    stopTranscription,
    sendAudioData,
    clearTranscriptions,
  } = useTranscriptions({
    onError: handleError,
  });

  // Обновляем состояние записи в sessionState
  useEffect(() => {
    setSessionState((prev) => ({
      ...prev,
      recordingState,
    }));
  }, [recordingState]);

  /**
   * Запускает запись и транскрипцию
   */
  const startRecording = useCallback(async (): Promise<void> => {
    if (!isAudioSupported) {
      handleError(new Error("Audio recording is not supported"));
      return;
    }

    try {
      // Запускаем транскрипцию
      await startTranscription();

      // Запускаем запись аудио
      await startAudioRecording();

      // Обновляем состояние сессии
      setSessionState((prev) => ({
        ...prev,
        isActive: true,
        startTime: Date.now(),
        sessionId: `session-${Date.now()}`,
      }));
    } catch (error) {
      const recordingError =
        error instanceof Error ? error : new Error("Failed to start recording");
      handleError(recordingError);
    }
  }, [isAudioSupported, startTranscription, startAudioRecording, handleError]);

  /**
   * Останавливает запись и транскрипцию
   */
  const stopRecording = useCallback(async (): Promise<void> => {
    try {
      // Останавливаем запись аудио
      await stopAudioRecording();

      // Останавливаем транскрипцию
      stopTranscription();

      // Обновляем состояние сессии
      setSessionState((prev) => ({
        ...prev,
        isActive: false,
        startTime: null,
      }));
    } catch (error) {
      const stopError =
        error instanceof Error ? error : new Error("Failed to stop recording");
      handleError(stopError);
    }
  }, [stopAudioRecording, stopTranscription, handleError]);

  /**
   * Отправляет промпт в GPT
   */
  const sendGPTPrompt = useCallback(
    async (prompt: string): Promise<void> => {
      if (!prompt.trim()) return;

      const responseId = `gpt-${Date.now()}`;
      const newResponse: GPTResponse = {
        id: responseId,
        prompt: prompt.trim(),
        text: "",
        timestamp: Date.now(),
        isLoading: true,
      };

      setGptResponses((prev) => [newResponse, ...prev]);
      setGptLoading(true);

      try {
        const response = await secureFetch("/api/backend/gpt", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: prompt.trim(),
            context: transcriptions
              .slice(0, 5)
              .map((t) => t.text)
              .join(" "),
          }),
        });

        if (!response.ok) {
          throw new Error(`GPT API error: ${response.status}`);
        }

        const data = await response.json();

        setGptResponses((prev) =>
          prev.map((resp) =>
            resp.id === responseId
              ? { ...resp, text: data.response, isLoading: false }
              : resp,
          ),
        );
      } catch (error) {
        const gptError =
          error instanceof Error
            ? error
            : new Error("Failed to get GPT response");
        handleError(gptError);

        // Удаляем неудачный ответ
        setGptResponses((prev) =>
          prev.filter((resp) => resp.id !== responseId),
        );
      } finally {
        setGptLoading(false);
      }
    },
    [transcriptions, handleError],
  );

  /**
   * Обновляет состояние интерфейса
   */
  const updateLayoutState = useCallback((updates: Partial<LayoutState>) => {
    setLayoutState((prev) => ({ ...prev, ...updates }));
  }, []);

  return {
    sessionState,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    transcriptions,
    clearTranscriptions,
    gptResponses,
    gptLoading,
    sendGPTPrompt,
    layoutState,
    updateLayoutState,
    error,
    clearError,
  };
}
