/**
 * Контент таба "Что улучшить" с рекомендациями и ошибками
 */

import React from "react";
import { Box, Typography, Stack } from "@mui/material";
import {
  ErrorOutline,
  LightbulbOutlined,
  CheckCircleOutline,
} from "@mui/icons-material";
import { type HistoryAnalysisResponse } from "../../types/profile";

interface ImprovementsTabContentProps {
  analysis: HistoryAnalysisResponse["analysis"];
}

export function ImprovementsTabContent({
  analysis,
}: ImprovementsTabContentProps) {
  if (!analysis) {
    return (
      <Box
        sx={{ textAlign: "center", py: 10, color: "var(--color-text-muted)" }}
      >
        Данные недоступны
      </Box>
    );
  }

  const hasErrors = analysis.errors && analysis.errors.length > 0;
  const hasTips = analysis.tips && analysis.tips.length > 0;
  const hasStrengths = analysis.strengths && analysis.strengths.length > 0;

  if (!hasErrors && !hasTips && !hasStrengths) {
    return (
      <Box
        sx={{ textAlign: "center", py: 10, color: "var(--color-text-muted)" }}
      >
        Нет данных для отображения
      </Box>
    );
  }

  return (
    <Stack spacing={3}>
      {/* Ошибки */}
      {hasErrors && (
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
            <ErrorOutline sx={{ fontSize: 20, color: "#f87171" }} />
            <Typography
              sx={{
                color: "#f87171",
                fontWeight: 600,
                fontSize: "1rem",
              }}
            >
              Основные ошибки
            </Typography>
          </Stack>
          <Stack spacing={1.5}>
            {analysis.errors.map((error, index) => (
              <Box
                key={index}
                sx={{
                  backgroundColor: "rgba(248, 113, 113, 0.1)",
                  border: "1px solid rgba(248, 113, 113, 0.2)",
                  borderRadius: "10px",
                  p: 2,
                }}
              >
                <Typography
                  sx={{ color: "#fca5a5", fontSize: "0.875rem", mb: 0.5 }}
                >
                  {error.text}
                </Typography>
                <Typography
                  sx={{
                    color: "rgba(248, 113, 113, 0.7)",
                    fontSize: "0.75rem",
                  }}
                >
                  {error.reason}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      {/* Рекомендации */}
      {hasTips && (
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
            <LightbulbOutlined sx={{ fontSize: 20, color: "#fbbf24" }} />
            <Typography
              sx={{
                color: "#fbbf24",
                fontWeight: 600,
                fontSize: "1rem",
              }}
            >
              Рекомендации
            </Typography>
          </Stack>
          <Stack spacing={1.5}>
            {analysis.tips.map((tip, index) => (
              <Box
                key={index}
                sx={{
                  backgroundColor: "rgba(251, 191, 36, 0.1)",
                  border: "1px solid rgba(251, 191, 36, 0.2)",
                  borderRadius: "10px",
                  p: 2,
                }}
              >
                <Typography
                  sx={{ color: "#fde047", fontSize: "0.875rem", mb: 0.5 }}
                >
                  {tip.text}
                </Typography>
                <Typography
                  sx={{ color: "rgba(251, 191, 36, 0.7)", fontSize: "0.75rem" }}
                >
                  {tip.reason}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      {/* Сильные стороны */}
      {hasStrengths && (
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
            <CheckCircleOutline sx={{ fontSize: 20, color: "#4ade80" }} />
            <Typography
              sx={{
                color: "#4ade80",
                fontWeight: 600,
                fontSize: "1rem",
              }}
            >
              Сильные стороны
            </Typography>
          </Stack>
          <Stack spacing={1.5}>
            {analysis.strengths.map((strength, index) => (
              <Box
                key={index}
                sx={{
                  backgroundColor: "rgba(74, 222, 128, 0.1)",
                  border: "1px solid rgba(74, 222, 128, 0.2)",
                  borderRadius: "10px",
                  p: 2,
                }}
              >
                <Typography
                  sx={{ color: "#86efac", fontSize: "0.875rem", mb: 0.5 }}
                >
                  {strength.text}
                </Typography>
                <Typography
                  sx={{ color: "rgba(74, 222, 128, 0.7)", fontSize: "0.75rem" }}
                >
                  {strength.reason}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
