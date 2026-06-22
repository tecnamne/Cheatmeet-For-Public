import { useState, useCallback, useRef } from "react";
import {
  getActiveSessions,
  transformActiveSessionsToInterviewSessions,
} from "../services/profileApi";
import { type InterviewSession } from "../components/dashboard/types/profile";

/**
 * Хук для работы с активными сессиями
 * Работает независимо от кэша истории сессий
 */
export const useActiveSessions = () => {
  const [activeSessions, setActiveSessions] = useState<InterviewSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLoadingRef = useRef(false);

  /**
   * Загрузка активных сессий
   */
  const loadActiveSessions = useCallback(async () => {
    if (isLoadingRef.current) return;

    console.log(
      "Загружаем активные сессии (используем cookie-based авторизацию)...",
    );

    isLoadingRef.current = true;
    setIsLoading(true);

    try {
      console.log("Загрузка активных сессий...");
      const activeResponse = await getActiveSessions();
      const sessions =
        transformActiveSessionsToInterviewSessions(activeResponse);
      setActiveSessions(sessions);
      setError(null);
      console.log("Активные сессии загружены:", sessions);
    } catch (error) {
      console.error("Ошибка загрузки активных сессий:", error);

      // Если это ошибка авторизации, показываем ошибку
      if (
        error instanceof Error &&
        (error.message.includes("401") ||
          error.message.includes("Unauthorized") ||
          error.message.includes("Token is invalid or expired"))
      ) {
        console.log("Ошибка авторизации при загрузке активных сессий");
        setError("Ошибка авторизации");
        setActiveSessions([]);
        return;
      }

      setError("Не удалось загрузить активные интервью");
      setActiveSessions([]);
    } finally {
      setIsLoading(false);
      isLoadingRef.current = false;
    }
  }, []);

  /**
   * Удаление сессии из активных (локально)
   */
  const removeActiveSession = useCallback((sessionId: string) => {
    setActiveSessions((prev) =>
      prev.filter((session) => session.id !== sessionId),
    );
    console.log("Удалена активная сессия:", sessionId);
  }, []);

  return {
    activeSessions,
    isLoading,
    error,
    loadActiveSessions,
    removeActiveSession,
    hasData: activeSessions.length > 0,
  };
};
