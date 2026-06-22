/**
 * Защищенная страница интервью - доступна только с валидной сессией из dashboard
 */
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  InterviewHeaderMUI,
  ResizableLayoutMUI,
  GPTResponsePanelMUI,
  VideoPanelMUI,
  TranscriptionPanelMUI,
} from "../../components/dashboard/interview/mui";
import SplitLayout from "../../components/dashboard/layout/SplitLayout";
import { AlertDialog, ConfirmDialog } from "@/components/modals";
import ActivityWarningModal from "../../components/interview/ActivityWarningModal";
import FloatingCoach from "../../components/interview/FloatingCoach";

// Импортируем наши новые сервисы для частичного использования
import { useTranscriptions } from "../../hooks/useTranscriptions";
import { useWebSocketChat } from "../../hooks/useWebSocketChat";
import { useInterviewSession } from "../../hooks/useInterviewSession";
import { useToken } from "../../hooks/useToken";
import { useScreenshot } from "../../hooks/useScreenshot";
import { useMicRecording } from "../../hooks/useMicRecording";
import { secureFetch } from "../../lib/secureFetch";
import { useCandidateTranscriptionWebSocket } from "../../hooks/useCandidateTranscriptionWebSocket";
import { useSessionRestore } from "../../hooks/useSessionRestore";
import { useActiveSessionsContext } from "../../components/ActiveSessionsProvider";
import { useMinutesTimer } from "../../hooks/useMinutesTimer";
import { useFloatingCoach } from "../../hooks/useFloatingCoach";
import { useTranscriptionCoach } from "../../hooks/useTranscriptionCoach";
import { closeInterviewSession } from "../../services/profileApi";
import {
  getImageFromClipboard,
  validateImageSize,
} from "../../utils/imageUtils";
import { trackEvent } from "@/lib/analytics";

export default function InterviewPage() {
  const router = useRouter();

  // Ref для setTimer функции
  const setTimerRef = useRef<
    ((remainingMinutes: number, message: string) => void) | null
  >(null);

  // Обработчик предупреждения об активности
  const handleActivityWarning = useCallback(
    (message: string, countdownSeconds: number, sessionId: string) => {
      console.log("🚨 Показываем activity warning modal:", {
        message,
        countdownSeconds,
        sessionId,
      });
      setActivityWarning({
        isOpen: true,
        message,
        countdownSeconds,
        sessionId,
      });
    },
    [],
  );

  // Обработчик продолжения сессии
  const handleContinueSession = useCallback(() => {
    setActivityWarning((prev) => ({ ...prev, isOpen: false }));
  }, []);

  // Обработчик предупреждения о низком балансе минут
  const handleLowMinutesWarning = useCallback(
    (remainingMinutes: number, message: string) => {
      console.log("⏰ Получено предупреждение о низком балансе минут:", {
        remainingMinutes,
        message,
      });
      if (setTimerRef.current) {
        setTimerRef.current(remainingMinutes, message);
      }
    },
    [],
  );

  // Проверяем сессию интервью
  const {
    session,
    isLoading: sessionLoading,
    isValidSession,
  } = useInterviewSession();

  // Получаем токен аутентификации
  const { token } = useToken();

  // Хук для управления активными сессиями
  const { removeActiveSession } = useActiveSessionsContext();


  // WebSocket для отправки аудио данных кандидата
  const candidateWS = useCandidateTranscriptionWebSocket({
    onError: (error) => {
      console.error("❌ Ошибка WebSocket кандидата:", error);
    },
  });

  // Новый hook для транскрипций
  const {
    transcriptions: hookTranscriptions,
    isConnected: isTranscriptionConnected,
    startTranscription,
    stopTranscription,
    sendAudioData,
  } = useTranscriptions({
    onError: (error) => {
      console.error("❌ Ошибка транскрипции:", error);
    },
    onActivityWarning: handleActivityWarning,
    onLowMinutesWarning: handleLowMinutesWarning,
  });

  // Хук для записи микрофона кандидата
  const {
    isRecording: isMicRecording,
    startRecording: startMicRecording,
    stopRecording: stopMicRecording,
  } = useMicRecording({
    onAudioData: (audioData) => {
      // Отправляем аудио с микрофона ТОЛЬКО в candidate WebSocket
      // transcription WebSocket предназначен для аудио с экрана!
      candidateWS.sendAudioChunk(audioData);
    },
    onError: (error) => {
      console.error("❌ Ошибка записи микрофона:", error);

      let errorMessage = "Не удалось запустить запись микрофона";
      if (error.name === "NotAllowedError") {
        errorMessage =
          "Доступ к микрофону запрещен. Разрешите доступ к микрофону в настройках браузера.";
      } else if (error.name === "NotFoundError") {
        errorMessage =
          "Микрофон не найден. Подключите микрофон и попробуйте снова.";
      } else {
        errorMessage = `Ошибка: ${error.message}`;
      }

      setInfoModal({
        isOpen: true,
        message: errorMessage,
        type: "error",
      });
    },
  });

  // Хук для восстановления истории возобновленной сессии
  const { restoredTranscriptions, restoredChatMessages } = useSessionRestore();

  // Состояния для записи экрана интервью (отдельно от записи микрофона кандидата)
  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recorderRef = useRef<any>(null); // RecordRTC instance для записи экрана
  const stoppedRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null); // Сохраняем медиапоток для скриншотов

  // Состояние для ответов GPT
  const [gptResponses, setGptResponses] = useState<
    Array<{
      id: string;
      question: string;
      response: string;
      timestamp: Date;
      hasImage?: boolean;
      isStreaming?: boolean;
      isCompleted?: boolean;
      responseType?: "quick" | "detailed" | "final";
      thinkingBudget?: number;
      hasDetailedPending?: boolean;
      detailedResponse?: string;
      showingDetailed?: boolean;
      detailedStreamingText?: string;
      detailedTempMessageId?: string;
    }>
  >([]);

  const [gptLoading, setGptLoading] = useState(false);

  // Буфер для detailed-ответов, которые не присутствуют в списке сообщений до завершения стриминга
  const detailedStreamingBufferRef = useRef<Record<string, string>>({});

  // Состояние для статуса AI чата
  const [gptStatus, setGptStatus] = useState<{
    status: string;
    message: string;
  } | null>(null);

  // Состояние для скриншота в AI чате
  const [pendingScreenshot, setPendingScreenshot] = useState<string | null>(
    null,
  );

  // Состояние для модального окна завершения сессии
  const [showEndSessionModal, setShowEndSessionModal] = useState(false);
  const [endingSession, setEndingSession] = useState(false);

  // Состояние для информационного модального окна
  const [infoModal, setInfoModal] = useState<{
    isOpen: boolean;
    message: string;
    type: "info" | "success" | "warning" | "error";
  }>({
    isOpen: false,
    message: "",
    type: "info",
  });

  // Состояние для модального окна предупреждения об активности
  const [activityWarning, setActivityWarning] = useState<{
    isOpen: boolean;
    message: string;
    countdownSeconds: number;
    sessionId: string;
  }>({
    isOpen: false,
    message: "",
    countdownSeconds: 0,
    sessionId: "",
  });

  // FloatingCoach для подсказок
  const { showTip, wasTipShown, isVisible, currentTip, hideTip, minimizeTip } =
    useFloatingCoach();

  // Хук для отслеживания транскрипций и показа подсказок
  useTranscriptionCoach({
    transcriptions: hookTranscriptions,
    onTriggerCoachTip: showTip,
    wasTipShown,
  });

  // Инициализация RecordRTC при загрузке компонента
  useEffect(() => {
    const initializeRecordRTC = async () => {
      try {
        console.log("🔧 Инициализация RecordRTC...");

        // RecordRTC готов к использованию сразу после импорта
        // Проверяем доступность getUserMedia и getDisplayMedia
        if (
          typeof navigator !== "undefined" &&
          navigator.mediaDevices &&
          typeof navigator.mediaDevices.getDisplayMedia === "function"
        ) {
          console.log("✅ RecordRTC готов к использованию!");
        } else {
          console.warn("⚠️ getDisplayMedia не поддерживается в этом браузере");
        }
      } catch (error) {
        console.error("❌ Ошибка инициализации RecordRTC:", error);
      }
    };

    initializeRecordRTC();
  }, []);

  // Трекаем просмотр страницы интервью при загрузке
  useEffect(() => {
    const trackSessionView = async () => {
      // Трекаем просмотр страницы интервью
      if (session?.session_id) {
        const { trackEvent } = await import("@/lib/analytics");
        trackEvent("live_intrw_session_viewed", {
          page_path: "/interview",
          page_title: "Интервью",
          session_id: session.session_id.toString(),
        });
      }
    };

    trackSessionView();
  }, [session?.session_id]);

  // WebSocket подключение для AI чата
  const {
    initializeWebSocket,
    sendMessage: sendWebSocketMessage,
    sendImage: sendWebSocketImage,
    disconnect: disconnectWebSocket,
    isConnected: isWebSocketConnected,
    isConnecting: isWebSocketConnecting,
  } = useWebSocketChat({
    onResponse: (response) => {
      // Обновляем последний ответ GPT
      setGptResponses((prev) =>
        prev.map((resp) =>
          resp.response === "" // Находим последний пустой ответ
            ? {
                ...resp,
                response: response.response,
                id: response.message_id.toString(),
              }
            : resp,
        ),
      );
      setGptLoading(false);
    },
    onImageResponse: (response) => {
      // Обрабатываем ответ на изображение
      setGptResponses((prev) =>
        prev.map((resp) =>
          resp.response === "" && resp.hasImage // Находим последний пустой ответ с изображением
            ? {
                ...resp,
                response: response.response,
                id: response.message_id.toString(),
              }
            : resp,
        ),
      );
      setGptLoading(false);
    },
    onStreamingChunk: (chunk, tempMessageId) => {
      console.log("📝 Получен chunk streaming ответа:", {
        chunk_length: chunk.length,
        temp_message_id: tempMessageId,
        chunk_preview: chunk.slice(0, 50) + (chunk.length > 50 ? "..." : ""),
      });

      // Убираем статус при получении первого chunk
      setGptStatus(null);

      setGptResponses((prev) => {
        let didUpdateExisting = false;

        const updatedResponses = prev.map((resp) => {
          // Пытаемся найти активный ответ (обычно это quick)
          if (
            (resp.id === tempMessageId || resp.response === "") &&
            !resp.isCompleted
          ) {
            didUpdateExisting = true;
            const newText = resp.response + chunk;

            // Сохраняем последнюю версию текста в буфере, чтобы не потерять содержимое
            detailedStreamingBufferRef.current[tempMessageId] = newText;

            return {
              ...resp,
              response: newText,
              id: tempMessageId,
              isStreaming: true,
            };
          }
          return resp;
        });

        if (!didUpdateExisting) {
          const previousBuffer =
            detailedStreamingBufferRef.current[tempMessageId] || "";
          const updatedBuffer = previousBuffer + chunk;
          detailedStreamingBufferRef.current[tempMessageId] = updatedBuffer;

          const targetIndex = prev.findIndex(
            (resp) =>
              resp.hasDetailedPending &&
              (!resp.detailedTempMessageId ||
                resp.detailedTempMessageId === tempMessageId),
          );

          if (targetIndex !== -1) {
            const targetResponse = prev[targetIndex];
            console.log(
              "✨ Обновляем streaming детального ответа у quick сообщения:",
              {
                quickMessageId: targetResponse.id,
                tempMessageId,
                streamingLength: updatedBuffer.length,
              },
            );

            return prev.map((resp, index) => {
              if (index === targetIndex) {
                return {
                  ...resp,
                  detailedStreamingText: updatedBuffer,
                  detailedTempMessageId: tempMessageId,
                  hasDetailedPending: true,
                };
              }
              return resp;
            });
          }

          console.warn(
            "⚠️ Не найден quick response для detailed chunk, сохраняем только в буфере",
            {
              tempMessageId,
              bufferLength: updatedBuffer.length,
            },
          );
          return prev;
        }

        return updatedResponses;
      });
    },
    onStreamingComplete: (
      finalMessageId,
      tempMessageId,
      responseType,
      thinkingBudget,
      hasDetailedPending,
      replacesMessageId,
    ) => {
      console.log("✅ Завершена печать сообщения:", finalMessageId, {
        responseType,
        thinkingBudget,
        hasDetailedPending,
        replacesMessageId,
        tempMessageId,
      });

      setGptResponses((prev) => {
        // Если это detailed response, который заменяет quick response
        if (replacesMessageId && responseType === "detailed") {
          // СНАЧАЛА получаем текст detailed response ДО фильтрации
          const bufferedText =
            detailedStreamingBufferRef.current[tempMessageId] || "";

          console.log("📋 Поиск временного сообщения:", {
            tempMessageId,
            allResponseIds: prev.map((r) => ({
              id: r.id,
              responseLength: r.response?.length || 0,
            })),
            bufferedLength: bufferedText.length,
          });

          const tempResponse = prev.find((r) => r.id === tempMessageId);
          const quickResponse = prev.find(
            (r) => r.detailedTempMessageId === tempMessageId,
          );
          const streamingTextFromQuick =
            quickResponse?.detailedStreamingText || "";
          const detailedResponseText =
            tempResponse?.response || bufferedText || streamingTextFromQuick;

          console.log("🔄 Обновляем quick response с detailed версией:", {
            replacesMessageId,
            tempMessageId,
            foundTempResponse: !!tempResponse,
            hasDetailedText: !!detailedResponseText,
            detailedTextLength: detailedResponseText.length,
          });

          // После использования чистим буфер, чтобы не накапливать мусор
          delete detailedStreamingBufferRef.current[tempMessageId];

          // Теперь фильтруем и обновляем
          return prev
            .filter((resp) => resp.id !== tempMessageId) // Удаляем временный detailed response
            .map((resp) => {
              if (resp.id === replacesMessageId.toString()) {
                // Обновляем существующий quick response с detailed данными
                console.log(
                  "✅ Обновили quick response:",
                  resp.id,
                  "с detailedResponse",
                );
                return {
                  ...resp,
                  detailedResponse: detailedResponseText, // Новый detailed response
                  responseType: "quick", // Остается quick, но теперь есть detailed версия
                  hasDetailedPending: false, // Больше не ждем detailed
                  detailedStreamingText: undefined,
                  detailedTempMessageId: undefined,
                  showingDetailed: resp.showingDetailed ?? false, // Сохраняем выбор пользователя
                };
              }
              return resp;
            });
        }

        // Обычное обновление для quick или final responses
        const updated = prev.map((resp) =>
          resp.id === tempMessageId
            ? {
                ...resp,
                id: finalMessageId.toString(),
                isStreaming: false,
                isCompleted: true,
                responseType: responseType || "final",
                thinkingBudget: thinkingBudget || 0,
                hasDetailedPending: hasDetailedPending || false,
              }
            : resp,
        );

        delete detailedStreamingBufferRef.current[tempMessageId];

        return updated;
      });

      setGptLoading(false);
    },
    onImageStreamingChunk: (chunk, tempMessageId) => {
      console.log("📸 Получен chunk streaming ответа на изображение:", {
        chunk_length: chunk.length,
        temp_message_id: tempMessageId,
        chunk_preview: chunk.slice(0, 50) + (chunk.length > 50 ? "..." : ""),
      });

      // Убираем статус при получении первого chunk
      setGptStatus(null);

      setGptResponses((prev) =>
        prev.map((resp) => {
          // Находим ответ с изображением по temp_message_id или последний пустой ответ с hasImage
          if (
            (resp.id === tempMessageId ||
              (resp.response === "" && resp.hasImage)) &&
            !resp.isCompleted
          ) {
            const newText = resp.response + chunk;
            return {
              ...resp,
              response: newText,
              id: tempMessageId,
              isStreaming: true,
            };
          }
          return resp;
        }),
      );
    },
    onImageStreamingComplete: (finalMessageId, tempMessageId) => {
      console.log("✅ Завершена печать ответа на изображение:", finalMessageId);

      setGptResponses((prev) =>
        prev.map((resp) =>
          resp.id === tempMessageId
            ? {
                ...resp,
                id: finalMessageId.toString(),
                isStreaming: false,
                isCompleted: true,
              }
            : resp,
        ),
      );
      setGptLoading(false);
    },
    onError: (error) => {
      console.error("❌ WebSocket Chat ошибка:", error);
      setGptLoading(false);
    },
    onStatus: (status, message) => {
      console.log(`📊 Статус чата: ${status} - ${message}`);
      setGptStatus({ status, message });
    },
    onActivityWarning: handleActivityWarning,
    onLowMinutesWarning: handleLowMinutesWarning,
  });

  // Хук для таймера оставшихся минут
  const {
    formattedTime,
    isExpired: isTimerExpired,
    hasTimer,
    clearTimer,
    setTimer,
  } = useMinutesTimer(
    isTranscriptionConnected, // isTranscriptionConnected
    isWebSocketConnected(), // isChatConnected
  );

  // Сохраняем setTimer в ref для использования в колбэках
  useEffect(() => {
    setTimerRef.current = setTimer;
  }, [setTimer]);

  // Хук для скриншотов (возвращает base64 данные)
  const { takeScreenshot: takeScreenshotBase, isCapturing: screenshotLoading } =
    useScreenshot();

  // Обертка для скриншотов с сохранением в состояние
  const handleTakeScreenshot = async (area?: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => {
    if (!mediaStreamRef.current) {
      console.warn("⚠️ Медиапоток недоступен. Сначала начните запись.");
      return;
    }

    // Проверяем, есть ли уже скриншот
    if (pendingScreenshot) {
      showNotification(
        "Пока можно отправить только один скриншот. В поле отправки сохранён последний сделанный",
        "warning",
      );
    }

    const base64Data = await takeScreenshotBase(mediaStreamRef.current, area);
    if (base64Data) {
      setPendingScreenshot(base64Data);
      console.log("✅ Скриншот готов для отправки в AI чат");

      // Трекаем успешный скриншот
      const { trackEvent } = await import("@/lib/analytics");
      const eventName = area
        ? "live_intrw_screenshot_area_completed"
        : "live_intrw_screenshot_full_completed";
      trackEvent(eventName, {
        session_id: session?.session_id?.toString() || "",
        result: "success",
      });
    } else {
      // Трекаем ошибку скриншота
      const { trackEvent } = await import("@/lib/analytics");
      const eventName = area
        ? "live_intrw_screenshot_area_failed"
        : "live_intrw_screenshot_full_failed";
      trackEvent(eventName, {
        session_id: session?.session_id?.toString() || "",
        result: "error",
        error: "Failed to capture screenshot",
        error_type: "screenshot_capture_failed",
      });
    }
  };

  // Используем useRef для стабильных ссылок на функции
  const initializeWebSocketRef = useRef(initializeWebSocket);
  const disconnectWebSocketRef = useRef(disconnectWebSocket);

  // Обновляем ссылки при изменении функций
  useEffect(() => {
    initializeWebSocketRef.current = initializeWebSocket;
    disconnectWebSocketRef.current = disconnectWebSocket;
  }, [initializeWebSocket, disconnectWebSocket]);

  // НЕ инициализируем WebSocket автоматически - теперь это делается после начала записи

  // Функция для инициализации Gemini AI-ментора
  const initializeGemini = async (
    sessionId: string | number,
  ): Promise<boolean> => {
    try {
      console.log("🤖 Инициализация Gemini AI-ментора для сессии:", sessionId);

      const response = await secureFetch("/api/backend/session/init-gemini", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session_id: sessionId,
        }),
        csrfScope: "session.init-gemini",
      });

      const data = await response.json();

      console.log("📨 Ответ сервера на инициализацию Gemini:", {
        status: response.status,
        statusText: response.statusText,
        data,
      });

      console.log("🔍 [GEMINI-DEBUG] Детальная проверка полей:", {
        success: data.success,
        gemini_session_ready: data.gemini_session_ready,
        message: data.message,
        detail: data.detail,
        cache_id: data.cache_id,
        fullData: JSON.stringify(data, null, 2),
      });

      // Проверяем только success, так как бэкенд может не возвращать gemini_session_ready
      if (response.ok && data.success) {
        console.log(
          "✅ Gemini AI-ментор успешно инициализирован:",
          data.message || "AI-ментор успешно инициализирован и готов к работе",
        );
        if (data.cache_id) {
          console.log("📝 Cache ID:", data.cache_id);
        }
        return true;
      } else {
        const errorMsg = data.message || data.detail || "Неизвестная ошибка";
        console.error("❌ Ошибка инициализации Gemini:", errorMsg);
        console.error(
          "❌ Полный ответ сервера:",
          JSON.stringify(data, null, 2),
        );
        setInfoModal({
          isOpen: true,
          message: `Ошибка инициализации AI-ментора: ${errorMsg}`,
          type: "error",
        });
        return false;
      }
    } catch (error) {
      console.error("❌ КРИТИЧЕСКАЯ ошибка при инициализации Gemini:", error);
      console.error(
        "❌ Тип ошибки:",
        error instanceof Error ? error.constructor.name : typeof error,
      );
      console.error(
        "❌ Сообщение ошибки:",
        error instanceof Error ? error.message : String(error),
      );
      console.error(
        "❌ Stack trace:",
        error instanceof Error ? error.stack : "N/A",
      );

      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setInfoModal({
        isOpen: true,
        message: `Ошибка инициализации AI-ментора: ${errorMessage}`,
        type: "error",
      });
      return false;
    }
  };

  // Состояние для управления видимостью видео панели и layout
  const [showVideoPanel, setShowVideoPanel] = useState(true);
  const [layoutType, setLayoutType] = useState<"sidebar" | "split">("sidebar");

  // ОБНОВЛЯЕМ ЛОГИКУ ЗАПИСИ - добавляем инициализацию Gemini
  const startRecording = async () => {
    try {
      // Трекаем клик по кнопке "Начать запись"
      trackEvent("live_intrw_recording_start_clicked", {
        session_id: session?.session_id?.toString() || "",
      });

      setLoading(true);

      // Трекаем начало записи
      trackEvent("live_intrw_recording_started", {
        session_id: session?.session_id?.toString() || "",
        result: "success",
      });

      const stream = await navigator.mediaDevices
        .getDisplayMedia({
          video: {
            // Явно исключаем камеру, запрашиваем только захват экрана
            width: { max: 1920 },
            height: { max: 1080 },
            frameRate: { max: 30 },
          } as MediaTrackConstraints,
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            sampleRate: 44100,
          },
        })
        .catch(async (error) => {
          // Если не удалось получить аудио, пробуем только видео
          console.warn(
            "⚠️ Не удалось получить аудио с экрана, пробуем только видео:",
            error,
          );
          return navigator.mediaDevices.getDisplayMedia({
            video: {
              // Явно исключаем камеру, запрашиваем только захват экрана
              width: { max: 1920 },
              height: { max: 1080 },
              frameRate: { max: 30 },
            } as MediaTrackConstraints,
            audio: false,
          });
        });

      // Трекинг: успешное добавление видео (захват экрана)
      trackEvent("live_intrw_video_added", {
        session_id: session?.session_id?.toString() || "",
      });

      // Сохраняем медиапоток для скриншотов
      mediaStreamRef.current = stream;

      setLoading(false);
      setIsRecording(true);
      stoppedRef.current = false;

      // ПРАВИЛЬНАЯ ПОСЛЕДОВАТЕЛЬНОСТЬ: Gemini → WS Token → WebSocket подключения
      if (session?.session_id && token) {
        console.log("🚀 Запускаем последовательную инициализацию...");

        // 1. СНАЧАЛА инициализируем Gemini AI-ментора
        console.log("🤖 Инициализируем Gemini AI-ментора...");
        const geminiInitialized = await initializeGemini(session.session_id);

        if (geminiInitialized) {
          console.log(
            "✅ Gemini инициализирован, получаем WS токены и подключаем WebSocket...",
          );

          // 2. ПОСЛЕ успешного Gemini запускаем WebSocket подключения в правильном порядке
          try {
            // Candidate WebSocket (первый)
            console.log(
              "🔌 Подключаем кандидатский WebSocket для транскрипции...",
            );
            await candidateWS.initializeWebSocket();

            // Transcription WebSocket (второй)
            console.log("🔌 Подключаем транскрипционный WebSocket...");
            await startTranscription();

            // Chat WebSocket (третий)
            console.log("🔌 Подключаем WebSocket чата...");
            await initializeWebSocketRef.current();

            console.log("✅ Все WebSocket подключения завершены");
          } catch (error) {
            console.error("❌ Ошибка при подключении WebSocket:", error);
            setInfoModal({
              isOpen: true,
              message:
                "Ошибка подключения WebSocket. Некоторые функции могут быть недоступны.",
              type: "warning",
            });
          }
        } else {
          console.error(
            "❌ Не удалось инициализировать Gemini, пропускаем WebSocket подключения",
          );
          setInfoModal({
            isOpen: true,
            message:
              "AI-ментор недоступен. Запись продолжится без AI-поддержки.",
            type: "warning",
          });
        }
      } else {
        console.warn("⚠️ Нет session_id или токена для инициализации");
        setInfoModal({
          isOpen: true,
          message:
            "AI-ментор недоступен: отсутствует авторизация. Запись продолжится без AI-поддержки.",
          type: "warning",
        });
      }

      // 3. Автоматически запускаем запись микрофона ПОСЛЕ подключения candidate WebSocket
      // Даем время на подключение WebSocket перед запуском микрофона
      setTimeout(() => {
        handleStartMicRecordingAutomatic();
      }, 1000); // Ждем 1 секунду для гарантированного подключения WS

      const audioOnlyStream = new MediaStream(stream.getAudioTracks());

      // Проверяем наличие аудиотреков
      if (audioOnlyStream.getAudioTracks().length === 0) {
        console.warn(
          "⚠️ Нет аудиотреков для записи экрана. Продолжаем без захвата аудио экрана.",
        );

        // Продолжаем без аудио экрана - только микрофон будет записываться
        return;
      }

      console.log("✅ Найдены аудиотреки экрана, настраиваем захват аудио...");

      // Создаем AudioContext
      const audioContext = new AudioContext({
        sampleRate: 16000, // Для Deepgram
      });
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(audioOnlyStream);

      // Создаем процессор для отправки в Deepgram
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      let pcmBuffer = new Int16Array(processor.bufferSize);
      let pcmView = new Uint8Array(pcmBuffer.buffer);

      // Мониторинг производительности и памяти
      let audioChunkCount = 0;
      let lastMemoryLogTime = 0;
      const MEMORY_LOG_INTERVAL = 10000; // Логируем каждые 10 секунд

      processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0);
        const frameLength = inputData.length;
        audioChunkCount++;

        // Периодический мониторинг памяти и состояния AudioContext
        const now = Date.now();
        if (now - lastMemoryLogTime >= MEMORY_LOG_INTERVAL) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const memoryInfo = (performance as any).memory;
          console.log("📊 [SCREEN-AUDIO] Performance stats:", {
            audioChunksProcessed: audioChunkCount,
            audioContextState: audioContext.state,
            audioContextCurrentTime: audioContext.currentTime.toFixed(2) + "s",
            baseLatency: audioContext.baseLatency
              ? (audioContext.baseLatency * 1000).toFixed(2) + "ms"
              : "N/A",
            memoryUsed: memoryInfo
              ? `${(memoryInfo.usedJSHeapSize / 1024 / 1024).toFixed(2)} MB`
              : "N/A",
            memoryLimit: memoryInfo
              ? `${(memoryInfo.jsHeapSizeLimit / 1024 / 1024).toFixed(2)} MB`
              : "N/A",
            memoryPercentage: memoryInfo
              ? `${((memoryInfo.usedJSHeapSize / memoryInfo.jsHeapSizeLimit) * 100).toFixed(1)}%`
              : "N/A",
          });
          lastMemoryLogTime = now;
        }

        if (pcmBuffer.length !== frameLength) {
          pcmBuffer = new Int16Array(frameLength);
          pcmView = new Uint8Array(pcmBuffer.buffer);
        }

        for (let i = 0; i < frameLength; i++) {
          const sample = Math.max(-1, Math.min(1, inputData[i]));
          pcmBuffer[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        }

        // Отправляем аудио с экрана в transcription WebSocket
        sendAudioData(pcmView);
      };

      // ВАЖНО: ScriptProcessorNode ОБЯЗАН быть подключен к destination
      // иначе onaudioprocess события не будут генерироваться!
      // Используем GainNode с нулевой громкостью чтобы избежать echo
      const silentGain = audioContext.createGain();
      silentGain.gain.value = 0; // Полностью глушим выход

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioContext.destination);

      // Сохраняем старую логику RecordRTC для записи чанков
      const recordChunk = async () => {
        if (stoppedRef.current) return;

        const RecordRTC = (await import("recordrtc")).default;

        const recordRTC = new RecordRTC(audioOnlyStream, {
          type: "audio",
          mimeType: "audio/wav",
          recorderType: RecordRTC.StereoAudioRecorder,
          numberOfAudioChannels: 2,
          sampleRate: 44100,
          desiredSampRate: 44100,
          bitrate: 128000,
          disableLogs: true,
        });

        recorderRef.current = recordRTC;
        recordRTC.startRecording();

        setTimeout(() => {
          if (!stoppedRef.current) {
            recordRTC.stopRecording(async () => {
              const blob = recordRTC.getBlob();

              // Проверяем что blob существует и имеет свойство size
              if (!blob || typeof blob.size === "undefined") {
                console.warn(
                  "⚠️ Получен пустой или некорректный blob, пропускаем",
                );

                // ВАЖНО: Уничтожаем RecordRTC instance для освобождения памяти
                recordRTC.destroy();

                if (!stoppedRef.current) {
                  await recordChunk();
                } else {
                  setIsRecording(false);
                }
                return;
              }

              if (blob.size <= 50) {
                // ВАЖНО: Уничтожаем RecordRTC instance для освобождения памяти
                recordRTC.destroy();

                if (!stoppedRef.current) {
                  await recordChunk();
                } else {
                  setIsRecording(false);
                }
                return;
              }

              // Здесь можно добавить отправку чанка на бэкенд если нужно

              // ВАЖНО: Уничтожаем RecordRTC instance для освобождения памяти перед созданием нового
              recordRTC.destroy();

              if (!stoppedRef.current) {
                await recordChunk();
              } else {
                setIsRecording(false);
              }
            });
          }
        }, 500);
      };

      await recordChunk();
    } catch (error) {
      console.error("❌ Ошибка при запуске записи:", error);

      // Трекаем ошибку добавления видео (отказ пользователя или ошибка захвата)
      trackEvent("live_intrw_video_add_failed", {
        session_id: session?.session_id?.toString() || "",
        error: error instanceof Error ? error.message : "Unknown error",
      });

      // Трекаем ошибку записи
      const { trackEvent: trackEventImported } =
        await import("@/lib/analytics");
      trackEventImported("live_intrw_recording_failed", {
        session_id: session?.session_id?.toString() || "",
        result: "error",
        error: error instanceof Error ? error.message : "Unknown error",
        error_type: "recording_start_failed",
      });

      setLoading(false);
      setIsRecording(false);
      stopTranscription();
    }
  };

  // Функция для остановки записи
  const stopRecording = () => {
    // Трекаем клик по кнопке "Остановить запись"
    trackEvent("live_intrw_recording_stop_clicked", {
      session_id: session?.session_id?.toString() || "",
    });

    stoppedRef.current = true;
    setIsRecording(false);
    setLoading(false);

    // Трекаем остановку записи
    trackEvent("live_intrw_recording_stopped", {
      session_id: session?.session_id?.toString() || "",
      result: "success",
    });

    // Останавливаем Deepgram
    stopTranscription();

    // Останавливаем запись микрофона, если она активна
    if (isMicRecording) {
      handleStopMicRecording();
    }

    // Очищаем ресурсы
    if (recorderRef.current) {
      try {
        // Проверяем, что recorder существует и имеет метод destroy
        if (typeof recorderRef.current.destroy === "function") {
          recorderRef.current.destroy();
        }
        recorderRef.current = null;
      } catch (error) {
        console.error("Ошибка при уничтожении recorder:", error);
        recorderRef.current = null;
      }
    }

    if (audioContextRef.current) {
      try {
        // Проверяем состояние AudioContext перед закрытием
        if (audioContextRef.current.state !== "closed") {
          audioContextRef.current.close();
        }
        audioContextRef.current = null;
      } catch (error) {
        console.error("Ошибка при закрытии AudioContext:", error);
        audioContextRef.current = null;
      }
    }

    // Очищаем медиапоток
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      } catch (error) {
        console.error("Ошибка при закрытии MediaStream:", error);
      }
    }
  };

  // Функции для завершения сессии
  const handleEndSessionClick = () => {
    setShowEndSessionModal(true);
  };

  const handleEndSessionConfirm = async () => {
    if (!session?.session_id) {
      console.error("Нет ID сессии для завершения");
      return;
    }

    try {
      setEndingSession(true);

      // Останавливаем запись если она идет
      if (isRecording) {
        stopRecording();
      }

      // Останавливаем запись микрофона если она идет
      if (isMicRecording) {
        stopMicRecording();
      }

      // Отключаемся от WebSocket
      disconnectWebSocket();

      // Очищаем таймер минут
      clearTimer();

      // Удаляем сессию из активных
      removeActiveSession(session.session_id);

      // Очищаем localStorage сразу (graceful degradation)
      localStorage.removeItem("interviewSession");
      console.log("✅ Локальные данные сессии очищены");

      try {
        // Пытаемся закрыть сессию на сервере (с timeout)
        await closeInterviewSession(session.session_id.toString());
        console.log("✅ Сессия успешно закрыта на сервере");

        // Трекаем завершение сессии
        const { trackEvent } = await import("@/lib/analytics");
        trackEvent("live_intrw_end_session_clicked", {
          session_id: session.session_id.toString(),
        });
      } catch (apiError) {
        // Если сервер не ответил (504, timeout) - это не критично
        console.warn(
          "⚠️ Не удалось закрыть сессию на сервере, но локально она уже закрыта:",
          apiError,
        );
        const errorMsg =
          apiError instanceof Error ? apiError.message : String(apiError);

        // Проверяем, это 504 или timeout
        if (
          errorMsg.includes("504") ||
          errorMsg.includes("недоступен") ||
          errorMsg.includes("timeout")
        ) {
          setInfoModal({
            isOpen: true,
            message:
              "Интервью завершено. Сервер временно недоступен, но ваши данные сохранены локально и будут синхронизированы позже.",
            type: "info",
          });
        } else {
          // Другие ошибки показываем как есть
          setInfoModal({
            isOpen: true,
            message: `Интервью завершено локально. Ошибка синхронизации с сервером: ${errorMsg}`,
            type: "warning",
          });
        }
      }

      // В любом случае возвращаемся в дашборд (даже если API не ответил)
      console.log("🔄 Перенаправление на дашборд...");
      router.push("/dashboard");
    } catch (error) {
      // Критические ошибки (не связанные с API)
      console.error("❌ Критическая ошибка при завершении сессии:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Неизвестная ошибка";

      // Очищаем localStorage даже при критической ошибке
      localStorage.removeItem("interviewSession");

      setInfoModal({
        isOpen: true,
        message: `Критическая ошибка: ${errorMessage}. Сессия закрыта локально.`,
        type: "error",
      });

      // Все равно перенаправляем на дашборд
      setTimeout(() => router.push("/dashboard"), 2000);
    } finally {
      setEndingSession(false);
      setShowEndSessionModal(false);
    }
  };

  const handleEndSessionCancel = () => {
    setShowEndSessionModal(false);
  };

  // Функция для отправки текста в GPT через WebSocket
  const sendToGPT = async (text: string) => {
    const messageText = text.trim();

    // Сбрасываем статус чата при отправке нового сообщения
    setGptStatus(null);

    // Если есть скриншот, отправляем изображение
    if (pendingScreenshot) {
      if (!isWebSocketConnected()) {
        console.error("❌ WebSocket не подключен");
        return;
      }

      setGptLoading(true);
      const newResponse = {
        id: Date.now().toString(),
        question:
          messageText || "Получил эту задачу на интервью, помоги мне её решить",
        response: "",
        timestamp: new Date(),
        hasImage: true,
      };

      setGptResponses((prev) => [newResponse, ...prev]);

      // Отправляем изображение через WebSocket
      const success = sendWebSocketImage(pendingScreenshot, messageText);
      if (success) {
        setPendingScreenshot(null); // Очищаем скриншот после отправки
      } else {
        // Если отправка не удалась, убираем загрузку и удаляем пустой ответ
        setGptLoading(false);
        setGptResponses((prev) =>
          prev.filter((resp) => resp.id !== newResponse.id),
        );
      }
      return;
    }

    // Обычная отправка текста
    if (!messageText) {
      console.warn("⚠️ Пустой текст для отправки в GPT");
      return;
    }

    if (!isWebSocketConnected()) {
      console.error("❌ WebSocket не подключен");
      return;
    }

    setGptLoading(true);
    const newResponse = {
      id: Date.now().toString(),
      question: messageText,
      response: "",
      timestamp: new Date(),
    };

    setGptResponses((prev) => [newResponse, ...prev]);

    // Отправляем сообщение через WebSocket
    const success = sendWebSocketMessage(messageText);
    if (!success) {
      // Если отправка не удалась, убираем загрузку и удаляем пустой ответ
      setGptLoading(false);
      setGptResponses((prev) =>
        prev.filter((resp) => resp.id !== newResponse.id),
      );
    }
  };

  // Функция для показа уведомлений
  const showNotification = (
    message: string,
    type: "success" | "warning" | "error" = "success",
  ) => {
    const toast = document.createElement("div");
    toast.textContent = message;

    const bgColor =
      type === "success"
        ? "#10b981"
        : type === "warning"
          ? "#f59e0b"
          : "#ef4444";

    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${bgColor};
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      z-index: 10000;
      font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      transform: translateX(100%);
      transition: transform 0.3s ease;
      max-width: 300px;
    `;

    document.body.appendChild(toast);

    // Анимация появления
    setTimeout(() => {
      toast.style.transform = "translateX(0)";
    }, 100);

    // Автоматическое удаление
    setTimeout(() => {
      toast.style.transform = "translateX(100%)";
      setTimeout(() => {
        if (toast.parentNode) {
          document.body.removeChild(toast);
        }
      }, 300);
    }, 4000);
  };

  // Функция для обработки изображения из буфера обмена
  const handleClipboardPaste = useCallback(async () => {
    try {
      const base64Data = await getImageFromClipboard();
      if (base64Data) {
        // Проверяем размер изображения
        if (!validateImageSize(base64Data, 10)) {
          showNotification(
            "Размер изображения не должен превышать 10MB",
            "error",
          );
          return;
        }

        // Если уже есть скриншот, показываем предупреждение
        if (pendingScreenshot) {
          showNotification(
            "Пока можно отправить только один скриншот. В поле отправки сохранён последний добавленный.",
            "warning",
          );
        }

        setPendingScreenshot(base64Data);
        showNotification("Изображение добавлено из буфера обмена", "success");
      }
    } catch (error) {
      console.error("Ошибка при вставке изображения из буфера обмена:", error);
      showNotification(
        "Ошибка при вставке изображения из буфера обмена",
        "error",
      );
    }
  }, [pendingScreenshot]);

  // Функция для добавления изображения (из файла или другого источника)
  const handleAddImage = useCallback(
    async (base64Data: string) => {
      try {
        console.log(
          `📊 Проверяем размер base64 данных: ${base64Data.length} символов`,
        );

        // Проверяем размер изображения
        if (!validateImageSize(base64Data, 10)) {
          const sizeInMB = (base64Data.length * 3) / 4 / (1024 * 1024);
          console.error(
            `❌ Изображение слишком большое: ${sizeInMB.toFixed(2)} МБ`,
          );
          showNotification(
            `Размер изображения (${sizeInMB.toFixed(2)} МБ) превышает лимит 10MB`,
            "error",
          );
          return;
        }

        // Если уже есть скриншот, показываем предупреждение
        if (pendingScreenshot) {
          showNotification(
            "Пока можно отправить только один скриншот. В поле отправки сохранён последний добавленный.",
            "warning",
          );
        }

        setPendingScreenshot(base64Data);
        showNotification("Изображение успешно добавлено", "success");
        console.log("✅ Изображение добавлено в состояние");
      } catch (error) {
        console.error("Ошибка при добавлении изображения:", error);
        showNotification("Ошибка при добавлении изображения", "error");
      }
    },
    [pendingScreenshot],
  );

  // Функция переключения между версиями ответа (быстрый/детальный)
  const toggleResponseVersion = useCallback((responseId: string) => {
    setGptResponses((prev) =>
      prev.map((resp) => {
        if (resp.id !== responseId) {
          return resp;
        }

        if (!resp.detailedResponse && !resp.detailedStreamingText) {
          return resp;
        }

        return { ...resp, showingDetailed: !resp.showingDetailed };
      }),
    );
  }, []);

  // Обработчик событий клавиатуры для всей страницы
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+V или Cmd+V для вставки из буфера обмена
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        // Не обрабатываем если фокус на поле ввода (обработается в компоненте)
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
          return;
        }

        e.preventDefault();
        handleClipboardPaste();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleClipboardPaste]); // Зависимость от handleClipboardPaste

  // Обработчики видео панели
  const handleShowVideoPanel = () => setShowVideoPanel(true);
  const handleHideVideoPanel = () => setShowVideoPanel(false);

  // Автоматический запуск записи микрофона (без отображения ошибок пользователю)
  const handleStartMicRecordingAutomatic = async () => {
    try {
      console.log(
        "🔄 Автоматически запускаем запись микрофона (независимо от других процессов)...",
      );

      // Ждем немного для подключения WebSocket, затем запускаем запись
      setTimeout(async () => {
        try {
          console.log("🎤 Запускаем запись микрофона для кандидата...");
          await startMicRecording();
          console.log("✅ Запись микрофона кандидата запущена успешно");
        } catch (micError) {
          // Логируем ошибку, но не показываем пользователю
          console.warn(
            "⚠️ Не удалось запустить запись микрофона автоматически:",
            micError,
          );
          if (micError && typeof micError === "object" && "name" in micError) {
            if (micError.name === "NotAllowedError") {
              console.log(
                "ℹ️ Пользователь отказался предоставить доступ к микрофону",
              );
            } else if (micError.name === "NotFoundError") {
              console.log("ℹ️ Микрофон не найден");
            }
          }
          // Продолжаем работу без записи микрофона
        }
      }, 1000); // Уменьшаем задержку, так как теперь процессы независимы
    } catch (error) {
      console.warn(
        "❌ Ошибка при автоматическом запуске записи микрофона:",
        error,
      );
      // Не прерываем работу приложения
    }
  };

  const handleStopMicRecording = () => {
    // Останавливаем запись микрофона
    stopMicRecording();
    // Отключаемся от WebSocket кандидата
    candidateWS.disconnect();
  };

  // Состояние сессии (заглушка)
  const sessionData = {
    session_id: session?.session_id || "session-" + Date.now(),
    position: session?.position || "Интервью",
    job_url: session?.job_url || "",
  };

  // Показываем загрузку, если еще проверяем сессию
  if (sessionLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: "var(--color-brand-bg)" }}
      >
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto bg-[color:var(--color-brand-card)] border border-[color:var(--color-border-muted)] rounded-full flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(250,54,0,0.2),transparent_55%)] blur-[18px]"></div>
            <img
              src="/images/ai-interview-copilot-icon-star.svg"
              alt="AI Interview Copilot"
              className="w-8 h-8 relative z-10"
            />
          </div>
          <p className="text-[color:var(--color-text-muted)] text-sm">
            Проверяем сессию интервью...
          </p>
        </div>
      </div>
    );
  }

  // Если сессия невалидна, не показываем контент (редирект происходит в хуке)
  if (!isValidSession || !session) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: "var(--color-brand-bg)" }}
      >
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto bg-[color:var(--color-brand-card)] border border-[color:var(--color-border-muted)] rounded-full flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(250,54,0,0.2),transparent_55%)] blur-[18px]"></div>
            <img
              src="/images/ai-interview-copilot-icon-star.svg"
              alt="AI Interview Copilot"
              className="w-8 h-8 relative z-10"
            />
          </div>
          <p className="text-[color:var(--color-text-muted)] text-sm">
            Перенаправляем...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: "var(--color-brand-bg)" }}
    >
      {/* Хедер - MUI7 версия */}
      <InterviewHeaderMUI
        isRecording={isRecording}
        loading={loading}
        onStartRecording={startRecording}
        onStopRecording={stopRecording}
        onNavigateToProfile={() => {
          console.log(
            "🏠 Переход на Dashboard - останавливаем все процессы...",
          );

          // Трекаем клик по кнопке "Назад"
          trackEvent("live_intrw_back_clicked", {
            from_path: "/interview",
            to_path: "/dashboard",
            session_id: session?.session_id || "unknown",
          });

          // Останавливаем запись если она идет
          if (isRecording) {
            console.log("🛑 Останавливаем запись экрана...");
            stopRecording();
          }

          // Останавливаем запись микрофона если она идет
          if (isMicRecording) {
            console.log("🛑 Останавливаем запись микрофона...");
            stopMicRecording();
          }

          // Останавливаем транскрипцию
          console.log("🛑 Останавливаем транскрипцию...");
          stopTranscription();

          // Отключаемся от candidate WebSocket
          console.log("🛑 Отключаемся от candidate WebSocket...");
          candidateWS.disconnect();

          // Отключаемся от WebSocket чата
          console.log("🛑 Отключаемся от WebSocket чата...");
          disconnectWebSocket();

          console.log("✅ Все процессы остановлены, переходим на Dashboard");
          router.push("/dashboard");
        }}
        showVideoButton={!showVideoPanel}
        onShowVideo={handleShowVideoPanel}
        layoutType={layoutType}
        onLayoutChange={setLayoutType}
        sessionId={sessionData?.session_id}
        position={sessionData?.position}
        jobUrl={sessionData?.job_url}
        onEndSession={handleEndSessionClick}
        remainingTime={hasTimer ? formattedTime : undefined}
        isTimerExpired={isTimerExpired}
        isWebSocketConnected={isWebSocketConnected()}
        isWebSocketConnecting={isWebSocketConnecting()}
        isSessionInitialized={isValidSession}
      />

      {/* Основной контент - MUI7 LAYOUT */}
      <div className="flex-1 min-h-0 p-4 overflow-hidden">
        {layoutType === "sidebar" ? (
          <ResizableLayoutMUI
            leftPanel={
              <GPTResponsePanelMUI
                responses={gptResponses}
                loading={gptLoading}
                status={gptStatus}
                onSendToGPT={sendToGPT}
                pendingScreenshot={pendingScreenshot}
                onClearScreenshot={() => setPendingScreenshot(null)}
                onAddImage={handleAddImage}
                onToggleResponseVersion={toggleResponseVersion}
                isWebSocketConnected={isWebSocketConnected()}
                isWebSocketConnecting={isWebSocketConnecting()}
                restoredChatMessages={restoredChatMessages
                  .filter(
                    (msg) =>
                      msg.message_type === "user" ||
                      msg.message_type === "assistant",
                  )
                  .map((msg) => ({
                    id: msg.id,
                    message_type: msg.message_type as "user" | "assistant",
                    content: msg.content,
                    created_at: msg.created_at,
                  }))}
              />
            }
            rightTopPanel={
              <VideoPanelMUI
                onClose={handleHideVideoPanel}
                mediaStream={mediaStreamRef.current}
                onTakeScreenshot={handleTakeScreenshot}
                screenshotLoading={screenshotLoading}
              />
            }
            rightBottomPanel={
              <TranscriptionPanelMUI
                transcriptions={hookTranscriptions}
                onSendToGPT={sendToGPT}
                restoredTranscriptions={restoredTranscriptions}
              />
            }
            showRightTopPanel={showVideoPanel}
          />
        ) : (
          <SplitLayout
            leftPanel={
              <GPTResponsePanelMUI
                responses={gptResponses}
                loading={gptLoading}
                status={gptStatus}
                onSendToGPT={sendToGPT}
                pendingScreenshot={pendingScreenshot}
                onClearScreenshot={() => setPendingScreenshot(null)}
                onAddImage={handleAddImage}
                onToggleResponseVersion={toggleResponseVersion}
                isWebSocketConnected={isWebSocketConnected()}
                isWebSocketConnecting={isWebSocketConnecting()}
                restoredChatMessages={restoredChatMessages
                  .filter(
                    (msg) =>
                      msg.message_type === "user" ||
                      msg.message_type === "assistant",
                  )
                  .map((msg) => ({
                    id: msg.id,
                    message_type: msg.message_type as "user" | "assistant",
                    content: msg.content,
                    created_at: msg.created_at,
                  }))}
              />
            }
            rightPanel={
              <TranscriptionPanelMUI
                transcriptions={hookTranscriptions}
                onSendToGPT={sendToGPT}
                restoredTranscriptions={restoredTranscriptions}
              />
            }
            bottomPanel={
              showVideoPanel ? (
                <VideoPanelMUI
                  onClose={handleHideVideoPanel}
                  mediaStream={mediaStreamRef.current}
                  onTakeScreenshot={handleTakeScreenshot}
                  screenshotLoading={screenshotLoading}
                />
              ) : null
            }
            showBottomPanel={showVideoPanel}
          />
        )}
      </div>

      {/* Модальное окно завершения сессии */}
      <ConfirmDialog
        isOpen={showEndSessionModal}
        onClose={handleEndSessionCancel}
        onConfirm={handleEndSessionConfirm}
        title="Завершить сессию?"
        message="После завершения к данной сессии нельзя будет вернуться, но все данные будут сохранены. Вы сможете найти результаты в разделе «Прошедшие сессии» и просмотреть транскрипт интервью."
        confirmText={endingSession ? "Завершение..." : "Да, завершить"}
        cancelText="Отмена"
        tone="error"
        confirmDisabled={endingSession}
        isLoading={endingSession}
      />

      {/* Информационное модальное окно */}
      <AlertDialog
        isOpen={infoModal.isOpen}
        onClose={() => setInfoModal((prev) => ({ ...prev, isOpen: false }))}
        message={infoModal.message}
        tone={infoModal.type}
      />

      {/* Модальное окно предупреждения об активности */}
      <ActivityWarningModal
        isOpen={activityWarning.isOpen}
        onClose={() =>
          setActivityWarning((prev) => ({ ...prev, isOpen: false }))
        }
        onContinue={handleContinueSession}
        message={activityWarning.message}
        countdownSeconds={activityWarning.countdownSeconds}
        sessionId={activityWarning.sessionId}
      />

      {/* FloatingCoach для контекстных подсказок */}
      <FloatingCoach
        isVisible={isVisible}
        currentTip={currentTip}
        onHide={hideTip}
        onMinimize={minimizeTip}
      />
    </div>
  );
}
