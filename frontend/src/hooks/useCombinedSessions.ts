import { useMemo } from "react";
import { type InterviewSession } from "../components/dashboard/types/profile";
import { compareDatesDesc } from "../utils/dateUtils";

/**
 * Хук для объединения активных и завершенных сессий
 * Простая логика без побочных эффектов
 */
export const useCombinedSessions = (
  activeSessions: InterviewSession[],
  completedSessions: InterviewSession[],
) => {
  const allSessions = useMemo(() => {
    const combined = [...activeSessions, ...completedSessions];

    // Сортируем по дате создания (новые сначала)
    combined.sort((a, b) => compareDatesDesc(a.createdAt, b.createdAt));

    return combined;
  }, [activeSessions, completedSessions]);

  return {
    allSessions,
    activeCount: activeSessions.length,
    completedCount: completedSessions.length,
    totalCount: allSessions.length,
  };
};
