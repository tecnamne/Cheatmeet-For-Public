"use client";

import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogActions,
  IconButton,
  Stack,
  Typography,
  MenuItem,
  TextField,
  CircularProgress,
} from "@mui/material";
import {
  CloseOutlined,
  BoltOutlined,
  FiberManualRecord,
} from "@mui/icons-material";
import { useProjectStages } from "../../../hooks/useProjectStages";
import { trackEvent } from "@/lib/analytics";

interface StageSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (stageId: string) => void;
  isAdvancing: boolean;
  currentStageName: string;
}

const INPUT_BASE_SX = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "var(--color-brand-input)",
    color: "var(--foreground)",
    borderRadius: "10px",
    "& fieldset": {
      borderColor: "rgba(148, 163, 184, 0.3)",
    },
    "&:hover fieldset": {
      borderColor: "rgba(148, 163, 184, 0.5)",
    },
    "&.Mui-focused fieldset": {
      borderColor: "rgba(148, 163, 184, 0.7)",
      borderWidth: "1px",
    },
  },
  "& .MuiInputLabel-root": {
    color: "rgba(148, 163, 184, 0.8)",
    "&.Mui-focused": {
      color: "rgba(148, 163, 184, 0.9)",
    },
  },
};

const StageSelectionModal: React.FC<StageSelectionModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isAdvancing,
  currentStageName,
}) => {
  const { stages, loading: stagesLoading, loadStages } = useProjectStages();
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);

  // Трекинг: открытие модала выбора этапа
  useEffect(() => {
    if (isOpen) {
      trackEvent("dash_my_interview_next_stage_modal_opened");
    }
  }, [isOpen]);

  // Загружаем этапы и сбрасываем выбор при открытии модала
  useEffect(() => {
    if (isOpen) {
      setSelectedStageId(null);
      loadStages();
    }
  }, [isOpen, loadStages]);

  const handleConfirm = () => {
    if (selectedStageId) {
      // Трекинг: подтверждение перехода на следующий этап
      trackEvent("dash_my_interview_next_stage_proceed_clicked");
      onConfirm(selectedStageId);
    }
  };

  const handleCancel = () => {
    // Трекинг: отмена выбора этапа
    trackEvent("dash_my_interview_next_stage_cancel_clicked");
    onClose();
  };

  const handleStageSelect = (stageId: string) => {
    // Трекинг: выбор этапа из списка
    trackEvent("dash_my_interview_next_stage_selected");
    setSelectedStageId(stageId);
  };

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{
        sx: {
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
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
              backgroundColor: "rgba(59, 130, 246, 0.1)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BoltOutlined sx={{ fontSize: 20, color: "#3b82f6" }} />
          </Box>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontWeight: 600,
              fontSize: "1.125rem",
            }}
          >
            Следующий этап
          </Typography>
        </Stack>
        <IconButton
          onClick={onClose}
          sx={{ color: "rgba(148, 163, 184, 0.8)" }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 3, pt: 0 }}>
        <Typography
          sx={{ color: "var(--color-text-muted)", fontSize: "1rem", mb: 3 }}
        >
          Выберите этап интервью для перехода:
        </Typography>

        <Box
          sx={{
            backgroundColor: "var(--color-surface-ghost)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "12px",
            p: 2.5,
            mb: 3,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <FiberManualRecord
              sx={{ fontSize: 12, color: "#22c55e", flexShrink: 0 }}
            />
            <Box>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  color: "var(--color-text-muted)",
                  mb: 0.25,
                }}
              >
                Текущий этап проекта
              </Typography>
              <Typography
                sx={{
                  fontSize: "1.125rem",
                  fontWeight: 600,
                  color: "var(--foreground)",
                }}
              >
                {currentStageName}
              </Typography>
            </Box>
          </Stack>
        </Box>

        <Box sx={{ mb: 2 }}>
          {stagesLoading ? (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                py: 3,
              }}
            >
              <CircularProgress size={24} sx={{ color: "#3b82f6" }} />
            </Box>
          ) : (
            <TextField
              select
              label="Новый этап"
              value={selectedStageId || ""}
              onChange={(e) => handleStageSelect(e.target.value)}
              fullWidth
              disabled={isAdvancing}
              sx={{
                ...INPUT_BASE_SX,
                "& .MuiSelect-select": {
                  color: selectedStageId
                    ? "var(--foreground)"
                    : "rgba(148, 163, 184, 0.5)",
                },
              }}
              InputLabelProps={{ shrink: true }}
              SelectProps={{
                displayEmpty: true,
                MenuProps: {
                  PaperProps: {
                    sx: {
                      backgroundColor: "var(--color-brand-input)",
                      color: "var(--foreground)",
                      borderRadius: "10px",
                      border: "1px solid rgba(148, 163, 184, 0.2)",
                      mt: 0.5,
                      maxHeight: 300,
                    },
                  },
                },
              }}
            >
              <MenuItem
                value=""
                disabled
                sx={{ color: "rgba(148, 163, 184, 0.5)" }}
              >
                Выберите этап...
              </MenuItem>
              {stages.map((stage) => (
                <MenuItem
                  key={stage.id}
                  value={String(stage.id)}
                  sx={{
                    "&:hover": {
                      backgroundColor: "rgba(148, 163, 184, 0.1)",
                    },
                    "&.Mui-selected": {
                      backgroundColor: "rgba(148, 163, 184, 0.15)",
                      "&:hover": {
                        backgroundColor: "rgba(148, 163, 184, 0.2)",
                      },
                    },
                  }}
                >
                  {stage.display_name}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Box>

        <Typography
          sx={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}
        >
          Вопросы и ответы будут автоматически перегенерированы для выбранного
          этапа.
        </Typography>
      </DialogContent>

      <DialogActions sx={{ p: 3, pt: 0, justifyContent: "flex-end" }}>
        <Button
          onClick={handleCancel}
          disabled={isAdvancing}
          sx={{
            px: 3,
            py: 1,
            backgroundColor: "var(--color-surface-ghost)",
            color: "var(--foreground)",
            borderRadius: "10px",
            fontWeight: 500,
            textTransform: "none",
            "&:hover": {
              backgroundColor: "rgba(148, 163, 184, 0.15)",
            },
            "&:disabled": {
              opacity: 0.5,
            },
          }}
        >
          Отмена
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={isAdvancing || !selectedStageId}
          sx={{
            px: 3,
            py: 1,
            backgroundColor:
              isAdvancing || !selectedStageId
                ? "rgba(59, 130, 246, 0.3)"
                : "#3b82f6",
            color: "white",
            borderRadius: "10px",
            fontWeight: 500,
            textTransform: "none",
            "&:hover": {
              backgroundColor: "#2563eb",
            },
            "&:disabled": {
              opacity: 0.5,
              color: "rgba(255, 255, 255, 0.5)",
            },
          }}
        >
          {isAdvancing ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <CircularProgress size={16} sx={{ color: "white" }} />
              <span>Переход...</span>
            </Stack>
          ) : (
            "Перейти"
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default StageSelectionModal;
