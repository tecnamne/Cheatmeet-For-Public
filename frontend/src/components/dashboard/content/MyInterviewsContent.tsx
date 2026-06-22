import React, { useState, useCallback } from "react";
import { Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import {
  AddOutlined,
  ErrorOutline,
  PlaylistAddOutlined,
} from "@mui/icons-material";
import { useProjects, UserProject } from "../../../hooks/useProjects";
import ProjectCard from "../interview/ProjectCard";
import ProjectCreateModal from "../interview/ProjectCreateModal";
import { useAnalytics } from "@/hooks/useAnalytics";

interface MyInterviewsContentProps {
  onProjectSelect?: (projectId: string | null) => void;
}

/**
 * Контент таба "Мои собеседования" - отображает активные проекты подготовки
 */
const MyInterviewsContent: React.FC<MyInterviewsContentProps> = ({
  onProjectSelect,
}) => {
  const { projects, isLoading, error, refetch } = useProjects();
  const [isCreateOpen, setCreateOpen] = useState(false);
  const { track } = useAnalytics();

  const handleProjectClick = (project: UserProject) => {
    // Трекаем клик по карточке проекта
    track("dash_my_interviews_item_clicked", {
      project_id: project.id,
    });

    if (onProjectSelect) {
      onProjectSelect(project.id);
    }
  };

  const handleNewInterviewClick = () => {
    // Трекаем клик по кнопке "Новое собеседование"
    track("dash_my_interviews_new_clicked", {
      button_id: "new_interview",
    });

    setCreateOpen(true);
  };

  const handleCreated = useCallback(
    async (projectId: string | null) => {
      await refetch();
      setCreateOpen(false);
      // Переходим к созданному проекту если есть ID
      if (projectId && onProjectSelect) {
        onProjectSelect(projectId);
      }
    },
    [refetch, onProjectSelect],
  );

  const handleRetry = () => {
    refetch();
  };

  const header = (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      justifyContent="space-between"
      spacing={2}
      alignItems={{ xs: "flex-start", sm: "center" }}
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
          Мои собеседования
        </Typography>
        <Typography sx={{ color: "var(--color-text-muted)" }}>
          Отслеживайте прогресс своих активных собеседований и заявок
        </Typography>
      </Box>
      <Button
        onClick={handleNewInterviewClick}
        startIcon={<AddOutlined />}
        sx={{
          backgroundColor: "var(--color-brand-primary)",
          color: "var(--foreground)",
          fontWeight: 700,
          borderRadius: "12px",
          px: 2.5,
          py: 1.25,
          textTransform: "none",
          "&:hover": {
            backgroundColor: "var(--color-brand-primary)",
          },
          transition: "all 0.16s ease",
        }}
      >
        Новое собеседование
      </Button>
    </Stack>
  );

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {header}
        <Stack spacing={2} sx={{ flex: 1, overflow: "auto", pb: 1 }}>
          {Array.from({ length: 4 }).map((_, idx) => (
            <Box
              key={idx}
              sx={{
                backgroundColor: "var(--color-brand-card)",
                border: "1px solid var(--color-border-muted)",
                borderRadius: "16px",
                p: 2.5,
              }}
            >
              <Skeleton variant="text" width="60%" height={28} />
              <Skeleton variant="text" width="40%" height={22} />
              <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                <Skeleton variant="rounded" width={120} height={28} />
                <Skeleton variant="rounded" width={180} height={24} />
              </Stack>
            </Box>
          ))}
        </Stack>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {header}
        <Box
          sx={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "var(--color-brand-card)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "16px",
            p: 4,
            textAlign: "center",
          }}
        >
          <Stack spacing={2} alignItems="center">
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                backgroundColor: "var(--color-surface-ghost)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <ErrorOutline
                sx={{ color: "var(--color-signal-error)", fontSize: 32 }}
              />
            </Box>
            <Typography sx={{ color: "var(--foreground)", fontWeight: 700 }}>
              Ошибка загрузки
            </Typography>
            <Typography sx={{ color: "var(--color-text-muted)" }}>
              {error}
            </Typography>
            <Button
              onClick={handleRetry}
              startIcon={<PlaylistAddOutlined />}
              sx={{
                backgroundColor: "var(--color-brand-primary)",
                color: "var(--foreground)",
                fontWeight: 700,
                borderRadius: "10px",
                px: 2.5,
                py: 1.1,
                textTransform: "none",
                "&:hover": {
                  backgroundColor: "var(--color-brand-primary)",
                },
              }}
            >
              Попробовать снова
            </Button>
          </Stack>
        </Box>
      </Box>
    );
  }

  const content =
    projects.length === 0 ? (
      <Box
        sx={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
          p: 4,
          textAlign: "center",
        }}
      >
        <Stack spacing={2} alignItems="center">
          <Box
            sx={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              backgroundColor: "var(--color-surface-ghost)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <AddOutlined
              sx={{ color: "var(--color-brand-primary)", fontSize: 32 }}
            />
          </Box>
          <Typography sx={{ color: "var(--foreground)", fontWeight: 700 }}>
            Нет активных собеседований
          </Typography>
          <Typography sx={{ color: "var(--color-text-muted)", maxWidth: 420 }}>
            Создайте новый проект подготовки к собеседованию, чтобы начать
            отслеживание прогресса.
          </Typography>
          <Button
            onClick={handleNewInterviewClick}
            startIcon={<AddOutlined />}
            sx={{
              backgroundColor: "var(--color-brand-primary)",
              color: "var(--foreground)",
              fontWeight: 700,
              borderRadius: "10px",
              px: 2.5,
              py: 1.1,
              textTransform: "none",
              "&:hover": {
                backgroundColor: "var(--color-brand-primary)",
              },
            }}
          >
            Новое собеседование
          </Button>
        </Stack>
      </Box>
    ) : (
      <Box sx={{ flex: 1, overflow: "auto", pb: 1 }}>
        <Stack spacing={2} sx={{ pt: 2 }}>
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onClick={handleProjectClick}
            />
          ))}
        </Stack>
      </Box>
    );

  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", height: "100%", gap: 2 }}
    >
      {header}
      {content}
      <ProjectCreateModal
        isOpen={isCreateOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />
    </Box>
  );
};

export default MyInterviewsContent;
