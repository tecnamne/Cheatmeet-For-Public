import React from "react";
import {
  Box,
  Stack,
  Typography,
  Button,
  Skeleton,
} from "@mui/material";
import { ArrowBack, ErrorOutline, Refresh } from "@mui/icons-material";

interface LoadingStateProps {
  onBack: () => void;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ onBack }) => {
  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography
            sx={{ color: "white", fontSize: "1.5rem", fontWeight: 700, mb: 1 }}
          >
            Детали проекта
          </Typography>
          <Typography sx={{ color: "var(--foreground)" }}>
            Загрузка информации о проекте...
          </Typography>
        </Box>
        <Button
          onClick={onBack}
          startIcon={<ArrowBack />}
          sx={{
            backgroundColor: "#22c55e",
            color: "white",
            textTransform: "none",
            fontWeight: 500,
            px: 2.5,
            py: 1,
            borderRadius: "10px",
            "&:hover": {
              backgroundColor: "#16a34a",
            },
          }}
        >
          Назад к списку
        </Button>
      </Stack>

      <Box sx={{ flex: 1, overflowY: "auto", maxHeight: "85vh" }}>
        <Box
          sx={{
            backgroundColor: "var(--color-brand-card)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "16px",
            p: 3,
          }}
        >
          <Skeleton
            variant="text"
            width="75%"
            height={32}
            sx={{ bgcolor: "rgba(148, 163, 184, 0.1)", mb: 2 }}
          />
          <Skeleton
            variant="text"
            width="50%"
            height={24}
            sx={{ bgcolor: "rgba(148, 163, 184, 0.1)", mb: 1 }}
          />
          <Skeleton
            variant="text"
            width="66%"
            height={24}
            sx={{ bgcolor: "rgba(148, 163, 184, 0.1)" }}
          />
        </Box>
      </Box>
    </Box>
  );
};

interface ErrorStateProps {
  error: string;
  onBack: () => void;
  onRetry: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  error,
  onBack,
  onRetry,
}) => {
  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography
            sx={{ color: "white", fontSize: "1.5rem", fontWeight: 700, mb: 1 }}
          >
            Ошибка загрузки
          </Typography>
          <Typography sx={{ color: "var(--foreground)" }}>
            Не удалось загрузить информацию о проекте
          </Typography>
        </Box>
        <Button
          onClick={onBack}
          startIcon={<ArrowBack />}
          sx={{
            backgroundColor: "#22c55e",
            color: "white",
            textTransform: "none",
            fontWeight: 500,
            px: 2.5,
            py: 1,
            borderRadius: "10px",
            "&:hover": {
              backgroundColor: "#16a34a",
            },
          }}
        >
          Назад к списку
        </Button>
      </Stack>

      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          maxHeight: "85vh",
          textAlign: "center",
          py: 6,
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
          Ошибка загрузки
        </Typography>
        <Typography
          sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem", mb: 2 }}
        >
          {error}
        </Typography>
        <Button
          onClick={onRetry}
          startIcon={<Refresh />}
          sx={{
            backgroundColor: "var(--color-brand-primary)",
            color: "white",
            textTransform: "none",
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
      </Box>
    </Box>
  );
};

interface NotFoundStateProps {
  onBack: () => void;
}

export const NotFoundState: React.FC<NotFoundStateProps> = ({ onBack }) => {
  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography
            sx={{ color: "white", fontSize: "1.5rem", fontWeight: 700, mb: 1 }}
          >
            Проект не найден
          </Typography>
          <Typography sx={{ color: "var(--foreground)" }}>
            Запрашиваемый проект не существует
          </Typography>
        </Box>
        <Button
          onClick={onBack}
          startIcon={<ArrowBack />}
          sx={{
            backgroundColor: "#22c55e",
            color: "white",
            textTransform: "none",
            fontWeight: 500,
            px: 2.5,
            py: 1,
            borderRadius: "10px",
            "&:hover": {
              backgroundColor: "#16a34a",
            },
          }}
        >
          Назад к списку
        </Button>
      </Stack>
    </Box>
  );
};
