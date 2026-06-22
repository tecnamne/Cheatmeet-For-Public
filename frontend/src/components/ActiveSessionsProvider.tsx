"use client";

import React, { createContext, useContext, ReactNode } from "react";
import { useActiveSessions } from "../hooks/useActiveSessions";
import { type InterviewSession } from "./dashboard/types/profile";

interface ActiveSessionsContextType {
  activeSessions: InterviewSession[];
  isLoading: boolean;
  error: string | null;
  loadActiveSessions: () => Promise<void>;
  removeActiveSession: (sessionId: string) => void;
  hasData: boolean;
}

const ActiveSessionsContext = createContext<
  ActiveSessionsContextType | undefined
>(undefined);

export const useActiveSessionsContext = () => {
  const context = useContext(ActiveSessionsContext);
  if (context === undefined) {
    throw new Error(
      "useActiveSessionsContext must be used within an ActiveSessionsProvider",
    );
  }
  return context;
};

interface ActiveSessionsProviderProps {
  children: ReactNode;
}

export const ActiveSessionsProvider: React.FC<ActiveSessionsProviderProps> = ({
  children,
}) => {
  const activeSessionsData = useActiveSessions();

  return (
    <ActiveSessionsContext.Provider value={activeSessionsData}>
      {children}
    </ActiveSessionsContext.Provider>
  );
};
