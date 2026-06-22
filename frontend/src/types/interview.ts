export interface TranscriptionItem {
  id: string;
  text: string;
  timestamp: number;
  isFinal: boolean;
  confidence?: number;
}

export interface GPTResponse {
  id: string;
  prompt: string;
  text: string;
  timestamp: number;
  isLoading?: boolean;
}

export interface AudioConfig {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  chunkSize: number;
  bufferSize: number;
}

export interface RecordingState {
  isRecording: boolean;
  isLoading: boolean;
  isPaused: boolean;
  duration: number;
  audioLevel: number;
}

// Типы для API проверки статуса минут
export interface MinutesStatusResponse {
  minutes_remaining: number;
  low_minutes: boolean;
  warning_message: string | null;
}

export interface InterviewSessionState {
  sessionId: string | null;
  startTime: number | null;
  isActive: boolean;
  recordingState: RecordingState;
}

export interface DeepgramConfig {
  apiKey?: string;
  model: string;
  language: string;
  smartFormat: boolean;
  interimResults: boolean;
  punctuate: boolean;
  version: string;
  endpointing: string;
  interim_results: boolean;
  utterance_end_ms: string;
  vad_events: boolean;
}

export interface LayoutState {
  showVideoPanel: boolean;
  layoutType: "sidebar" | "split";
  panelSizes: {
    video: number;
    transcription: number;
    gpt: number;
  };
}
