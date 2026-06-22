/**
 * Hook для управления аудио записью
 */

import { useState, useRef, useCallback, useEffect } from "react";
import type { RecordingState } from "../types/interview";
import {
  checkAudioSupport,
  getOptimalMimeType,
  createOptimalAudioContext,
  calculateAudioLevel,
} from "../utils/audioUtils";
import { AUDIO_CONFIG, UI_CONFIG } from "../utils/constants";

interface UseAudioRecordingProps {
  onAudioData?: (audioData: Uint8Array) => void;
  onError?: (error: Error) => void;
}

interface UseAudioRecordingReturn {
  recordingState: RecordingState;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  isSupported: boolean;
}

export function useAudioRecording({
  onAudioData,
  onError,
}: UseAudioRecordingProps = {}): UseAudioRecordingReturn {
  const [recordingState, setRecordingState] = useState<RecordingState>({
    isRecording: false,
    isLoading: false,
    isPaused: false,
    duration: 0,
    audioLevel: 0,
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startTimeRef = useRef<number>(0);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioLevelIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Проверка поддержки браузером
  const isSupported =
    checkAudioSupport().hasGetUserMedia && checkAudioSupport().hasMediaRecorder;

  /**
   * Запускает мониторинг длительности и уровня звука
   */
  const startMonitoring = useCallback(() => {
    // Мониторинг длительности
    durationIntervalRef.current = setInterval(() => {
      if (startTimeRef.current > 0) {
        const duration = (Date.now() - startTimeRef.current) / 1000;
        setRecordingState((prev) => ({ ...prev, duration }));
      }
    }, 1000);

    // Мониторинг уровня звука
    audioLevelIntervalRef.current = setInterval(() => {
      if (analyserRef.current && dataArrayRef.current) {
        analyserRef.current.getFloatTimeDomainData(dataArrayRef.current);
        const audioLevel = calculateAudioLevel(dataArrayRef.current);
        setRecordingState((prev) => ({ ...prev, audioLevel }));
      }
    }, UI_CONFIG.AUDIO_LEVEL_UPDATE_INTERVAL);
  }, []);

  /**
   * Останавливает мониторинг
   */
  const stopMonitoring = useCallback(() => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    if (audioLevelIntervalRef.current) {
      clearInterval(audioLevelIntervalRef.current);
      audioLevelIntervalRef.current = null;
    }

    startTimeRef.current = 0;
  }, []);

  /**
   * Останавливает запись аудио
   */
  const stopRecording = useCallback(async (): Promise<void> => {
    if (!recordingState.isRecording) {
      return;
    }

    // Останавливаем MediaRecorder
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }

    // Освобождаем ресурсы
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      await audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Останавливаем мониторинг
    stopMonitoring();

    setRecordingState((prev) => ({
      ...prev,
      isRecording: false,
      isPaused: false,
      duration: 0,
      audioLevel: 0,
    }));

    mediaRecorderRef.current = null;
    analyserRef.current = null;
    dataArrayRef.current = null;
  }, [recordingState.isRecording, stopMonitoring]);

  /**
   * Запускает запись аудио
   */
  const startRecording = useCallback(async (): Promise<void> => {
    if (!isSupported) {
      const error = new Error(
        "Audio recording is not supported in this browser",
      );
      onError?.(error);
      return;
    }

    if (recordingState.isRecording) {
      return; // Уже записываем
    }

    setRecordingState((prev) => ({ ...prev, isLoading: true }));

    try {
      // Получаем доступ к микрофону
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: AUDIO_CONFIG.sampleRate,
          channelCount: AUDIO_CONFIG.channels,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      // Создаем AudioContext для анализа уровня звука
      audioContextRef.current = createOptimalAudioContext();
      if (!audioContextRef.current) {
        throw new Error("AudioContext is not supported");
      }
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);

      dataArrayRef.current = new Float32Array(
        analyserRef.current.frequencyBinCount,
      );

      // Настраиваем MediaRecorder
      const mimeType = getOptimalMimeType();
      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond:
          AUDIO_CONFIG.sampleRate * AUDIO_CONFIG.bitsPerSample,
      });

      // Обработка данных от MediaRecorder
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0 && onAudioData) {
          // Конвертируем Blob в Uint8Array
          event.data.arrayBuffer().then((buffer) => {
            const audioData = new Uint8Array(buffer);
            onAudioData(audioData);
          });
        }
      };

      mediaRecorderRef.current.onerror = (event) => {
        const error = new Error(`MediaRecorder error: ${event}`);
        onError?.(error);
        stopRecording();
      };

      // Запускаем запись
      mediaRecorderRef.current.start(100); // Получаем данные каждые 100ms
      startTimeRef.current = Date.now();

      // Запускаем мониторинг длительности и уровня звука
      startMonitoring();

      setRecordingState((prev) => ({
        ...prev,
        isRecording: true,
        isLoading: false,
        isPaused: false,
      }));
    } catch (error) {
      const recordingError =
        error instanceof Error ? error : new Error("Failed to start recording");
      onError?.(recordingError);

      setRecordingState((prev) => ({
        ...prev,
        isRecording: false,
        isLoading: false,
      }));
    }
  }, [
    isSupported,
    recordingState.isRecording,
    onAudioData,
    onError,
    startMonitoring,
    stopRecording,
  ]);

  /**
   * Приостанавливает запись
   */
  const pauseRecording = useCallback((): void => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.pause();
      setRecordingState((prev) => ({ ...prev, isPaused: true }));
    }
  }, []);

  /**
   * Возобновляет запись
   */
  const resumeRecording = useCallback((): void => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "paused"
    ) {
      mediaRecorderRef.current.resume();
      setRecordingState((prev) => ({ ...prev, isPaused: false }));
    }
  }, []);

  // Очищаем ресурсы при размонтировании
  useEffect(() => {
    return () => {
      stopRecording();
      stopMonitoring();
    };
  }, [stopRecording, stopMonitoring]);

  return {
    recordingState,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    isSupported,
  };
}
