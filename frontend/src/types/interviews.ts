export type InterviewStage =
  | "resume_submitted"
  | "screening"
  | "hiring_manager"
  | "technical_interview"
  | "c_level_call";

export interface InterviewStageInfo {
  id: string;
  stage: InterviewStage;
  info?: string;
  completed?: boolean;
  date?: string;
}

export interface InterviewProcess {
  id: string;
  // О компании
  companyName: string;
  websiteUrl?: string;
  contactPerson?: string;
  companyInfo?: string;

  // О кандидате
  useProfileData: boolean;
  candidateName?: string;
  candidateContacts?: string;
  candidateResume?: string;

  // Стадии
  currentStage: InterviewStage;
  stages: InterviewStageInfo[];

  // Прочее
  notes?: string;
  nextInterviewDate?: string;

  // Системные поля
  createdAt: string;
  updatedAt: string;
}

export interface InterviewFilters {
  stage?: InterviewStage;
  company?: string;
  hasUpcomingDate?: boolean;
}

export type InterviewSortBy = "nextDate" | "company" | "stage" | "createdAt";

export const INTERVIEW_STAGES: Record<InterviewStage, string> = {
  resume_submitted: "Подано резюме",
  screening: "Скрининг",
  hiring_manager: "Нанимающий менеджер",
  technical_interview: "Техническое интервью",
  c_level_call: "Звонок с C-Level",
};

export const STAGE_COLORS: Record<InterviewStage, string> = {
  resume_submitted: "bg-gray-500/20 text-gray-300",
  screening: "bg-blue-500/20 text-blue-300",
  hiring_manager: "bg-yellow-500/20 text-yellow-300",
  technical_interview: "bg-orange-500/20 text-orange-300",
  c_level_call: "bg-green-500/20 text-green-300",
};
