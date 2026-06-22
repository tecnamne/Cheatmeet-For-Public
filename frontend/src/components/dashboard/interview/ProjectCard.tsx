import React, { useMemo } from "react";
import { Box, Stack, Typography, Chip } from "@mui/material";
import { Event, WorkOutline, Link as LinkIcon } from "@mui/icons-material";
import { UserProject } from "../../../hooks/useProjects";

interface ProjectCardProps {
  project: UserProject;
  onClick: (project: UserProject) => void;
}

/**
 * Карточка проекта подготовки к собеседованию
 */
const ProjectCard: React.FC<ProjectCardProps> = ({ project, onClick }) => {
  const formattedDate = useMemo(() => {
    try {
      const date = new Date(project.created_at);
      return date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return "Неизвестная дата";
    }
  }, [project.created_at]);

  return (
    <Box
      component="article"
      onClick={() => onClick(project)}
      sx={{
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid var(--color-border-muted)",
        borderRadius: "16px",
        p: 3,
        display: "flex",
        flexDirection: "column",
        gap: 2,
        cursor: "pointer",
        transition: "all 0.2s ease",
        "&:hover": {
          borderColor: "var(--color-brand-primary)",
          transform: "translateY(-2px)",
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
            {project.job_title}
          </Typography>
          <Typography
            sx={{ color: "var(--color-text-muted)", fontWeight: 500 }}
          >
            {project.company_name}
          </Typography>
        </Box>
        {project.has_linked_sessions && (
          <Chip
            icon={<LinkIcon sx={{ color: "inherit !important" }} />}
            label="Связано"
            size="small"
            sx={{
              backgroundColor: "var(--color-surface-ghost)",
              color: "var(--color-text-muted)",
              border: "1px solid var(--color-border-muted)",
              fontWeight: 600,
              height: 28,
            }}
          />
        )}
      </Stack>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        alignItems="flex-start"
      >
        <Chip
          icon={<WorkOutline sx={{ color: "inherit !important" }} />}
          label={project.stage_name}
          sx={{
            backgroundColor:
              "color-mix(in srgb, var(--color-brand-primary) 12%, transparent)",
            color: "var(--foreground)",
            border:
              "1px solid color-mix(in srgb, var(--color-brand-primary) 30%, transparent)",
            fontWeight: 600,
            height: 32,
          }}
        />
        <Chip
          icon={<Event sx={{ color: "inherit !important", fontSize: 18 }} />}
          label={`Создано ${formattedDate}`}
          sx={{
            backgroundColor: "var(--color-surface-ghost)",
            color: "var(--color-text-muted)",
            border: "1px solid var(--color-border-muted)",
            fontWeight: 500,
            height: 32,
          }}
        />
      </Stack>
    </Box>
  );
};

export default React.memo(ProjectCard);
