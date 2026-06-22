/**
 * Шапка детального просмотра интервью с информацией о сессии
 */

import React from "react";
import { Box, Typography, IconButton, Stack } from "@mui/material";
import { ArrowBack } from "@mui/icons-material";
import { type InterviewSession } from "../../types/profile";

interface InterviewDetailHeaderProps {
  session: InterviewSession;
  onClose: () => void;
}

export function InterviewDetailHeader({
  session,
  onClose,
}: InterviewDetailHeaderProps) {
  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        p: 2,
        borderBottom: "1px solid var(--color-border-muted)",
        backgroundColor: "var(--color-brand-card)",
      }}
    >
      <Stack direction="row" spacing={2} alignItems="center">
        <IconButton
          onClick={onClose}
          sx={{
            color: "rgba(148, 163, 184, 0.8)",
            "&:hover": {
              backgroundColor: "rgba(148, 163, 184, 0.1)",
              color: "var(--foreground)",
            },
          }}
          aria-label="Вернуться назад"
        >
          <ArrowBack />
        </IconButton>
        <Box>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontWeight: 700,
              fontSize: "1.125rem",
            }}
          >
            {session.position}
          </Typography>
          <Typography
            sx={{
              color: "var(--color-text-muted)",
              fontSize: "0.8125rem",
            }}
          >
            {session.createdAt.toLocaleDateString("ru-RU")}
            {session.duration && ` · ${session.duration} мин`}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}
