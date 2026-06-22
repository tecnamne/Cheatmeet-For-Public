import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Typography,
  Stack,
  Chip,
  Button,
  CircularProgress,
} from "@mui/material";
import {
  AccessTimeOutlined,
  CalendarToday,
  PlayArrowOutlined,
  CloseOutlined,
  LinkOutlined,
} from "@mui/icons-material";
import { type InterviewSession } from "../types/profile";

interface InterviewSessionCardProps {
  session: InterviewSession;
  onContinue?: (sessionId: string) => void;
  onComplete?: (sessionId: string) => void;
  isSelected?: boolean;
  onClick?: () => void;
  isLoading?: boolean;
  analytics?: {
    overallScore: number;
    responseQuality?: {
      clarity: number;
      completeness: number;
      relevance: number;
    };
  };
  onLinkedProjectClick?: (projectId: string) => void;
}

/**
 * Карточка сессии интервью - минималистичный дизайн в стиле ProjectCard
 */
const InterviewSessionCard: React.FC<InterviewSessionCardProps> = ({
  session,
  onContinue,
  onComplete,
  isSelected = false,
  onClick,
  isLoading = false,
  onLinkedProjectClick,
}) => {
  const router = useRouter();
  const isActive = session.status === "active";
  const isClickable = !isActive && onClick !== undefined;
  const linkedProject = session.linkedProject;

  const handleContinue = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onContinue) {
      onContinue(session.id);
    } else {
      router.push("/interview");
    }
  };

  const handleComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLoading) return;
    if (onComplete) {
      onComplete(session.id);
    }
  };

  const handleCardClick = () => {
    if (isClickable && onClick) {
      onClick();
    }
  };

  const formattedDate = useMemo(() => {
    try {
      return session.createdAt.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return "Неизвестная дата";
    }
  }, [session.createdAt]);

  return (
    <Box
      component="article"
      onClick={handleCardClick}
      sx={{
        backgroundColor: "var(--color-brand-card)",
        border: isSelected
          ? "2px solid var(--color-brand-primary)"
          : "1px solid var(--color-border-muted)",
        borderRadius: "16px",
        p: 3,
        display: "flex",
        flexDirection: "column",
        gap: 2,
        cursor: isClickable ? "pointer" : "default",
        transition: "all 0.2s ease",
        "&:hover": {
          borderColor: isClickable
            ? "var(--color-brand-primary)"
            : "var(--color-border-muted)",
          transform: isClickable ? "translateY(-2px)" : "none",
        },
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
        spacing={2}
      >
        <Box>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontWeight: 600,
              fontSize: "1.1rem",
              mb: 0.5,
            }}
          >
            {session.position || "Интервью без указания позиции"}
          </Typography>
          {linkedProject && (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                onLinkedProjectClick?.(linkedProject.projectId);
              }}
              variant="text"
              startIcon={<LinkOutlined sx={{ fontSize: 14 }} />}
              sx={{
                color: "var(--color-text-muted)",
                fontWeight: 500,
                textTransform: "none",
                padding: 0,
                minWidth: 0,
                "&:hover": {
                  backgroundColor: "transparent",
                  textDecoration: "underline",
                },
              }}
            >
              {linkedProject.projectTitle} · {linkedProject.stageName}
            </Button>
          )}
        </Box>
      </Stack>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        alignItems="flex-start"
        flexWrap="wrap"
      >
        {isActive && (
          <Chip
            icon={<AccessTimeOutlined sx={{ fontSize: 16 }} />}
            label={`Активна · ${session.remainingMinutes || 0} мин осталось`}
            sx={{
              backgroundColor:
                "color-mix(in srgb, rgb(239, 68, 68) 12%, transparent)",
              color: "var(--foreground)",
              border:
                "1px solid color-mix(in srgb, rgb(239, 68, 68) 30%, transparent)",
              fontWeight: 600,
              height: 32,
              "& .MuiChip-icon": {
                color: "inherit",
              },
            }}
          />
        )}
        {!isActive && session.duration !== undefined && (
          <Chip
            icon={<AccessTimeOutlined sx={{ fontSize: 16 }} />}
            label={`Длительность: ${session.duration} мин`}
            sx={{
              backgroundColor: "var(--color-surface-ghost)",
              color: "var(--color-text-muted)",
              border: "1px solid var(--color-border-muted)",
              fontWeight: 500,
              height: 32,
              "& .MuiChip-icon": {
                color: "inherit",
              },
            }}
          />
        )}
        <Chip
          icon={<CalendarToday sx={{ fontSize: 16 }} />}
          label={`Создано ${formattedDate}`}
          sx={{
            backgroundColor: "var(--color-surface-ghost)",
            color: "var(--color-text-muted)",
            border: "1px solid var(--color-border-muted)",
            fontWeight: 500,
            height: 32,
            "& .MuiChip-icon": {
              color: "inherit",
            },
          }}
        />
      </Stack>

      {isActive && (
        <Stack direction="row" spacing={1.5} sx={{ mt: 1 }}>
          <Button
            onClick={handleContinue}
            startIcon={<PlayArrowOutlined sx={{ fontSize: 16 }} />}
            sx={{
              backgroundColor: "var(--color-brand-primary)",
              color: "white",
              px: 2.5,
              py: 1,
              borderRadius: "8px",
              fontWeight: 600,
              textTransform: "none",
              flex: 1,
              "&:hover": {
                backgroundColor: "rgba(250, 54, 0, 0.8)",
              },
            }}
          >
            Продолжить
          </Button>
          <Button
            onClick={handleComplete}
            disabled={isLoading}
            startIcon={
              isLoading ? (
                <CircularProgress size={16} sx={{ color: "white" }} />
              ) : (
                <CloseOutlined sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              backgroundColor: "rgb(239, 68, 68)",
              color: "white",
              px: 2.5,
              py: 1,
              borderRadius: "8px",
              fontWeight: 600,
              textTransform: "none",
              flex: 1,
              opacity: isLoading ? 0.75 : 1,
              "&:hover": {
                backgroundColor: "rgb(220, 38, 38)",
              },
              "&:disabled": {
                backgroundColor: "rgb(239, 68, 68)",
                color: "white",
                opacity: 0.75,
              },
            }}
          >
            {isLoading ? "Завершение..." : "Завершить"}
          </Button>
        </Stack>
      )}
    </Box>
  );
};

export default React.memo(InterviewSessionCard);
