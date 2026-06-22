export interface UserProfile {
  name: string;
  email: string;
  experience: string;
  resume: File | null;
  resumeFilename?: string | null; // Добавляем для данных с бэкенда
  resumeInfo?: ResumeInfo | null; // Информация о резюме с бэкенда
  plan?: string; // Тарифный план от бэкенда
  minutesRemaining?: number; // Оставшиеся минуты от бэкенда
}

export interface ResumeInfo {
  id: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface BackendUserProfile {
  id: string;
  name: string;
  email: string;
  experience: string;
  created_at: string;
  updated_at: string;
  resume_filename: string | null;
  resume_uploaded_at: string | null;
  plan: string; // Тарифный план
  features: {
    minutes_remaining: number; // Оставшиеся минуты
  };
}

export interface ProfileHandlers {
  handleResumeUpload: (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => Promise<void>;
  handleResumeDownload: () => Promise<void>;
  handleResumeReplace: (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => Promise<void>;
  handleResumeRemove: () => Promise<void>;
  handleProfileUpdate: (field: string, value: string) => void;
}

export interface ProfileProps {
  userProfile: UserProfile;
  handlers: ProfileHandlers;
}

// Типы для детального просмотра интервью
export interface InterviewMessage {
  id: string;
  type: "candidate" | "interviewer";
  content: string;
  timestamp: Date;
  duration?: number; // длительность сообщения в секундах для аудио
}

export interface InterviewTranscript {
  sessionId: string;
  messages: InterviewMessage[];
  totalDuration: number; // общая длительность в секундах
}

export interface InterviewAnalytics {
  sessionId: string;
  overallScore: number; // общий балл 0-100
  skillsAssessment: {
    hardSkills: SkillScore[];
    softSkills: SkillScore[];
  };
  responseQuality: {
    clarity: number; // 0-100
    completeness: number; // 0-100
    relevance: number; // 0-100
  };
  recommendations: string[];
  strengths: string[];
  areasForImprovement: string[];
}

export interface SkillScore {
  name: string;
  score: number; // 0-100
  category: string;
}

export interface InterviewDetailData {
  session: InterviewSession;
  transcript: InterviewTranscript;
  analytics: InterviewAnalytics;
}

export interface LinkedProjectInfo {
  projectId: string;
  projectTitle: string;
  stageName: string;
}

export interface InterviewSession {
  id: string;
  position: string;
  remainingMinutes?: number;
  duration?: number;
  goal?: string;
  status: "active" | "completed";
  createdAt: Date;
  completedAt?: Date;
  vacancyUrl?: string;
  linkedProject?: LinkedProjectInfo | null;
}

// Новые типы для API history-analysis
export interface InterviewHistoryMessage {
  timestamp: string;
  message_type: "transcription" | "candidate_transcription" | "candidate_trans";
  content: string;
}

export interface AIAssistantHistoryMessage {
  timestamp: string;
  message_type: "user" | "assistant";
  content: string;
}

export interface QualityScore {
  score: number;
  reason: string;
  examples: string[];
}

export interface AnalysisError {
  text: string;
  reason: string;
  examples: string[];
}

export interface AnalysisTip {
  text: string;
  reason: string;
  examples: string[];
}

export interface AnalysisStrength {
  text: string;
  reason: string;
  examples: string[];
}

export interface HistoryAnalysisResponse {
  interview_history: InterviewHistoryMessage[];
  ai_assistant_history: AIAssistantHistoryMessage[];
  analysis: {
    overall_score: number;
    total_questions: number;
    correct_answers: number;
    technical_skills_score: number;
    personal_skills_score: number;
    quality_concrete: QualityScore;
    quality_completeness: QualityScore;
    quality_relevance: QualityScore;
    errors: AnalysisError[];
    tips: AnalysisTip[];
    strengths: AnalysisStrength[];
  };
}
