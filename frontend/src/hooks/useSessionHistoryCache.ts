import { useState, useCallback, useRef, useEffect } from "react";
import {
  getSessionHistory,
  transformClosedSessionsToInterviewSessions,
} from "../services/profileApi";
import { type InterviewSession } from "../components/dashboard/types/profile";
import { restoreDatesInSession } from "../utils/dateUtils";
import { useToken } from "./useToken";
import { safeJsonParse, sessionHistoryCacheSchema } from "../utils/safeJson";

const CACHE_KEY = "interview_sessions_cache";
const CACHE_TIMESTAMP_KEY = "interview_sessions_cache_timestamp";
const CACHE_DURATION = 5 * 60 * 1000; // 5 минут

/**
 * Автономная система кэширования истории интервью
 * Работает независимо от других хуков и компонентов
 */
export const useSessionHistoryCache = () => {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLoadingRef = useRef(false);
  const hasLoadedFromCache = useRef(false);
  const hasLoadedFromAPI = useRef(false);
  const hasRetried = useRef(false);

  // Используем хук для отслеживания изменений токена
  const { token } = useToken();

  /**
   * Загрузка из кэша браузера
   */
  const loadFromCache = useCallback(() => {
    try {
      const cachedData = localStorage.getItem(CACHE_KEY);
      const cacheTimestamp = localStorage.getItem(CACHE_TIMESTAMP_KEY);

      if (cachedData && cacheTimestamp) {
        const timestamp = parseInt(cacheTimestamp, 10);
        const isExpired = Date.now() - timestamp > CACHE_DURATION;

        if (!isExpired) {
          const parsedData = safeJsonParse(
            cachedData,
            sessionHistoryCacheSchema,
            [],
          );

          // Восстанавливаем объекты Date из строк после безопасного парсинга
          const restoredData = parsedData.map((session) =>
            restoreDatesInSession(session as unknown as InterviewSession),
          );

          setSessions(restoredData);
          hasLoadedFromCache.current = true;
          console.log("Загружены данные из кэша:", restoredData);
          return true;
        }
      }
    } catch (error) {
      console.error("Ошибка загрузки из кэша:", error);
    }
    return false;
  }, []);

  /**
   * Сохранение в кэш браузера
   */
  const saveToCache = useCallback((data: InterviewSession[]) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
      localStorage.setItem(CACHE_TIMESTAMP_KEY, Date.now().toString());
      console.log("Данные сохранены в кэш");
    } catch (error) {
      console.error("Ошибка сохранения в кэш:", error);
    }
  }, []);

  /**
   * Загрузка с бэкенда
   */
  const loadFromAPI = useCallback(async () => {
    if (isLoadingRef.current) return; // Не блокируем если уже загружается

    if (!token) {
      console.log("⏳ Токен еще не готов, пропускаем загрузку истории");
      setSessions([]);
      setError(null);
      return; // НЕ помечаем как загруженное, чтобы попробовать снова когда токен появится
    }

    // Если уже загружали успешно с токеном, не загружаем снова
    if (hasLoadedFromAPI.current) return;

    isLoadingRef.current = true;
    setIsLoading(true);

    try {
      console.log("📡 Загрузка истории с бэкенда...");
      const historyResponse = await getSessionHistory();
      const completedSessions =
        transformClosedSessionsToInterviewSessions(historyResponse);

      setSessions(completedSessions);
      saveToCache(completedSessions);
      setError(null);
      hasLoadedFromAPI.current = true;

      console.log("✅ История загружена с бэкенда:", completedSessions);
    } catch (error) {
      console.error("❌ Ошибка загрузки с бэкенда:", error);

      if (
        error instanceof Error &&
        (error.message.includes("401") ||
          error.message.includes("Unauthorized") ||
          error.message.includes("Token is invalid or expired"))
      ) {
        console.log(
          "Обнаружена ошибка авторизации - возможно токен еще не синхронизировался",
        );
        setError("Токен не готов, повторная попытка через несколько секунд");

        if (!hasRetried.current) {
          hasRetried.current = true;
          setTimeout(() => {
            loadFromAPI();
          }, 2000);
        }
        return;
      }

      if (!hasLoadedFromCache.current) {
        setSessions([]);
      }

      const isTimeout =
        error instanceof Error && error.message.includes("ошибка 522");
      if (isTimeout && error instanceof Error) {
        setError(error.message);
      } else if (error instanceof Error && error.message.trim().length > 0) {
        setError(error.message);
      } else {
        setError("Не удалось обновить историю интервью");
      }

      hasLoadedFromAPI.current = true;
    } finally {
      setIsLoading(false);
      isLoadingRef.current = false;
    }
  }, [saveToCache, token]);

  // Автоматическая инициализация при монтировании
  useEffect(() => {
    // 1. Сначала пытаемся загрузить из кэша (моментально)
    const hasCache = loadFromCache();

    // 2. Если нет кэша, показываем пустое состояние
    if (!hasCache) {
      setSessions([]);
    }

    // 3. НЕ запускаем loadFromAPI здесь - дождемся пока токен станет доступен
    // Это предотвращает race condition при первой авторизации
  }, [loadFromCache]);

  // Дополнительный эффект для отслеживания изменений токена
  useEffect(() => {
    // Если токен появился и мы еще не загрузили данные с API
    if (token && !hasLoadedFromAPI.current) {
      console.log("🔄 Токен готов, запускаем загрузку истории");
      hasRetried.current = false; // Сбрасываем retry флаг для нового токена
      loadFromAPI();
    }
  }, [token, loadFromAPI]);

  /**
   * Очистка кэша
   */
  const clearCache = useCallback(() => {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(CACHE_TIMESTAMP_KEY);
    hasLoadedFromCache.current = false;
    hasLoadedFromAPI.current = false;
    hasRetried.current = false;
    console.log("Кэш очищен");
  }, []);

  const refreshHistory = useCallback(() => {
    clearCache();
    loadFromAPI();
  }, [clearCache, loadFromAPI]);

  return {
    sessions,
    isLoading,
    error,
    hasData: sessions.length > 0,
    clearCache,
    refreshHistory,
  };
};
