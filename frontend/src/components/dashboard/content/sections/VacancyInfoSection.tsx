import React, { useState } from "react";
import {
  Box,
  Stack,
  Typography,
  IconButton,
  Button,
  Collapse,
  Link as MuiLink,
} from "@mui/material";
import { ExpandMore, WorkOutline, BoltOutlined } from "@mui/icons-material";
import { trackEvent } from "@/lib/analytics";

interface VacancyInfoSectionProps {
  vacancyUrl?: string | null;
  vacancyDescription?: string | null;
  onAdvanceStage?: () => void;
}

const VacancyInfoSection: React.FC<VacancyInfoSectionProps> = ({
  vacancyUrl,
  vacancyDescription,
  onAdvanceStage,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleToggle = () => {
    const newState = !isExpanded;
    trackEvent(
      newState
        ? "dash_my_interview_job_block_opened"
        : "dash_my_interview_job_block_closed",
    );
    setIsExpanded(newState);
  };

  const handleAdvanceStageClick = () => {
    trackEvent("dash_my_interview_next_stage_clicked");
    onAdvanceStage?.();
  };

  if (!vacancyUrl && !vacancyDescription) {
    return null;
  }

  return (
    <Box
      sx={{
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid var(--color-border-muted)",
        borderRadius: "16px",
        overflow: "hidden",
      }}
    >
      <Box sx={{ p: 2.5 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 40,
                height: 40,
                backgroundColor: "var(--color-surface-ghost)",
                border: "1px solid var(--color-border-muted)",
                borderRadius: "10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--color-brand-primary)",
              }}
            >
              <WorkOutline />
            </Box>
            <Box>
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontWeight: 600,
                  fontSize: "1.125rem",
                }}
              >
                Информация о вакансии
              </Typography>
              <Typography
                sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
              >
                Данные о позиции и требованиях
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1}>
            {onAdvanceStage && (
              <Button
                onClick={handleAdvanceStageClick}
                startIcon={<BoltOutlined />}
                size="small"
                sx={{
                  backgroundColor: "var(--color-brand-primary)",
                  color: "white",
                  px: 2,
                  py: 0.75,
                  borderRadius: "8px",
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: "0.875rem",
                  "&:hover": {
                    backgroundColor: "var(--color-brand-primary)",
                    opacity: 0.9,
                  },
                }}
              >
                Следующий этап
              </Button>
            )}
            <IconButton
              onClick={handleToggle}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? "Свернуть" : "Развернуть"}
              sx={{
                color: "var(--color-text-muted)",
                transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.2s ease",
                "&:hover": {
                  backgroundColor: "rgba(148, 163, 184, 0.05)",
                },
              }}
            >
              <ExpandMore />
            </IconButton>
          </Stack>
        </Stack>
      </Box>

      <Collapse in={isExpanded}>
        <Box
          sx={{
            px: 2.5,
            pb: 2.5,
            pt: 1,
            borderTop: "1px solid var(--color-border-muted)",
          }}
        >
          <Stack spacing={2}>
            {vacancyUrl && (
              <Box>
                <Typography
                  sx={{
                    color: "var(--color-text-muted)",
                    fontSize: "0.875rem",
                    mb: 0.5,
                  }}
                >
                  Ссылка на вакансию:
                </Typography>
                <MuiLink
                  href={vacancyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{
                    color: "var(--color-brand-primary)",
                    fontSize: "0.875rem",
                    wordBreak: "break-all",
                    textDecoration: "underline",
                    "&:hover": {
                      opacity: 0.8,
                    },
                  }}
                >
                  {vacancyUrl}
                </MuiLink>
              </Box>
            )}

            {vacancyDescription && (
              <Box>
                <Typography
                  sx={{
                    color: "var(--color-text-muted)",
                    fontSize: "0.875rem",
                    mb: 0.5,
                  }}
                >
                  Описание:
                </Typography>
                <Typography
                  sx={{
                    color: "var(--foreground)",
                    fontSize: "0.875rem",
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.6,
                  }}
                >
                  {vacancyDescription}
                </Typography>
              </Box>
            )}
          </Stack>
        </Box>
      </Collapse>
    </Box>
  );
};

export default VacancyInfoSection;
