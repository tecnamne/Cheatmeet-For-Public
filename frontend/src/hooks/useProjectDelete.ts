import { useState } from "react";
import { secureFetch } from "@/lib/secureFetch";

interface DeleteProjectResponse {
  success: boolean;
  message: string;
}

interface DeleteProjectError {
  detail: string;
}

export const useProjectDelete = () => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deleteProject = async (projectId: string): Promise<boolean> => {
    setIsDeleting(true);
    setError(null);

    try {
      const response = await secureFetch(`/api/backend/projects/${projectId}`, {
        csrfScope: "projects",
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        if (response.status === 404) {
          setError("Проект не найден");
          return false;
        }

        const errorData: DeleteProjectError = await response.json();
        setError(errorData.detail || "Ошибка при удалении проекта");
        return false;
      }

      const data: DeleteProjectResponse = await response.json();

      if (!data.success) {
        setError("Ошибка при удалении проекта");
        return false;
      }

      return true;
    } catch (err) {
      console.error("Delete project error:", err);
      setError("Ошибка сети при удалении проекта");
      return false;
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    deleteProject,
    isDeleting,
    error,
  };
};
