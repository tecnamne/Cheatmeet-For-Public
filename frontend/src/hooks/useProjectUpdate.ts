import { useState } from "react";
import { secureFetch } from "@/lib/secureFetch";

interface UpdateProjectData {
  vacancy_url?: string;
  vacancy_text?: string;
  job_title?: string;
  stage_id: string;
}

interface UseProjectUpdateReturn {
  updateProject: (
    projectId: string,
    data: UpdateProjectData,
  ) => Promise<boolean>;
  isUpdating: boolean;
  updateError: string | null;
}

export const useProjectUpdate = (): UseProjectUpdateReturn => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const updateProject = async (
    projectId: string,
    data: UpdateProjectData,
  ): Promise<boolean> => {
    setIsUpdating(true);
    setUpdateError(null);

    try {
      const response = await secureFetch(`/api/backend/projects/${projectId}`, {
        csrfScope: "projects",
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ detail: "Ошибка обновления проекта" }));
        throw new Error(errorData.detail || "Ошибка обновления проекта");
      }

      const result = await response.json();
      console.log("Проект успешно обновлен:", result);
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Неизвестная ошибка";
      setUpdateError(errorMessage);
      console.error("Ошибка обновления проекта:", error);
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    updateProject,
    isUpdating,
    updateError,
  };
};
