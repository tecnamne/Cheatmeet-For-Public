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
import { CloseOutlined, AddOutlined } from "@mui/icons-material";
import { useProjectStages } from "../../../hooks/useProjectStages";
import { useCreateProject } from "../../../hooks/useCreateProject";
import {
  createProjectSchema,
  projectVacancyUrlSchema,
  projectVacancyTextSchema,
  projectJobTitleSchema,
  projectCompanyNameSchema,
  projectStageIdSchema,
} from "@/lib/validations/auth";
import { useAnalytics } from "@/hooks/useAnalytics";

interface ProjectCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (projectId: string | null) => void;
}

interface FieldErrors {
  vacancy_url?: string;
  vacancy_text?: string;
  job_title?: string;
  company_name?: string;
  stage_id?: string;
  root?: string;
}

// Стили полей ввода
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

export default function ProjectCreateModal({
  isOpen,
  onClose,
  onCreated,
}: ProjectCreateModalProps) {
  const {
    stages,
    loading: stagesLoading,
    error: stagesError,
    loadStages,
  } = useProjectStages();
  const {
    createProject,
    loading: createLoading,
    error: createError,
    projectId,
  } = useCreateProject();
  const { track } = useAnalytics();

  const [vacancyUrl, setVacancyUrl] = useState("");
  const [vacancyText, setVacancyText] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [stageId, setStageId] = useState<string>("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const resetForm = useCallback(() => {
    setVacancyUrl("");
    setVacancyText("");
    setJobTitle("");
    setCompanyName("");
    setStageId("");
    setErrors({});
    setSubmitted(false);
  }, []);

  const loadedThisOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen) {
      // Трекаем открытие модалки создания
      track("dash_my_interviews_create_modal_opened", {
        modal: "create_interview",
      });

      if (!loadedThisOpenRef.current) {
        loadStages();
        loadedThisOpenRef.current = true;
      }
    } else {
      resetForm();
      loadedThisOpenRef.current = false;
    }
  }, [isOpen, loadStages, resetForm, track]);

  useEffect(() => {
    if (projectId === null) {
      return;
    }
    const normalizedId = projectId.trim().length > 0 ? projectId : null;
    onCreated(normalizedId);
    resetForm();
    onClose();
  }, [projectId, onCreated, onClose, resetForm]);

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

  // Обработка ошибок создания проекта
  useEffect(() => {
    if (createError) {
      setErrors((prev) => ({ ...prev, root: createError }));
    }
  }, [createError]);

  const crossFieldMessage = "Укажите ссылку или текст вакансии";

  const validateField = useCallback(
    (name: keyof FieldErrors, overrideValue?: string) => {
      const nextVacancyUrl =
        name === "vacancy_url" && typeof overrideValue === "string"
          ? overrideValue
          : vacancyUrl;
      const nextVacancyText =
        name === "vacancy_text" && typeof overrideValue === "string"
          ? overrideValue
          : vacancyText;
      const nextJobTitle =
        name === "job_title" && typeof overrideValue === "string"
          ? overrideValue
          : jobTitle;
      const nextCompanyName =
        name === "company_name" && typeof overrideValue === "string"
          ? overrideValue
          : companyName;
      const nextStageId =
        name === "stage_id" && typeof overrideValue === "string"
          ? overrideValue
          : stageId;

      try {
        switch (name) {
          case "vacancy_url":
            projectVacancyUrlSchema.parse(nextVacancyUrl || undefined);
            break;
          case "vacancy_text":
            projectVacancyTextSchema.parse(nextVacancyText || undefined);
            break;
          case "job_title":
            if (nextJobTitle) projectJobTitleSchema.parse(nextJobTitle);
            break;
          case "company_name":
            if (nextCompanyName)
              projectCompanyNameSchema.parse(nextCompanyName);
            break;
          case "stage_id":
            projectStageIdSchema.parse(nextStageId);
            break;
        }
        setErrors((prev) => {
          const next: FieldErrors = { ...prev, [name]: undefined };

          // Кросс-валидация URL/Text только при валидации самих этих полей
          if (name === "vacancy_url" || name === "vacancy_text") {
            const hasUrl = nextVacancyUrl.trim().length > 0;
            const hasText = nextVacancyText.trim().length > 0;

            if (!hasUrl && !hasText) {
              next.vacancy_text = crossFieldMessage;
            } else if (prev.vacancy_text === crossFieldMessage) {
              next.vacancy_text = undefined;
            }
          }

          return next;
        });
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
    [
      vacancyUrl,
      vacancyText,
      jobTitle,
      companyName,
      stageId,
      crossFieldMessage,
    ],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

    // Трекаем клик по кнопке создания
    track("dash_my_interviews_create_submit_clicked", {
      button_id: "create_submit",
    });

    // Run per-field validation first (granular feedback)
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

      // Трекаем ошибку валидации
      track("dash_my_interviews_create_failed", {
        result: "error",
        filled_fields: {
          job_url: !!vacancyUrl,
          stage: !!stageId,
          job_text: !!vacancyText,
          position_optional: !!jobTitle,
          company_optional: !!companyName,
        },
        error: Object.values(fieldErrs).filter(Boolean).join(", "),
        error_type: "ValidationError",
      });

      return;
    }
    setErrors({});

    try {
      const id = await createProject(parsed.data);
      if (id !== null) {
        // Трекаем успешное создание
        track("dash_my_interviews_create_completed", {
          result: "success",
          filled_fields: {
            job_url: !!vacancyUrl,
            stage: !!stageId,
            job_text: !!vacancyText,
            position_optional: !!jobTitle,
            company_optional: !!companyName,
          },
        });
        // успех обрабатывается эффектом по изменению projectId
      }
    } catch (error) {
      // Трекаем ошибку создания
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      track("dash_my_interviews_create_failed", {
        result: "error",
        filled_fields: {
          job_url: !!vacancyUrl,
          stage: !!stageId,
          job_text: !!vacancyText,
          position_optional: !!jobTitle,
          company_optional: !!companyName,
        },
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });
    }
  };

  const handleClose = (reason: "close_icon" | "escape" | "cancel_button") => {
    track("dash_my_interviews_create_modal_closed", {
      modal: "create_interview",
      close_reason: reason,
    });
    onClose();
  };

  // Форматирование отображаемого значения Select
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
      onClose={(_, reason) =>
        handleClose(reason === "backdropClick" ? "escape" : "escape")
      }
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
            Новое собеседование
          </Typography>
          <Typography
            sx={{ color: "rgba(148, 163, 184, 0.8)", fontSize: "0.95rem" }}
          >
            Укажите ссылку или текст вакансии и выберите этап
          </Typography>
        </Stack>
        <IconButton
          onClick={() => handleClose("close_icon")}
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
            {/* URL и этап в одной строке на desktop */}
            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              {/* URL вакансии */}
              <Box sx={{ flex: { xs: "1 1 auto", md: "1 1 60%" } }}>
                <TextField
                  label="URL вакансии"
                  value={vacancyUrl}
                  onChange={(e) => {
                    setVacancyUrl(e.target.value);
                    if (submitted) validateField("vacancy_url", e.target.value);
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

              {/* Этап интервью */}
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
                {stagesLoading && (
                  <FormHelperText
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.75,
                      ml: 0,
                      mt: 0.5,
                    }}
                  >
                    <CircularProgress
                      size={12}
                      sx={{ color: "rgba(148, 163, 184, 0.6)" }}
                    />
                    <span style={{ color: "rgba(148, 163, 184, 0.8)" }}>
                      Загружаем этапы...
                    </span>
                  </FormHelperText>
                )}
                {errors.stage_id && (
                  <FormHelperText
                    sx={{ color: "var(--color-signal-error)", ml: 0, mt: 0.5 }}
                  >
                    {errors.stage_id}
                  </FormHelperText>
                )}
                {stagesError && (
                  <Button
                    type="button"
                    onClick={() => loadStages()}
                    size="small"
                    sx={{
                      mt: 1,
                      color: "var(--color-signal-error)",
                      textTransform: "none",
                      p: 0,
                      minWidth: "auto",
                      "&:hover": {
                        backgroundColor: "transparent",
                        textDecoration: "underline",
                      },
                    }}
                  >
                    Повторить загрузку
                  </Button>
                )}
              </Box>
            </Stack>

            {/* Текст вакансии */}
            <Box>
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontWeight: 600,
                  fontSize: "0.9375rem",
                  mb: 1,
                }}
              >
                Текст вакансии
              </Typography>
              <TextField
                value={vacancyText}
                onChange={(e) => {
                  setVacancyText(e.target.value);
                  if (submitted) validateField("vacancy_text", e.target.value);
                }}
                onBlur={() => validateField("vacancy_text")}
                multiline
                minRows={4}
                maxRows={8}
                fullWidth
                placeholder="Вставьте описание вакансии..."
                error={!!errors.vacancy_text && !vacancyUrl}
                sx={{
                  ...INPUT_BASE_SX,
                  ...(!!errors.vacancy_text && !vacancyUrl
                    ? INPUT_ERROR_SX
                    : {}),
                }}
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

            {/* Ошибка создания */}
            {(createError || errors.root) && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: "8px",
                  backgroundColor: "rgba(248, 113, 113, 0.1)",
                  border: "1px solid rgba(248, 113, 113, 0.3)",
                }}
              >
                <Typography
                  sx={{
                    color: "var(--color-signal-error)",
                    fontSize: "0.875rem",
                  }}
                >
                  {createError || errors.root}
                </Typography>
              </Box>
            )}

            {/* Кнопки действий */}
            <Stack
              direction="row"
              justifyContent="flex-end"
              spacing={1.5}
              sx={{ pt: 1 }}
            >
              <Button
                type="button"
                onClick={() => handleClose("cancel_button")}
                disabled={createLoading}
                sx={{
                  backgroundColor: "transparent",
                  color: "var(--foreground)",
                  border: "1px solid var(--color-border-muted)",
                  borderRadius: "10px",
                  px: 3,
                  py: 1,
                  textTransform: "none",
                  fontWeight: 600,
                  "&:hover": {
                    backgroundColor: "rgba(148, 163, 184, 0.05)",
                    borderColor: "rgba(148, 163, 184, 0.4)",
                  },
                  "&.Mui-disabled": {
                    opacity: 0.5,
                    color: "var(--foreground)",
                    borderColor: "var(--color-border-muted)",
                  },
                }}
              >
                Отмена
              </Button>
              <Button
                type="submit"
                disabled={createLoading}
                startIcon={!createLoading && <AddOutlined />}
                sx={{
                  backgroundColor: "var(--color-brand-primary)",
                  color: "white",
                  borderRadius: "10px",
                  px: 3.5,
                  py: 1,
                  textTransform: "none",
                  fontWeight: 700,
                  minWidth: 140,
                  "&:hover": {
                    backgroundColor: "var(--color-brand-primary)",
                    opacity: 0.9,
                  },
                  "&.Mui-disabled": {
                    opacity: 0.6,
                    backgroundColor: "var(--color-brand-primary)",
                    color: "white",
                  },
                }}
              >
                {createLoading ? (
                  <CircularProgress size={20} sx={{ color: "white" }} />
                ) : (
                  "Создать"
                )}
              </Button>
            </Stack>
          </Stack>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
