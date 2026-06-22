"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Box, Typography, Button } from "@mui/material";
import { ErrorOutline } from "@mui/icons-material";
import { InterviewDetailViewMUI } from "../../../../components/dashboard/content/interview-detail";
import {
  type InterviewSession,
  type HistoryAnalysisResponse,
} from "../../../../components/dashboard/types/profile";
import { secureFetch } from "../../../../lib/secureFetch";

/**
 * Страница детального просмотра завершённого интервью
 */
const InterviewDetailPage: React.FC = () => {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.session_id as string;

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [historyData, setHistoryData] =
    useState<HistoryAnalysisResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setError("ID сессии не найден");
      setIsLoading(false);
      return;
    }

    const fetchSessionData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        console.log(`📊 Загрузка данных для сессии ${sessionId}`);

        // Загружаем только историю и анализ - как в оригинальном коде
        const historyResponse = await secureFetch(
          `/api/backend/session/${sessionId}/history-analysis`,
          {
            csrfScope: "session.history.analysis",
          },
        );

        if (!historyResponse.ok) {
          if (historyResponse.status === 404) {
            throw new Error("Данные анализа не найдены");
          }
          throw new Error(`HTTP ${historyResponse.status}`);
        }

        const responseWrapper = await historyResponse.json();
        console.log("✅ Получены данные истории и анализа:", responseWrapper);

        // Извлекаем данные из обёртки API
        const historyAnalysis: HistoryAnalysisResponse =
          responseWrapper.data || responseWrapper;
        console.log("🔍 Извлеченные данные анализа:", historyAnalysis);

        // Создаем объект сессии из доступных данных - как в оригинале
        const sessionInfo: InterviewSession = {
          id: sessionId,
          position: `Интервью #${sessionId}`, // Базовое название
          status: "completed",
          createdAt: new Date(), // Дата по умолчанию
          completedAt: new Date(),
        };

        setSession(sessionInfo);
        setHistoryData(historyAnalysis);
      } catch (err) {
        console.error("Ошибка загрузки данных сессии:", err);
        setError(err instanceof Error ? err.message : "Неизвестная ошибка");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSessionData();
  }, [sessionId]);

  const handleClose = () => {
    router.push("/dashboard");
  };

  if (isLoading) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          backgroundColor: "var(--color-brand-bg)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
        }}
      >
        <Box sx={{ textAlign: "center" }}>
          <Box
            sx={{
              width: 64,
              height: 64,
              mx: "auto",
              mb: 2,
              backgroundColor: "var(--color-brand-card)",
              border: "1px solid var(--color-border-muted)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                background:
                  "radial-gradient(circle at 30% 30%, rgba(250, 54, 0, 0.2), transparent 55%)",
                filter: "blur(18px)",
              }}
            />
            <Box
              component="img"
              src="/images/ai-interview-copilot-icon-star.svg"
              alt="AI Interview Copilot"
              sx={{
                width: 32,
                height: 32,
                position: "relative",
                zIndex: 10,
              }}
            />
          </Box>
          <Typography sx={{ color: "var(--color-text-muted)" }}>
            Загрузка интервью...
          </Typography>
        </Box>
      </Box>
    );
  }

  if (error || !session) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          backgroundColor: "var(--color-brand-bg)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
        }}
      >
        <Box sx={{ textAlign: "center", maxWidth: 400 }}>
          <Box
            sx={{
              width: 80,
              height: 80,
              mx: "auto",
              mb: 3,
              borderRadius: "50%",
              backgroundColor: "rgba(248, 113, 113, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ErrorOutline sx={{ fontSize: 48, color: "#f87171" }} />
          </Box>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontSize: "1.25rem",
              fontWeight: 700,
              mb: 1,
            }}
          >
            Интервью не найдено
          </Typography>
          <Typography
            sx={{
              color: "var(--color-text-muted)",
              fontSize: "0.875rem",
              mb: 3,
            }}
          >
            {error || "Сессия интервью не существует или была удалена"}
          </Typography>
          <Button
            onClick={() => router.push("/dashboard")}
            sx={{
              backgroundColor: "#22d3ee",
              color: "var(--color-brand-bg)",
              px: 3,
              py: 1.25,
              borderRadius: "10px",
              fontWeight: 600,
              textTransform: "none",
              "&:hover": {
                backgroundColor: "#06b6d4",
              },
            }}
          >
            Вернуться к дашборду
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "var(--color-brand-bg)",
        p: 3,
      }}
    >
      <InterviewDetailViewMUI
        session={session}
        historyData={historyData}
        isLoading={false}
        error={error}
        onClose={handleClose}
      />
    </Box>
  );
};

export default InterviewDetailPage;
