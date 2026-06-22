import React from "react";
import {
  Box,
  Stack,
  Typography,
  IconButton,
  Button,
  Badge,
} from "@mui/material";
import {
  ArrowBack,
  EditOutlined,
  DeleteOutline,
  Link as LinkIcon,
} from "@mui/icons-material";

interface ProjectHeaderProps {
  title: string;
  stageName: string;
  createdAt: string | null;
  linkedSessionsCount: number;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onShowLinkedSessions: () => void;
}

const ProjectHeader: React.FC<ProjectHeaderProps> = ({
  title,
  stageName,
  createdAt,
  linkedSessionsCount,
  onBack,
  onEdit,
  onDelete,
  onShowLinkedSessions,
}) => {
  const formatDate = (dateString: string | null): string => {
    if (!dateString) return "Не указано";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Не указано";
      return date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return "Не указано";
    }
  };

  return (
    <Stack
      direction={{ xs: "column", md: "row" }}
      justifyContent="space-between"
      alignItems={{ xs: "flex-start", md: "center" }}
      spacing={2}
      sx={{ mb: 3 }}
    >
      <Box>
        <Typography
          sx={{
            color: "var(--foreground)",
            fontWeight: 700,
            fontSize: "1.5rem",
            mb: 0.5,
          }}
        >
          {title}
        </Typography>
        <Typography
          sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
        >
          {stageName} • Создано {formatDate(createdAt)}
        </Typography>
      </Box>

      <Stack direction="row" spacing={1}>
        <IconButton
          onClick={onDelete}
          title="Удалить проект"
          sx={{
            backgroundColor: "var(--color-surface-ghost)",
            color: "var(--foreground)",
            border: "1px solid var(--color-border-muted)",
            width: 40,
            height: 40,
            "&:hover": {
              backgroundColor: "rgba(148, 163, 184, 0.1)",
              borderColor: "rgba(148, 163, 184, 0.4)",
            },
          }}
        >
          <DeleteOutline fontSize="small" />
        </IconButton>

        <IconButton
          onClick={onEdit}
          title="Редактировать проект"
          sx={{
            backgroundColor: "var(--color-surface-ghost)",
            color: "var(--foreground)",
            border: "1px solid var(--color-border-muted)",
            width: 40,
            height: 40,
            "&:hover": {
              backgroundColor: "rgba(148, 163, 184, 0.1)",
              borderColor: "rgba(148, 163, 184, 0.4)",
            },
          }}
        >
          <EditOutlined fontSize="small" />
        </IconButton>

        <Badge
          badgeContent={linkedSessionsCount}
          color="primary"
          sx={{
            "& .MuiBadge-badge": {
              backgroundColor: "var(--color-brand-primary)",
              color: "white",
              fontWeight: 600,
            },
          }}
        >
          <IconButton
            onClick={onShowLinkedSessions}
            title="Просмотр связанных интервью"
            sx={{
              backgroundColor: "var(--color-surface-ghost)",
              color: "var(--foreground)",
              border: "1px solid var(--color-border-muted)",
              width: 40,
              height: 40,
              "&:hover": {
                backgroundColor: "rgba(148, 163, 184, 0.1)",
                borderColor: "rgba(148, 163, 184, 0.4)",
              },
            }}
          >
            <LinkIcon fontSize="small" />
          </IconButton>
        </Badge>

        <Button
          onClick={onBack}
          startIcon={<ArrowBack fontSize="small" />}
          sx={{
            backgroundColor: "var(--color-brand-primary)",
            color: "white",
            px: 2,
            py: 1,
            borderRadius: "10px",
            textTransform: "none",
            fontWeight: 600,
            "&:hover": {
              backgroundColor: "var(--color-brand-primary)",
              opacity: 0.9,
            },
          }}
        >
          Назад к списку
        </Button>
      </Stack>
    </Stack>
  );
};

export default ProjectHeader;
