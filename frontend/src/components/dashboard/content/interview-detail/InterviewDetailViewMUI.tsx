/**
 * Главный контейнер детального просмотра интервью (MUI7)
 */

import React, { useState, useEffect } from "react";
import { Box, Typography } from "@mui/material";
import { ErrorOutline } from "@mui/icons-material";
import { InterviewDetailHeader } from "./InterviewDetailHeader";
import { InterviewSidebar } from "./InterviewSidebar";
import { InterviewTranscriptSection } from "./InterviewTranscriptSection";
import {
  type InterviewSession,
  type HistoryAnalysisResponse,
} from "../../types/profile";
import { trackEvent } from "@/lib/analytics";

interface InterviewDetailViewMUIProps {
  session: InterviewSession;
  historyData: HistoryAnalysisResponse | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
}

export function InterviewDetailViewMUI({
  session,
  historyData,
  isLoading,
  error,
  onClose,
}: InterviewDetailViewMUIProps) {
  // Флаги для предотвращения множественных отправок scroll событий
  const [scrollTracked, setScrollTracked] = useState({
    stats: false,
    improve: false,
    history: false,
    ai: false,
    aiDialog: false,
  });

  // Трекинг: просмотр детальной страницы прошлого интервью
  useEffect(() => {
    if (session && !error) {
      trackEvent("dash_past_interview_detail_viewed", {
        session_id: session.id,
      });
    } else if (error) {
      trackEvent("dash_past_interview_detail_open_failed", {
        session_id: session?.id || "unknown",
      });
    }
  }, [session, error]);

  // Отладочный лог для проверки структуры данных
  useEffect(() => {
    if (historyData) {
      console.log("📊 Полученные данные истории:", {
        interview_history_count: historyData.interview_history?.length || 0,
        ai_assistant_history_count:
          historyData.ai_assistant_history?.length || 0,
        interview_sample: historyData.interview_history?.slice(0, 3),
        ai_sample: historyData.ai_assistant_history?.slice(0, 2),
      });
    }
  }, [historyData]);

  // Трекинг: скролл секций
  const handleScrollTracking = (
    sectionName: "stats" | "improve" | "history" | "ai" | "aiDialog",
  ) => {
    if (!scrollTracked[sectionName]) {
      // Отправляем соответствующее событие
      if (sectionName === "stats") {
        trackEvent("dash_past_interview_stats_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "improve") {
        trackEvent("dash_past_interview_improve_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "history") {
        trackEvent("dash_past_interview_history_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "ai") {
        trackEvent("dash_past_interview_ai_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "aiDialog") {
        trackEvent("dash_past_interview_ai_dialog_scrolled", {
          session_id: session.id,
        });
      }

      setScrollTracked((prev) => ({ ...prev, [sectionName]: true }));
    }
  };

  // Обработка закрытия детального просмотра
  const handleClose = () => {
    trackEvent("dash_past_interview_detail_closed", {
      session_id: session.id,
    });
    onClose();
  };

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          backgroundColor: "var(--color-brand-card)",
          borderRadius: "16px",
          p: 4,
        }}
      >
        <InterviewDetailHeader session={session} onClose={onClose} />
        <Box
          sx={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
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
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Загрузка данных...
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  if (error) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          backgroundColor: "var(--color-brand-card)",
          borderRadius: "16px",
          p: 4,
        }}
      >
        <InterviewDetailHeader session={session} onClose={onClose} />
        <Box
          sx={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Box sx={{ textAlign: "center", maxWidth: 400 }}>
            <Box
              sx={{
                width: 64,
                height: 64,
                mx: "auto",
                mb: 3,
                borderRadius: "50%",
                backgroundColor: "rgba(248, 113, 113, 0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ErrorOutline sx={{ fontSize: 32, color: "#f87171" }} />
            </Box>
            <Typography
              sx={{
                color: "var(--foreground)",
                fontSize: "1.125rem",
                fontWeight: 600,
                mb: 1,
              }}
            >
              Не удалось загрузить данные
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              {error}
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 3rem)",
        backgroundColor: "var(--color-brand-card)",
        borderRadius: "16px",
        overflow: "hidden",
      }}
    >
      {/* Заголовок */}
      <InterviewDetailHeader session={session} onClose={handleClose} />

      {/* Основной контент - разделен на две колонки */}
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          overflow: "hidden",
        }}
      >
        {/* Боковая панель с аналитикой */}
        <InterviewSidebar
          analysis={historyData?.analysis || null}
          sessionId={session.id}
          onScrollTracking={handleScrollTracking}
        />

        {/* Транскрипт интервью */}
        <InterviewTranscriptSection
          historyData={historyData}
          sessionId={session.id}
          onScrollTracking={handleScrollTracking}
        />
      </Box>
    </Box>
  );
}
