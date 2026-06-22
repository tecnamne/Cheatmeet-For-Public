import React from "react";
import InterviewSessionCard from "./InterviewSessionCard";
import { type InterviewSession } from "../types/profile";

interface ActiveSessionsProps {
  sessions: InterviewSession[];
  onContinueSession?: (sessionId: string) => void;
  onCompleteSession?: (sessionId: string) => void;
  loadingSessions?: Set<string>;
}

/**
 * Компонент для отображения активных сессий интервью
 */
const ActiveSessions: React.FC<ActiveSessionsProps> = ({
  sessions,
  onContinueSession,
  onCompleteSession,
  loadingSessions = new Set(),
}) => {
  const activeSessions = sessions.filter(
    (session) => session.status === "active",
  );

  if (activeSessions.length === 0) {
    return null;
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center text-white">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="3" className="animate-pulse" />
          </svg>
        </div>
        <div>
          <h3 className="text-red-400 text-lg font-semibold">
            Активные сессии
          </h3>
          <p className="text-gray-400 text-sm">
            {activeSessions.length}{" "}
            {activeSessions.length === 1
              ? "активная сессия"
              : "активных сессий"}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {activeSessions.map((session) => (
          <InterviewSessionCard
            key={session.id}
            session={session}
            onContinue={onContinueSession}
            onComplete={onCompleteSession}
            isLoading={loadingSessions.has(session.id)}
          />
        ))}
      </div>
    </div>
  );
};

export default ActiveSessions;
