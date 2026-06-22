"use client";

import React, { useState, useEffect } from "react";
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
  CircularProgress,
} from "@mui/material";
import {
  CloseOutlined,
  LinkOutlined,
  CalendarToday,
  FiberManualRecord,
} from "@mui/icons-material";
import { useProjects } from "@/hooks/useProjects";
import { linkSessionToProject } from "@/services/profileApi";
import { trackEvent } from "@/lib/analytics";

interface LinkProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: number | string;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

/**
 * Модальное окно для связывания сессии интервью с проектом подготовки
 * Загружает список проектов через useProjects и вызывает linkSessionToProject при выборе
 */
const LinkProjectModal: React.FC<LinkProjectModalProps> = ({
  isOpen,
  onClose,
  sessionId,
  onSuccess,
  onError,
}) => {
  const {
    projects,
    isLoading: projectsLoading,
    refetch: loadProjects,
  } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [isLinking, setIsLinking] = useState(false);

  // Трекинг: открытие модала связывания с проектом
  useEffect(() => {
    if (isOpen) {
      trackEvent("dash_past_interview_link_project_modal_opened", {
        session_id: sessionId.toString(),
      });
    }
  }, [isOpen, sessionId]);

  // Загружаем проекты и сбрасываем выбор при открытии модала
  useEffect(() => {
    if (isOpen) {
      setSelectedProjectId(null);
      loadProjects();
    }
  }, [isOpen, loadProjects]);

  // Обработчик клика по проекту
  const handleProjectClick = async (projectId: string) => {
    // Трекинг: выбор проекта для связывания
    trackEvent("dash_past_interview_link_project_project_clicked", {
      session_id: sessionId.toString(),
      project_id: projectId,
    });

    setIsLinking(true);
    setSelectedProjectId(projectId);

    try {
      const response = await linkSessionToProject(
        Number(sessionId),
        Number(projectId),
      );

      // Успешное связывание
      onSuccess(response.message || "Сессия успешно связана с проектом");
      onClose();
    } catch (error) {
      console.error("Ошибка связывания сессии с проектом:", error);
      onError(
        error instanceof Error
          ? error.message
          : "Ошибка связывания сессии с проектом",
      );
    } finally {
      setIsLinking(false);
    }
  };

  const handleClose = () => {
    if (isLinking) return;
    // Трекинг: закрытие модала связывания
    trackEvent("dash_past_interview_link_project_modal_closed");
    onClose();
  };

  // Форматирование даты
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      fullWidth
      maxWidth="md"
      PaperProps={{
        sx: {
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
          maxHeight: "80vh",
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pr: 1,
          pb: 2,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 40,
              height: 40,
              backgroundColor: "rgba(34, 211, 238, 0.1)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LinkOutlined sx={{ fontSize: 20, color: "#22d3ee" }} />
          </Box>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontWeight: 600,
              fontSize: "1.125rem",
            }}
          >
            Связать с проектом
          </Typography>
        </Stack>
        <IconButton
          onClick={handleClose}
          disabled={isLinking}
          sx={{ color: "rgba(148, 163, 184, 0.8)" }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 3, pt: 0 }}>
        <Typography
          sx={{ color: "var(--color-text-muted)", fontSize: "1rem", mb: 3 }}
        >
          Выберите проект подготовки для связывания с этой сессией интервью:
        </Typography>

        {/* Состояния загрузки/ошибки */}
        {projectsLoading && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              py: 6,
            }}
          >
            <CircularProgress size={32} sx={{ color: "#22d3ee" }} />
            <Typography sx={{ ml: 2, color: "var(--color-text-muted)" }}>
              Загрузка проектов...
            </Typography>
          </Box>
        )}

        {!projectsLoading && projects.length === 0 && (
          <Box sx={{ textAlign: "center", py: 6 }}>
            <Box
              sx={{
                width: 96,
                height: 96,
                mx: "auto",
                mb: 3,
                backgroundColor: "var(--color-surface-ghost)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LinkOutlined
                sx={{ fontSize: 40, color: "var(--color-text-muted)" }}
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
              У вас пока нет проектов подготовки
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Создайте проект во вкладке &quot;Мои собеседования&quot;
            </Typography>
          </Box>
        )}

        {/* Список проектов */}
        {!projectsLoading && projects.length > 0 && (
          <Stack spacing={2}>
            {projects.map((project) => (
              <Box
                key={project.id}
                onClick={() => !isLinking && handleProjectClick(project.id)}
                sx={{
                  position: "relative",
                  backgroundColor: "var(--color-surface-ghost)",
                  border: "1px solid var(--color-border-muted)",
                  borderRadius: "12px",
                  p: 2.5,
                  cursor: isLinking ? "not-allowed" : "pointer",
                  opacity:
                    isLinking && selectedProjectId !== project.id ? 0.5 : 1,
                  transition: "all 0.2s ease",
                  "&:hover": !isLinking
                    ? {
                        borderColor: "#22d3ee",
                        backgroundColor: "rgba(34, 211, 238, 0.05)",
                      }
                    : {},
                }}
              >
                <Stack direction="row" spacing={2} alignItems="flex-start">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      sx={{
                        color: "var(--foreground)",
                        fontWeight: 600,
                        fontSize: "1rem",
                        mb: 0.5,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        transition: "color 0.2s ease",
                        ...(isLinking
                          ? {}
                          : {
                              "&:hover": { color: "#22d3ee" },
                            }),
                      }}
                    >
                      {project.job_title}
                    </Typography>

                    {project.company_name && (
                      <Typography
                        sx={{
                          color: "var(--color-text-muted)",
                          fontSize: "0.875rem",
                          mb: 1.5,
                        }}
                      >
                        {project.company_name}
                      </Typography>
                    )}

                    <Stack
                      direction="row"
                      spacing={2.5}
                      flexWrap="wrap"
                      sx={{
                        fontSize: "0.75rem",
                        color: "var(--color-text-muted)",
                      }}
                    >
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <CalendarToday sx={{ fontSize: 14 }} />
                        <span>{formatDate(project.created_at)}</span>
                      </Stack>

                      {project.stage_name && (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          alignItems="center"
                        >
                          <FiberManualRecord
                            sx={{ fontSize: 8, color: "#22c55e" }}
                          />
                          <span>{project.stage_name}</span>
                        </Stack>
                      )}
                    </Stack>
                  </Box>

                  {isLinking && selectedProjectId === project.id && (
                    <Box sx={{ flexShrink: 0 }}>
                      <CircularProgress size={20} sx={{ color: "#22d3ee" }} />
                    </Box>
                  )}
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default LinkProjectModal;
