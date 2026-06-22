import { useCallback, useEffect, useRef, useState } from "react";
import { secureFetch } from "@/lib/secureFetch";

// Расширяем глобальный интерфейс Window для runtime свойства
declare global {
  interface Window {
    __lastLoginSuccessTs?: number;
  }
}

export interface UserProject {
  id: string;
  job_title: string;
  company_name: string;
  stage_name: string;
  stage_id: string;
  created_at: string;
  status: "active" | "completed" | "paused";
  generation_status?: string;
  has_linked_sessions?: boolean;
}

export interface InterviewerQuestion {
  question: string;
  explanation: string;
}

export interface CandidateQuestion {
  question: string;
  explanation: string;
  answer: string;
}

export interface LinkedSession {
  session_id: number;
  position: string;
  goal: string;
  created_at: string;
  closed_at: string;
  is_active: boolean;
  duration_minutes: number;
}

export interface ProjectDetail {
  id: string;
  title: string;
  stage_name: string;
  created_at: string;
  vacancy_description: string;
  vacancy_url: string | null;
  interviewer_questions: InterviewerQuestion[];
  candidate_questions: CandidateQuestion[];
  generation_status: string;
  generation_started_at: string | null;
  generation_completed_at: string | null;
  generation_error: string | null;
  linked_sessions: LinkedSession[];
}

export interface ProjectsResponse {
  success: boolean;
  message: string;
  projects: UserProject[];
  total_count: number;
}

export interface UseProjectsReturn {
  projects: UserProject[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Хук для получения списка проектов подготовки интервью пользователя
 */
export function useProjects(): UseProjectsReturn {
  const [projects, setProjects] = useState<UserProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Track one soft 401 retry to avoid loops
  const retriedSoft401Ref = useRef(false);

  const fetchProjects = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      console.log("🔄 Загружаем проекты пользователя...");

      const response = await secureFetch("/api/backend/projects", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        csrfScope: "projects", // Явно указываем CSRF scope
      });

      console.log("📡 Ответ API:", response.status, response.statusText);

      if (!response.ok) {
        if (response.status === 401) {
          // Early soft 401 heuristic: shortly after login cookies могут ещё не примениться в edge/runtime
          // В login потоке мы ставим window.__lastLoginSuccessTs — используем для проверки «слишком рано».
          const lastLoginTs: number | undefined =
            typeof window !== "undefined"
              ? window.__lastLoginSuccessTs
              : undefined;
          const sinceLoginMs = lastLoginTs
            ? Date.now() - lastLoginTs
            : undefined;
          const isEarly =
            typeof sinceLoginMs === "number" && sinceLoginMs < 2500;
          if (isEarly && !retriedSoft401Ref.current) {
            retriedSoft401Ref.current = true;
            console.warn(
              "🟡 useProjects: ранний 401 после логина, пробуем авто‑повтор через 700ms (race condition)",
            );
            setTimeout(() => {
              fetchProjects().catch(() => {
                /* swallow in retry context */
              });
            }, 700);
          }
          throw new Error("Необходима авторизация");
        }
        if (response.status === 500) {
          const errorData = await response.json();
          throw new Error(
            errorData.detail || "Ошибка сервера при получении проектов",
          );
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const raw = await response.json();

      // Обрабатываем формат прокси: { success, data: { success, projects, ... } }
      // Если data есть — берём из неё, иначе напрямую (для обратной совместимости)
      const backendPayload = raw.data || raw;

      // Проверяем success на уровне прокси
      if (raw.success === false) {
        throw new Error(raw.error || "Ошибка получения проектов");
      }

      // Проверяем success на уровне бэкенда (если есть)
      if (backendPayload.success === false) {
        throw new Error(
          backendPayload.message ||
            backendPayload.error ||
            "Ошибка получения проектов",
        );
      }

      // Ожидаем что бэкенд возвращает { projects: [...], total_count, message }
      const projectsArr: UserProject[] = Array.isArray(backendPayload.projects)
        ? backendPayload.projects
        : [];

      console.log("📦 Parsed projects:", {
        count: projectsArr.length,
        rawKeys: Object.keys(raw),
        backendKeys: Object.keys(backendPayload),
      });

      setProjects(projectsArr);
    } catch (err) {
      console.error("❌ Ошибка при загрузке проектов:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Неизвестная ошибка при загрузке проектов",
      );
      setProjects([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Загружаем проекты при монтировании
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  return {
    projects,
    isLoading,
    error,
    refetch: fetchProjects,
  };
}
