import { useState, useCallback } from "react";
import { secureFetch } from "@/lib/secureFetch";

export interface CreateProjectPayload {
  vacancy_url?: string;
  vacancy_text?: string;
  job_title?: string;
  company_name?: string;
  stage_id: string;
}

interface CreateResult {
  success?: boolean;
  project_id?: string | number;
  projectId?: string | number;
  id?: string | number;
  data?: Record<string, unknown>;
  project?: Record<string, unknown>;
  error?: string;
  message?: string;
}

const normalizeProjectId = (value: unknown): string | null => {
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  return null;
};

const extractProjectId = (payload: Record<string, unknown>): string | null => {
  const directId = normalizeProjectId(
    payload.project_id ?? payload.projectId ?? payload.id,
  );
  if (directId) {
    return directId;
  }

  const nestedProject =
    typeof payload.project === "object" && payload.project !== null
      ? (payload.project as Record<string, unknown>)
      : null;

  if (nestedProject) {
    return normalizeProjectId(
      nestedProject.project_id ?? nestedProject.projectId ?? nestedProject.id,
    );
  }

  return null;
};

export function useCreateProject() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);

  const createProject = useCallback(async (payload: CreateProjectPayload) => {
    setLoading(true);
    setError(null);
    setProjectId(null);
    try {
      if (!payload.stage_id) throw new Error("Не выбран этап");
      if (!payload.vacancy_url && !payload.vacancy_text)
        throw new Error("Нужно заполнить URL или текст вакансии");

      const res = await secureFetch("/api/backend/projects", {
        csrfScope: "projects",
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        type ErrShape = { error?: string; detail?: string; message?: string };
        const data: ErrShape = await res.json().catch(() => ({}) as ErrShape);
        throw new Error(
          data.error ||
            data.detail ||
            data.message ||
            "Ошибка создания проекта",
        );
      }

      const data = (await res.json().catch(() => ({}))) as CreateResult;
      const payloadData =
        data.data && typeof data.data === "object" ? data.data : data;

      const successFlag =
        typeof data.success === "boolean"
          ? data.success
          : typeof (payloadData as CreateResult).success === "boolean"
            ? (payloadData as CreateResult).success
            : res.ok;

      if (!successFlag) {
        const message =
          (typeof data.error === "string" && data.error) ||
          (typeof data.message === "string" && data.message) ||
          (typeof (payloadData as CreateResult).error === "string" &&
            (payloadData as CreateResult).error) ||
          (typeof (payloadData as CreateResult).message === "string" &&
            (payloadData as CreateResult).message) ||
          "Не удалось создать проект";

        throw new Error(message);
      }

      const normalizedId = extractProjectId(payloadData as Record<string, unknown>);
      if (!normalizedId) {
        throw new Error("Ответ сервера не содержит id проекта");
      }

      setProjectId(normalizedId);
      return normalizedId;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Неизвестная ошибка");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { createProject, loading, error, projectId };
}
