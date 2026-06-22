import { useState } from "react";
import { secureFetch } from "@/lib/secureFetch";
import { ProjectDetail } from "./useProjects";

interface AdvanceStageRequest {
  stage_id: string;
}

interface AdvanceStageError {
  detail: string;
}

export const useProjectAdvanceStage = () => {
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const advanceStage = async (
    projectId: string,
    stageId: string,
  ): Promise<ProjectDetail | null> => {
    setIsAdvancing(true);
    setError(null);

    try {
      const requestBody: AdvanceStageRequest = {
        stage_id: stageId,
      };

      const response = await secureFetch(
        `/api/backend/projects/${projectId}/advance-stage`,
        {
          csrfScope: "projects",
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        },
      );

      if (!response.ok) {
        const errorData: AdvanceStageError = await response.json();

        if (response.status === 404) {
          setError("Проект не найден");
          return null;
        }

        if (response.status === 400) {
          if (errorData.detail?.includes("не найден")) {
            setError("Указанный этап интервью не найден");
          } else if (errorData.detail?.includes("уже находится")) {
            setError("Проект уже находится на указанном этапе");
          } else {
            setError(
              errorData.detail || "Ошибка при переходе на следующий этап",
            );
          }
          return null;
        }

        setError(errorData.detail || "Ошибка при переходе на следующий этап");
        return null;
      }

      const data: ProjectDetail = await response.json();
      return data;
    } catch (err) {
      console.error("Advance stage error:", err);
      setError("Ошибка сети при переходе на следующий этап");
      return null;
    } finally {
      setIsAdvancing(false);
    }
  };

  return {
    advanceStage,
    isAdvancing,
    error,
  };
};
