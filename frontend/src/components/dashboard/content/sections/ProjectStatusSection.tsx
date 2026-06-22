import React from "react";
import {
  Box,
  Stack,
  Typography,
  Button,
  CircularProgress,
} from "@mui/material";
import { ErrorOutline, Refresh } from "@mui/icons-material";

interface ProjectStatusSectionProps {
  generationStatus: "pending" | "in_progress" | "failed" | "completed" | null;
  onRetry?: () => void;
}

const ProjectStatusSection: React.FC<ProjectStatusSectionProps> = ({
  generationStatus,
  onRetry,
}) => {
  if (generationStatus === "in_progress") {
    return (
      <Box
        sx={{
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid rgba(34, 197, 94, 0.2)",
          borderRadius: "16px",
          p: 2.5,
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          alignItems={{ xs: "flex-start", md: "center" }}
        >
          <Box
            sx={{
              width: 56,
              height: 56,
              backgroundColor: "var(--color-surface-ghost)",
              border: "1px solid rgba(34, 197, 94, 0.3)",
              borderRadius: "12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CircularProgress size={24} sx={{ color: "#22c55e" }} />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography
              sx={{
                color: "white",
                fontSize: "1rem",
                fontWeight: 600,
                mb: 0.5,
              }}
            >
              Готовим индивидуальный план
            </Typography>
            <Typography
              sx={{
                color: "var(--foreground)",
                fontSize: "0.875rem",
                lineHeight: 1.5,
              }}
            >
              Сейчас идёт генерация плана подготовки к собеседованию. Обновите
              карточку в течение 30 секунд, чтобы увидеть результат.
            </Typography>
          </Box>
          {onRetry && (
            <Button
              onClick={onRetry}
              startIcon={<Refresh />}
              sx={{
                backgroundColor: "var(--color-brand-primary)",
                color: "white",
                textTransform: "none",
                fontSize: "0.875rem",
                fontWeight: 500,
                px: 2,
                py: 1,
                borderRadius: "10px",
                "&:hover": {
                  backgroundColor: "#e53000",
                },
              }}
            >
              Обновить карточку
            </Button>
          )}
        </Stack>
      </Box>
    );
  }

  if (generationStatus === "pending") {
    return (
      <Box
        sx={{
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
          p: 6,
          textAlign: "center",
        }}
      >
        <Box
          sx={{
            width: 64,
            height: 64,
            mx: "auto",
            mb: 2,
            backgroundColor: "var(--color-surface-ghost)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CircularProgress
            size={32}
            sx={{ color: "rgba(34, 197, 94, 0.4)" }}
          />
        </Box>
        <Typography
          sx={{
            color: "var(--foreground)",
            fontSize: "1.125rem",
            fontWeight: 500,
            mb: 1,
          }}
        >
          Вопросы еще генерируются
        </Typography>
        <Typography
          sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
        >
          Подготовка может занять некоторое время. Попробуйте обновить страницу
          позже.
        </Typography>
      </Box>
    );
  }

  if (generationStatus === "failed") {
    return (
      <Box
        sx={{
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
          p: 6,
          textAlign: "center",
        }}
      >
        <Box
          sx={{
            width: 64,
            height: 64,
            mx: "auto",
            mb: 2,
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ErrorOutline sx={{ fontSize: 32, color: "#ef4444" }} />
        </Box>
        <Typography
          sx={{
            color: "#fca5a5",
            fontSize: "1.125rem",
            fontWeight: 500,
            mb: 1,
          }}
        >
          Ошибка генерации вопросов
        </Typography>
        <Typography
          sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem", mb: 2 }}
        >
          Попробуйте создать проект заново или обратитесь в поддержку
        </Typography>
        {onRetry && (
          <Button
            onClick={onRetry}
            sx={{
              backgroundColor: "var(--color-brand-primary)",
              color: "white",
              textTransform: "none",
              fontSize: "0.875rem",
              fontWeight: 500,
              px: 2.5,
              py: 1,
              borderRadius: "10px",
              "&:hover": {
                backgroundColor: "#e53000",
              },
            }}
          >
            Попробовать снова
          </Button>
        )}
      </Box>
    );
  }

  return null;
};

export default ProjectStatusSection;
