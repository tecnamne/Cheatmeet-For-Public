/**
 * Контент таба "Статистика" с анализом интервью
 */

import React from "react";
import { Box, Typography, Stack, LinearProgress } from "@mui/material";
import { type HistoryAnalysisResponse } from "../../types/profile";

interface AnalyticsTabContentProps {
  analysis: HistoryAnalysisResponse["analysis"];
}

export function AnalyticsTabContent({ analysis }: AnalyticsTabContentProps) {
  if (!analysis) {
    return (
      <Box
        sx={{ textAlign: "center", py: 10, color: "var(--color-text-muted)" }}
      >
        Данные недоступны
      </Box>
    );
  }

  return (
    <Stack spacing={3}>
      {/* Общие показатели */}
      <Box
        sx={{
          backgroundColor: "rgba(148, 163, 184, 0.05)",
          borderRadius: "12px",
          p: 3,
          border: "1px solid var(--color-border-muted)",
        }}
      >
        <Typography
          sx={{
            color: "var(--foreground)",
            fontWeight: 600,
            fontSize: "1rem",
            mb: 3,
          }}
        >
          Общие показатели
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: 3,
          }}
        >
          <Box sx={{ textAlign: "center" }}>
            <Typography
              sx={{
                fontSize: "2rem",
                fontWeight: 700,
                color: "var(--color-brand-primary)",
              }}
            >
              {analysis.overall_score}%
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Общий балл
            </Typography>
          </Box>
          <Box sx={{ textAlign: "center" }}>
            <Typography
              sx={{
                fontSize: "2rem",
                fontWeight: 700,
                color: "#4ade80",
              }}
            >
              {analysis.correct_answers}/{analysis.total_questions}
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Правильных ответов
            </Typography>
          </Box>
          <Box sx={{ textAlign: "center" }}>
            <Typography
              sx={{
                fontSize: "2rem",
                fontWeight: 700,
                color: "#3b82f6",
              }}
            >
              {analysis.technical_skills_score}%
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Технические навыки
            </Typography>
          </Box>
          <Box sx={{ textAlign: "center" }}>
            <Typography
              sx={{
                fontSize: "2rem",
                fontWeight: 700,
                color: "#a78bfa",
              }}
            >
              {analysis.personal_skills_score}%
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Личные качества
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Качество ответов */}
      <Box
        sx={{
          backgroundColor: "rgba(148, 163, 184, 0.05)",
          borderRadius: "12px",
          p: 3,
          border: "1px solid var(--color-border-muted)",
        }}
      >
        <Typography
          sx={{
            color: "var(--foreground)",
            fontWeight: 600,
            fontSize: "1rem",
            mb: 3,
          }}
        >
          Качество ответов
        </Typography>
        <Stack spacing={2.5}>
          {/* Конкретность */}
          <Box>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
              }}
            >
              <Typography
                sx={{ color: "var(--foreground)", fontSize: "0.875rem" }}
              >
                Конкретность
              </Typography>
              <Typography
                sx={{ color: "var(--color-brand-primary)", fontWeight: 600 }}
              >
                {analysis.quality_concrete.score}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={analysis.quality_concrete.score}
              sx={{
                height: 8,
                borderRadius: 4,
                backgroundColor: "rgba(148, 163, 184, 0.2)",
                "& .MuiLinearProgress-bar": {
                  backgroundColor: "var(--color-brand-primary)",
                  borderRadius: 4,
                },
              }}
            />
            <Typography
              sx={{
                color: "var(--color-text-muted)",
                fontSize: "0.75rem",
                mt: 0.5,
              }}
            >
              {analysis.quality_concrete.reason}
            </Typography>
          </Box>

          {/* Полнота */}
          <Box>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
              }}
            >
              <Typography
                sx={{ color: "var(--foreground)", fontSize: "0.875rem" }}
              >
                Полнота
              </Typography>
              <Typography sx={{ color: "#4ade80", fontWeight: 600 }}>
                {analysis.quality_completeness.score}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={analysis.quality_completeness.score}
              sx={{
                height: 8,
                borderRadius: 4,
                backgroundColor: "rgba(148, 163, 184, 0.2)",
                "& .MuiLinearProgress-bar": {
                  backgroundColor: "#4ade80",
                  borderRadius: 4,
                },
              }}
            />
            <Typography
              sx={{
                color: "var(--color-text-muted)",
                fontSize: "0.75rem",
                mt: 0.5,
              }}
            >
              {analysis.quality_completeness.reason}
            </Typography>
          </Box>

          {/* Релевантность */}
          <Box>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
              }}
            >
              <Typography
                sx={{ color: "var(--foreground)", fontSize: "0.875rem" }}
              >
                Релевантность
              </Typography>
              <Typography sx={{ color: "#3b82f6", fontWeight: 600 }}>
                {analysis.quality_relevance.score}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={analysis.quality_relevance.score}
              sx={{
                height: 8,
                borderRadius: 4,
                backgroundColor: "rgba(148, 163, 184, 0.2)",
                "& .MuiLinearProgress-bar": {
                  backgroundColor: "#3b82f6",
                  borderRadius: 4,
                },
              }}
            />
            <Typography
              sx={{
                color: "var(--color-text-muted)",
                fontSize: "0.75rem",
                mt: 0.5,
              }}
            >
              {analysis.quality_relevance.reason}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Stack>
  );
}
