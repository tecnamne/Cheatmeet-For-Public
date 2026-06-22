import { useState, useCallback, useRef } from "react";
import { secureFetch } from "@/lib/secureFetch";

export interface ProjectStage {
  id: number | string;
  name: string;
  display_name: string;
  description: string | null;
  order_index: number;
}

interface StagesResponse {
  success: boolean;
  stages: ProjectStage[];
  total_count?: number;
  message?: string;
}

export function useProjectStages() {
  const [stages, setStages] = useState<ProjectStage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFetchingRef = useRef(false);
  const loadStages = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await secureFetch("/api/backend/projects/stages", {
        method: "GET",
        csrfScope: "projects.stages",
      });
      if (!res.ok) {
        throw new Error(
          res.status === 500 ? "Ошибка получения этапов" : "HTTP " + res.status,
        );
      }
      const raw = await res.json();
      const payload: StagesResponse = raw.data ? raw.data : raw;
      if (!payload.success)
        throw new Error(payload.message || "Ошибка ответа сервера");
      setStages(payload.stages || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Неизвестная ошибка этапов");
      setStages([]);
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, []);

  return { stages, loading, error, loadStages };
}
