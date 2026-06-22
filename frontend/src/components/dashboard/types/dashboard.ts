export type TabId = "interview" | "resume" | "profile";

export interface DashboardState {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
}

export interface LoadingState {
  isLoading: boolean;
  error?: string;
}
