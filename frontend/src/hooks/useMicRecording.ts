import { useState, useRef, useCallback } from "react";
import { AUDIO_CONFIG } from "../utils/constants";

interface UseMicRecordingOptions {
  onError?: (error: Error) => void;
  onAudioData?: (audioData: Uint8Array) => void; // Колбэк для отправки аудио данных
}

interface UseMicRecordingReturn {
  isRecording: boolean;
  isLoading: boolean;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
}

export const useMicRecording = (
  options: UseMicRecordingOptions = {},
): UseMicRecordingReturn => {
  const { onError, onAudioData } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const stoppedRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmBufferRef = useRef<Int16Array | null>(null);
  const pcmViewRef = useRef<Uint8Array | null>(null);

  const startRecording = useCallback(async () => {
    try {
      setIsLoading(true);
      stoppedRef.current = false;

      console.log("🎤 Запрос разрешения на микрофон...");

      // Запрашиваем доступ к микрофону с гибкими параметрами
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000, // Предпочтительно 16kHz, но не обязательно
          channelCount: 1, // Предпочтительно моно, но не обязательно
        },
      });

      console.log("✅ Доступ к микрофону получен");

      streamRef.current = stream;
      setIsLoading(false);
      setIsRecording(true);

      // Добавляем AudioContext для отправки аудио чанков в WebSocket
      if (onAudioData) {
        console.log("🔊 Настройка AudioContext для обработки микрофона...");
        // Создаем AudioContext для обработки аудио в реальном времени
        const audioContext = new AudioContext({
          sampleRate: AUDIO_CONFIG.sampleRate,
        });
        audioContextRef.current = audioContext;

        const source = audioContext.createMediaStreamSource(stream);

        // Создаем процессор для отправки в WebSocket (используем размер из констант)
        const processor = audioContext.createScriptProcessor(
          AUDIO_CONFIG.bufferSize,
          1,
          1,
        );
        processorRef.current = processor;

        // Предварительно подготавливаем переиспользуемые буферы
        pcmBufferRef.current = new Int16Array(processor.bufferSize);
        pcmViewRef.current = new Uint8Array(pcmBufferRef.current.buffer);

        console.log(
          `🔧 AudioContext настроен: sampleRate=${audioContext.sampleRate}Hz, bufferSize=${AUDIO_CONFIG.bufferSize}`,
        );

        // Мониторинг производительности микрофона
        let micAudioChunkCount = 0;
        let lastMicMemoryLogTime = 0;
        const MIC_MEMORY_LOG_INTERVAL = 10000; // Логируем каждые 10 секунд

        processor.onaudioprocess = (event) => {
          if (stoppedRef.current) return;

          const inputData = event.inputBuffer.getChannelData(0);
          const frameLength = inputData.length;
          micAudioChunkCount++;

          // Периодический мониторинг памяти для микрофона
          const now = Date.now();
          if (now - lastMicMemoryLogTime >= MIC_MEMORY_LOG_INTERVAL) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const memoryInfo = (performance as any).memory;
            console.log("📊 [MIC-AUDIO] Performance stats:", {
              audioChunksProcessed: micAudioChunkCount,
              audioContextState: audioContext.state,
              audioContextCurrentTime:
                audioContext.currentTime.toFixed(2) + "s",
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
            lastMicMemoryLogTime = now;
          }

          // Убеждаемся, что переиспользуемый буфер совпадает по размеру с входными данными
          let pcmBuffer = pcmBufferRef.current;
          if (!pcmBuffer || pcmBuffer.length !== frameLength) {
            pcmBuffer = new Int16Array(frameLength);
            pcmBufferRef.current = pcmBuffer;
            pcmViewRef.current = new Uint8Array(pcmBuffer.buffer);
          }

          const pcmView = pcmViewRef.current;
          if (!pcmView) {
            return;
          }

          // Конвертируем Float32Array в PCM 16-bit (как в основной записи)
          for (let i = 0; i < frameLength; i++) {
            const sample = Math.max(-1, Math.min(1, inputData[i]));
            pcmBuffer[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
          }

          // Отправляем в WebSocket
          onAudioData(pcmView);
        };

        // ВАЖНО: ScriptProcessorNode ОБЯЗАН быть подключен к destination
        // иначе onaudioprocess события не будут генерироваться!
        // Используем GainNode с нулевой громкостью чтобы избежать echo
        const silentGain = audioContext.createGain();
        silentGain.gain.value = 0; // Полностью глушим выход

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(audioContext.destination);

        console.log(
          "✅ AudioContext подключен с silent GainNode, начинается обработка аудио чанков",
        );
      }
    } catch (error) {
      console.error("❌ Ошибка при запуске записи микрофона:", error);
      setIsLoading(false);
      setIsRecording(false);

      const err =
        error instanceof Error ? error : new Error("Неизвестная ошибка");
      onError?.(err);
    }
  }, [onError, onAudioData]);

  const stopRecording = useCallback(() => {
    stoppedRef.current = true;
    setIsRecording(false);
    setIsLoading(false);

    console.log("🛑 Остановка записи микрофона...");

    // Очищаем AudioContext и процессор
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
        processorRef.current = null;
        console.log("✅ AudioProcessor отключен");
      } catch (error) {
        console.error("Ошибка при отключении процессора:", error);
      }
    }

    if (audioContextRef.current) {
      try {
        if (audioContextRef.current.state !== "closed") {
          audioContextRef.current.close();
        }
        audioContextRef.current = null;
        console.log("✅ AudioContext закрыт");
      } catch (error) {
        console.error("Ошибка при закрытии AudioContext:", error);
      }
    }

    pcmBufferRef.current = null;
    pcmViewRef.current = null;

    // Закрываем медиапоток микрофона
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        console.log("✅ Поток микрофона закрыт");
      } catch (error) {
        console.error("Ошибка при закрытии потока микрофона:", error);
      }
    }

    // Очищаем рекордер
  }, []);

  return {
    isRecording,
    isLoading,
    startRecording,
    stopRecording,
  };
};
