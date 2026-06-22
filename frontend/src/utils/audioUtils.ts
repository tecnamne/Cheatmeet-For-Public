/**
 * Утилиты для работы с аудио
 */

import { AUDIO_CONFIG } from "./constants";

/**
 * Конвертирует PCM данные в формат для отправки в Deepgram
 */
export function convertPCMToBuffer(pcmData: Float32Array): Uint8Array {
  const buffer = new ArrayBuffer(pcmData.length * 2);
  const view = new DataView(buffer);

  for (let i = 0; i < pcmData.length; i++) {
    // Конвертируем float в 16-bit PCM
    const sample = Math.max(-1, Math.min(1, pcmData[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }

  return new Uint8Array(buffer);
}

/**
 * Объединяет массивы Uint8Array
 */
export function concatenateUint8Arrays(arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);

  let offset = 0;
  for (const array of arrays) {
    result.set(array, offset);
    offset += array.length;
  }

  return result;
}

/**
 * Проверяет поддержку браузером необходимых API
 */
export function checkAudioSupport(): {
  hasGetUserMedia: boolean;
  hasMediaRecorder: boolean;
  hasAudioContext: boolean;
  hasWebSocket: boolean;
} {
  if (typeof window === "undefined") {
    return {
      hasGetUserMedia: false,
      hasMediaRecorder: false,
      hasAudioContext: false,
      hasWebSocket: false,
    };
  }

  return {
    hasGetUserMedia: !!(
      navigator.mediaDevices && navigator.mediaDevices.getUserMedia
    ),
    hasMediaRecorder: typeof MediaRecorder !== "undefined",
    hasAudioContext:
      typeof AudioContext !== "undefined" ||
      typeof (window as unknown as { webkitAudioContext: unknown })
        .webkitAudioContext !== "undefined",
    hasWebSocket: typeof WebSocket !== "undefined",
  };
}

/**
 * Получает оптимальный MIME тип для записи
 */
export function getOptimalMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "audio/wav"; // fallback for SSR
  }

  const types = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/wav",
  ];

  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }

  return "audio/wav"; // fallback
}

/**
 * Вычисляет уровень звука из аудио данных
 */
export function calculateAudioLevel(audioData: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < audioData.length; i++) {
    sum += audioData[i] * audioData[i];
  }
  const rms = Math.sqrt(sum / audioData.length);
  return Math.min(100, Math.round(rms * 100));
}

/**
 * Создает AudioContext с оптимальными настройками
 */
export function createOptimalAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }

  return new AudioContextClass({
    sampleRate: AUDIO_CONFIG.sampleRate,
    latencyHint: "interactive",
  });
}

/**
 * Форматирует время записи
 */
export function formatRecordingTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}
