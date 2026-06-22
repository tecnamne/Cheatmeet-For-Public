"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
  MenuItem,
  FormHelperText,
  CircularProgress,
} from "@mui/material";
import { CloseOutlined, Edit } from "@mui/icons-material";
import { useProjectStages } from "../../../hooks/useProjectStages";
import { useProjectUpdate } from "../../../hooks/useProjectUpdate";
import { ProjectDetail } from "../../../hooks/useProjects";
import {
  createProjectSchema,
  projectVacancyUrlSchema,
  projectJobTitleSchema,
  projectCompanyNameSchema,
  projectStageIdSchema,
} from "@/lib/validations/auth";
import { trackEvent } from "@/lib/analytics";

interface EditProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDetail;
  onUpdated: () => void;
}

interface FieldErrors {
  vacancy_url?: string;
  vacancy_text?: string;
  job_title?: string;
  company_name?: string;
  stage_id?: string;
  root?: string;
}

// Стили полей ввода (идентичны ProjectCreateModal)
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
  "& input::placeholder, & textarea::placeholder": {
    color: "rgba(148, 163, 184, 0.5)",
    opacity: 1,
  },
};

const INPUT_ERROR_SX = {
  "& .MuiOutlinedInput-root": {
    color: "var(--foreground)",
    "& fieldset": {
      borderColor: "var(--color-signal-error)",
    },
    "&:hover fieldset": {
      borderColor: "var(--color-signal-error)",
    },
    "&.Mui-focused fieldset": {
      borderColor: "var(--color-signal-error)",
      borderWidth: "1px",
    },
  },
  "& .MuiInputLabel-root": {
    color: "var(--color-signal-error)",
    "&.Mui-focused": {
      color: "var(--color-signal-error)",
    },
  },
};

export default function EditProjectModal({
  isOpen,
  onClose,
  project,
  onUpdated,
}: EditProjectModalProps) {
  const {
    stages,
    loading: stagesLoading,
    error: stagesError,
    loadStages,
  } = useProjectStages();
  const { updateProject, isUpdating, updateError } = useProjectUpdate();

  const [vacancyUrl, setVacancyUrl] = useState("");
  const [vacancyText, setVacancyText] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [stageId, setStageId] = useState<string>("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);

  // Pre-fill form with project data when modal opens
  useEffect(() => {
    if (isOpen && project) {
      trackEvent("dash_my_interview_edit_modal_opened", {
        project_id: project.id,
      });

      setVacancyUrl(project.vacancy_url || "");
      setVacancyText(project.vacancy_description || "");
      setJobTitle(project.title || "");
      setCompanyName("");
      if (stages.length > 0) {
        const matchingStage = stages.find(
          (stage) => stage.name === project.stage_name,
        );
        setStageId(matchingStage?.id ? String(matchingStage.id) : "");
      }
      setErrors({});
      setSubmitted(false);
    }
  }, [isOpen, project, stages]);

  const loadedThisOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen) {
      if (!loadedThisOpenRef.current) {
        loadStages();
        loadedThisOpenRef.current = true;
      }
    } else {
      loadedThisOpenRef.current = false;
    }
  }, [isOpen, loadStages]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (updateError) {
      setErrors((prev) => ({ ...prev, root: updateError }));
    }
  }, [updateError]);

  const validateField = useCallback(
    (name: keyof FieldErrors) => {
      try {
        switch (name) {
          case "vacancy_url":
            if (vacancyUrl) projectVacancyUrlSchema.parse(vacancyUrl);
            break;
          case "vacancy_text":
            break;
          case "job_title":
            if (jobTitle) projectJobTitleSchema.parse(jobTitle);
            break;
          case "company_name":
            if (companyName) projectCompanyNameSchema.parse(companyName);
            break;
          case "stage_id":
            if (stageId !== "") projectStageIdSchema.parse(stageId);
            break;
        }
        setErrors((prev) => ({ ...prev, [name]: undefined }));
      } catch (err: unknown) {
        let message = "Некорректное значение";
        if (typeof err === "object" && err && "issues" in err) {
          const issues = (err as { issues?: Array<{ message?: string }> })
            .issues;
          if (issues && issues[0]?.message)
            message = issues[0].message || message;
        }
        setErrors((prev) => ({ ...prev, [name]: message }));
      }
    },
    [vacancyUrl, jobTitle, companyName, stageId],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

    trackEvent("dash_my_interview_edit_save_clicked", {
      project_id: project.id,
    });

    validateField("vacancy_url");
    validateField("vacancy_text");
    validateField("job_title");
    validateField("company_name");
    validateField("stage_id");

    const payload = {
      vacancy_url: vacancyUrl || undefined,
      vacancy_text: vacancyText || undefined,
      job_title: jobTitle || undefined,
      company_name: companyName || undefined,
      stage_id: stageId === "" ? undefined : stageId,
    };

    const parsed = createProjectSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrs: FieldErrors = {};
      parsed.error.issues.forEach((issue) => {
        const path = issue.path[0] as keyof FieldErrors | undefined;
        if (path) fieldErrs[path] = issue.message;
        else fieldErrs.root = issue.message;
      });
      setErrors(fieldErrs);
      trackEvent("dash_my_interview_edit_failed", {
        project_id: project.id,
        error: "validation_error",
      });
      return;
    }

    setErrors({});
    const success = await updateProject(project.id, parsed.data);
    if (success) {
      trackEvent("dash_my_interview_edit_completed", {
        project_id: project.id,
      });
      onUpdated();
      onClose();
    } else {
      trackEvent("dash_my_interview_edit_failed", {
        project_id: project.id,
        error: updateError || "unknown_error",
      });
    }
  };

  const getStageDisplayValue = useCallback(() => {
    if (!stageId)
      return (
        <span style={{ color: "rgba(148, 163, 184, 0.5)" }}>Выберите этап</span>
      );
    const stage = stages.find((s) => String(s.id) === String(stageId));
    return stage?.display_name || "Неизвестный этап";
  }, [stageId, stages]);

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      PaperProps={{
        sx: {
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
          boxShadow:
            "0 20px 40px color-mix(in srgb, var(--color-brand-bg) 70%, transparent)",
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pr: 1,
        }}
      >
        <Stack spacing={0.5}>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontWeight: 700,
              fontSize: "1.25rem",
            }}
          >
            Редактировать проект
          </Typography>
          <Typography
            sx={{ color: "rgba(148, 163, 184, 0.8)", fontSize: "0.95rem" }}
          >
            Обновите данные проекта подготовки к интервью
          </Typography>
        </Stack>
        <IconButton
          onClick={onClose}
          sx={{ color: "rgba(148, 163, 184, 0.8)" }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{ borderColor: "var(--color-border-muted)", p: 3 }}
      >
        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={3}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              <Box sx={{ flex: { xs: "1 1 auto", md: "1 1 60%" } }}>
                <TextField
                  label="URL вакансии"
                  value={vacancyUrl}
                  onChange={(e) => {
                    setVacancyUrl(e.target.value);
                    if (submitted) validateField("vacancy_url");
                  }}
                  onBlur={() => validateField("vacancy_url")}
                  placeholder="https://..."
                  fullWidth
                  error={
                    !!errors.vacancy_url ||
                    (!vacancyUrl && !vacancyText && submitted)
                  }
                  sx={{
                    ...INPUT_BASE_SX,
                    ...(!!errors.vacancy_url ||
                    (!vacancyUrl && !vacancyText && submitted)
                      ? INPUT_ERROR_SX
                      : {}),
                  }}
                  InputLabelProps={{ shrink: true }}
                />
                {(errors.vacancy_url ||
                  (!vacancyUrl && !vacancyText && submitted)) && (
                  <FormHelperText
                    sx={{ color: "var(--color-signal-error)", ml: 0, mt: 0.5 }}
                  >
                    {errors.vacancy_url || "Укажите ссылку или текст вакансии"}
                  </FormHelperText>
                )}
                <Typography
                  sx={{
                    color: "rgba(148, 163, 184, 0.65)",
                    fontSize: "0.8125rem",
                    mt: 0.5,
                  }}
                >
                  Укажите ссылку или заполните текст вакансии ниже
                </Typography>
              </Box>

              <Box sx={{ flex: { xs: "1 1 auto", md: "1 1 40%" } }}>
                <TextField
                  select
                  label="Этап интервью"
                  value={stageId}
                  onChange={(e) => {
                    setStageId(e.target.value);
                    if (submitted) validateField("stage_id");
                  }}
                  onBlur={() => validateField("stage_id")}
                  fullWidth
                  disabled={stagesLoading}
                  error={!!errors.stage_id}
                  sx={{
                    ...INPUT_BASE_SX,
                    ...(!!errors.stage_id ? INPUT_ERROR_SX : {}),
                    "& .MuiSelect-select": {
                      color: stageId
                        ? "var(--foreground)"
                        : "rgba(148, 163, 184, 0.5)",
                    },
                  }}
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{
                    displayEmpty: true,
                    renderValue: () => getStageDisplayValue(),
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
                    Выберите этап
                  </MenuItem>
                  {stages.map((s) => (
                    <MenuItem
                      key={s.id}
                      value={String(s.id)}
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
                      {s.display_name}
                    </MenuItem>
                  ))}
                </TextField>
                {stagesError && (
                  <Button
                    onClick={() => loadStages()}
                    size="small"
                    sx={{
                      color: "var(--color-signal-error)",
                      fontSize: "0.75rem",
                      textDecoration: "underline",
                      textTransform: "none",
                      minWidth: "auto",
                      p: 0,
                      mt: 0.5,
                    }}
                  >
                    Повторить загрузку этапов
                  </Button>
                )}
                {errors.stage_id && (
                  <FormHelperText
                    sx={{ color: "var(--color-signal-error)", ml: 0, mt: 0.5 }}
                  >
                    {errors.stage_id}
                  </FormHelperText>
                )}
              </Box>
            </Stack>

            <Box>
              <TextField
                label="Текст вакансии"
                value={vacancyText}
                onChange={(e) => {
                  setVacancyText(e.target.value);
                  if (submitted) validateField("vacancy_text");
                }}
                onBlur={() => validateField("vacancy_text")}
                multiline
                rows={4}
                fullWidth
                placeholder="Вставьте описание вакансии..."
                error={!!errors.vacancy_text && !vacancyUrl}
                sx={{
                  ...INPUT_BASE_SX,
                  ...(!!errors.vacancy_text && !vacancyUrl
                    ? INPUT_ERROR_SX
                    : {}),
                }}
                InputLabelProps={{ shrink: true }}
              />
              {errors.vacancy_text && !vacancyUrl && (
                <FormHelperText
                  sx={{ color: "var(--color-signal-error)", ml: 0, mt: 0.5 }}
                >
                  {errors.vacancy_text}
                </FormHelperText>
              )}
              <Typography
                sx={{
                  color: "rgba(148, 163, 184, 0.65)",
                  fontSize: "0.8125rem",
                  mt: 0.5,
                }}
              >
                Можно оставить пустым, если указана ссылка выше
              </Typography>
            </Box>

            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              <Box sx={{ flex: 1 }}>
                <TextField
                  label="Должность (опционально)"
                  value={jobTitle}
                  onChange={(e) => {
                    setJobTitle(e.target.value);
                    if (submitted) validateField("job_title");
                  }}
                  onBlur={() => validateField("job_title")}
                  placeholder="Senior Backend Developer"
                  fullWidth
                  error={!!errors.job_title}
                  sx={{
                    ...INPUT_BASE_SX,
                    ...(!!errors.job_title ? INPUT_ERROR_SX : {}),
                  }}
                  InputLabelProps={{ shrink: true }}
                />
                {errors.job_title && (
                  <FormHelperText
                    sx={{ color: "var(--color-signal-error)", ml: 0, mt: 0.5 }}
                  >
                    {errors.job_title}
                  </FormHelperText>
                )}
              </Box>

              <Box sx={{ flex: 1 }}>
                <TextField
                  label="Компания (опционально)"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    if (submitted) validateField("company_name");
                  }}
                  onBlur={() => validateField("company_name")}
                  placeholder="Tech Company"
                  fullWidth
                  error={!!errors.company_name}
                  sx={{
                    ...INPUT_BASE_SX,
                    ...(!!errors.company_name ? INPUT_ERROR_SX : {}),
                  }}
                  InputLabelProps={{ shrink: true }}
                />
                {errors.company_name && (
                  <FormHelperText
                    sx={{ color: "var(--color-signal-error)", ml: 0, mt: 0.5 }}
                  >
                    {errors.company_name}
                  </FormHelperText>
                )}
              </Box>
            </Stack>

            {updateError && (
              <Typography
                sx={{
                  color: "var(--color-signal-error)",
                  fontSize: "0.875rem",
                }}
              >
                {updateError}
              </Typography>
            )}
            {errors.root && (
              <Typography
                sx={{
                  color: "var(--color-signal-error)",
                  fontSize: "0.875rem",
                }}
              >
                {errors.root}
              </Typography>
            )}
          </Stack>

          <Stack
            direction="row"
            spacing={1.5}
            justifyContent="flex-end"
            sx={{
              mt: 3,
              pt: 2,
              borderTop: "1px solid var(--color-border-muted)",
            }}
          >
            <Button
              onClick={onClose}
              sx={{
                backgroundColor: "var(--color-surface-ghost)",
                color: "rgba(148, 163, 184, 0.9)",
                textTransform: "none",
                fontWeight: 500,
                px: 2.5,
                py: 1,
                borderRadius: "10px",
                "&:hover": {
                  backgroundColor: "rgba(148, 163, 184, 0.2)",
                },
              }}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              startIcon={
                isUpdating ? (
                  <CircularProgress size={16} sx={{ color: "white" }} />
                ) : (
                  <Edit />
                )
              }
              sx={{
                backgroundColor: "var(--color-brand-primary)",
                color: "white",
                textTransform: "none",
                fontWeight: 600,
                px: 3,
                py: 1,
                borderRadius: "10px",
                "&:hover": {
                  backgroundColor: "#e53000",
                },
                "&:disabled": {
                  opacity: 0.5,
                  backgroundColor: "var(--color-brand-primary)",
                  color: "white",
                },
              }}
            >
              Сохранить
            </Button>
          </Stack>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
