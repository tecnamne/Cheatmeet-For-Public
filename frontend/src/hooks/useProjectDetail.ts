import { useState, useCallback } from "react";
import { secureFetch } from "@/lib/secureFetch";
import type { ProjectDetail } from "./useProjects";

export interface UseProjectDetailReturn {
  project: ProjectDetail | null;
  isLoading: boolean;
  error: string | null;
  fetchProject: (projectId: string) => Promise<void>;
}

/**
 * Хук для получения детальной информации о проекте
 */
export function useProjectDetail(): UseProjectDetailReturn {
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProject = useCallback(async (projectId: string) => {
    try {
      setIsLoading(true);
      setError(null);

      console.log(`[useProjectDetail] Fetching project ${projectId}...`);

      const response = await secureFetch(`/api/backend/projects/${projectId}`, {
        csrfScope: "projects",
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      console.log(
        `[useProjectDetail] Response status: ${response.status} ${response.statusText}`,
      );

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ detail: "Ошибка сервера" }));
        console.error(`[useProjectDetail] Error response:`, errorData);
        throw new Error(errorData.detail || `HTTP ${response.status}`);
      }

      const responseData = await response.json();
      console.log(`[useProjectDetail] Raw response:`, responseData);

      // API возвращает данные в обертке с полем data
      const projectData: ProjectDetail = responseData.success
        ? responseData.data
        : responseData;
      console.log(`[useProjectDetail] Processed project data:`, projectData);

      setProject(projectData);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Неизвестная ошибка";
      console.error(
        `[useProjectDetail] Error fetching project ${projectId}:`,
        err,
      );
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    project,
    isLoading,
    error,
    fetchProject,
  };
}
