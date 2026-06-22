import type { AudioConfig, DeepgramConfig } from "../types/interview";

// Константы для аудио записи
export const AUDIO_CONFIG: AudioConfig = {
  sampleRate: 16000,
  channels: 1,
  bitsPerSample: 16,
  chunkSize: 1024, // Размер чанка как в основном сокете интервью
  bufferSize: 1024,
};

// Константы для Deepgram
export const DEEPGRAM_CONFIG: DeepgramConfig = {
  model: "nova-3",
  language: "multi",
  smartFormat: true,
  interimResults: true,
  punctuate: true,
  version: "latest",
  endpointing: "500",
  interim_results: true,
  utterance_end_ms: "1000",
  vad_events: true,
};

// Константы для WebSocket
export const WEBSOCKET_CONFIG = {
  RECONNECT_ATTEMPTS: 3,
  RECONNECT_DELAY: 1000,
  PING_INTERVAL: 30000,
  BUFFER_FLUSH_INTERVAL: 500,
};

export const WEBSOCKET_BACKPRESSURE_CONFIG = {
  WARNING_THRESHOLD_BYTES: 512_000, // 512KB (было 128KB) - увеличено в 4x для лучшей буферизации
  MAX_BUFFERED_BYTES: 1_024_000, // 1MB (было 256KB) - увеличено в 4x чтобы предотвратить drop chunks при network latency
  LOG_THROTTLE_MS: 2000,
} as const;

// Константы для UI
export const UI_CONFIG = {
  TRANSCRIPTION_CARD_ANIMATION_DURATION: 300,
  GPT_RESPONSE_TIMEOUT: 30000,
  AUDIO_LEVEL_UPDATE_INTERVAL: 100,
};

// Поддерживаемые форматы аудио
export const SUPPORTED_AUDIO_FORMATS = ["audio/webm", "audio/mp4", "audio/wav"];

// Размеры панелей по умолчанию
export const DEFAULT_PANEL_SIZES = {
  video: 30,
  transcription: 40,
  gpt: 30,
};
