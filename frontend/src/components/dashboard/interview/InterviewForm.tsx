import React, { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AlertDialog, ConfirmDialog } from "@/components/modals";
import ActiveSessions from "./ActiveSessions";
import { useActiveSessionsContext } from "../../ActiveSessionsProvider";
import {
  closeInterviewSession,
  reopenInterviewSession,
} from "@/services/profileApi";
import { z } from "zod";
import {
  createSecureTextSchema,
  createOptionalSecureTextSchema,
} from "@/lib/validations/auth";
import { secureFetch } from "@/lib/secureFetch";
import { useAnalytics } from "@/hooks/useAnalytics";
import {
  Box,
  Stack,
  Typography,
  TextField,
  Button,
  Divider,
  MenuItem,
  Link as MuiLink,
} from "@mui/material";
import {
  LightbulbOutlined,
  AddOutlined as AddIcon,
  DeleteOutline as DeleteIcon,
} from "@mui/icons-material";

// Zod схемы для интервью
const noteSchema = z.object({
  text: createOptionalSecureTextSchema(1000),
});

const interviewFormSchema = z.object({
  jobUrl: createOptionalSecureTextSchema(),
  position: createSecureTextSchema(),
  notes: z.array(noteSchema).max(20, { message: "Максимум 20 заметок" }),
});

type InterviewFormData = z.infer<typeof interviewFormSchema>;

const InterviewForm: React.FC = () => {
  const router = useRouter();
  const { user } = useAuth();
  const { track } = useAnalytics();

  // Активные сессии
  const { activeSessions, loadActiveSessions } = useActiveSessionsContext();

  // Загружаем сохраненные настройки из localStorage
  const loadInterviewPreferences = () => {
    try {
      const saved = localStorage.getItem("interviewPreferences");
      if (saved) {
        const preferences = JSON.parse(saved);
        return {
          selectedLanguage: preferences.selectedLanguage || "ru",
          hintsLanguage: preferences.hintsLanguage || "ru",
          hintsViewMode: preferences.hintsViewMode || "analytical",
        };
      }
    } catch (error) {
      console.error("Ошибка загрузки настроек интервью:", error);
    }
    return {
      selectedLanguage: "ru" as const,
      hintsLanguage: "ru" as const,
      hintsViewMode: "analytical" as const,
    };
  };

  const savedPreferences = loadInterviewPreferences();

  // Состояние для выбора языка интервью
  const [selectedLanguage, setSelectedLanguage] = useState<"ru" | "en">(
    savedPreferences.selectedLanguage,
  );

  // Состояние для выбора языка подсказок
  const [hintsLanguage, setHintsLanguage] = useState<"ru" | "en">(
    savedPreferences.hintsLanguage,
  );

  // Состояние для вида подсказок (response_mode)
  // 'quick' = Для чтения с экрана, 'analytical' = Аналитический
  const [hintsViewMode, setHintsViewMode] = useState<"quick" | "analytical">(
    savedPreferences.hintsViewMode,
  );

  // Трекинг просмотра формы нового интервью
  useEffect(() => {
    track("dash_new_interview_viewed", {
      page_path: "/dashboard?tab=new_interview",
      page_title: "Новое интервью",
    });
  }, [track]);

  // Сохранение настроек интервью при изменении
  useEffect(() => {
    const preferences = {
      selectedLanguage,
      hintsLanguage,
      hintsViewMode,
    };
    localStorage.setItem("interviewPreferences", JSON.stringify(preferences));
  }, [selectedLanguage, hintsLanguage, hintsViewMode]);

  // Состояние для загрузки операций с сессиями
  const [loadingSessions, setLoadingSessions] = useState<Set<string>>(
    new Set(),
  );

  // React Hook Form setup
  const {
    register,
    handleSubmit,
    formState: { errors },
    control,
    watch,
  } = useForm<InterviewFormData>({
    resolver: zodResolver(interviewFormSchema),
    mode: "onBlur",
    defaultValues: {
      jobUrl: "",
      position: "",
      notes: [],
    },
  });

  // Отслеживание заполнения полей
  const jobUrlValue = watch("jobUrl");
  const positionValue = watch("position");

  // Трекинг заполнения поля jobUrl
  useEffect(() => {
    if (jobUrlValue !== undefined) {
      track("dash_new_interview_link_filled", {
        field_name: "job_link",
        is_filled: jobUrlValue.trim().length > 0,
      });
    }
  }, [jobUrlValue, track]);

  // Трекинг заполнения поля position
  useEffect(() => {
    if (positionValue !== undefined) {
      track("dash_new_interview_position_filled", {
        field_name: "position",
        is_filled: positionValue.trim().length > 0,
      });
    }
  }, [positionValue, track]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "notes",
  });

  // Отслеживание заполнения полей заметок
  const notesValues = watch("notes");
  useEffect(() => {
    if (notesValues && Array.isArray(notesValues)) {
      notesValues.forEach((note, index) => {
        if (note?.text !== undefined) {
          track("dash_new_interview_note_filled", {
            field_name: "note",
            note_index: index,
            is_filled: note.text.trim().length > 0,
          });
        }
      });
    }
  }, [notesValues, track]);

  const MAX_NOTES = 20;

  // Состояние для загрузки
  const [isLoading, setIsLoading] = useState(false);

  // Состояние для модального окна
  const [infoModal, setInfoModal] = useState({
    isOpen: false,
    message: "",
    type: "info" as "info" | "success" | "warning" | "error",
  });

  // Состояние для модального окна предупреждения о низком балансе
  const [lowMinutesModal, setLowMinutesModal] = useState({
    isOpen: false,
    warningMessage: "",
    minutesRemaining: 0,
  });

  // Состояние для ожидающих данных формы (при показе предупреждения)
  const [pendingFormData, setPendingFormData] =
    useState<InterviewFormData | null>(null);

  const [isInterviewConsentOpen, setIsInterviewConsentOpen] = useState(false);
  const [hasInterviewConsent, setHasInterviewConsent] = useState(false);
  const pendingInterviewSubmitRef = useRef<InterviewFormData | null>(null);

  const interviewConsentStorageKey = useMemo(() => {
    const userKey = user?.id ? `user:${user.id}` : "user:unknown";
    return `ai-interview-copilot.interview-consent.v1:${userKey}`;
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(interviewConsentStorageKey);
    if (stored === "1") {
      setHasInterviewConsent(true);
    }
  }, [interviewConsentStorageKey]);

  // Обработчик продолжения активной сессии
  const handleContinueSession = async (sessionId: string) => {
    // Находим активную сессию по ID
    const activeSession = activeSessions.find(
      (session) => session.id === sessionId,
    );
    if (!activeSession) {
      setInfoModal({
        isOpen: true,
        message: "Не удалось найти активную сессию",
        type: "error",
      });
      return;
    }

    try {
      console.log(`🔄 Возобновление сессии ${sessionId}...`);

      // Используем готовую функцию с правильной CSRF авторизацией
      const reopenResponse = await reopenInterviewSession(sessionId);
      console.log("✅ История сессии получена:", reopenResponse);

      // Извлекаем данные из обертки secureFetch
      const reopenData =
        (reopenResponse as { data?: typeof reopenResponse }).data ||
        reopenResponse;
      console.log("📊 Детали ответа:", {
        session_id: reopenData.session_id,
        messages_count: reopenData.messages?.length || 0,
        messages: reopenData.messages,
        session_info: reopenData.session_info,
        statistics: reopenData.statistics,
      });

      // Сохраняем данные сессии для использования на странице интервью
      const sessionData = {
        session_id: activeSession.id,
        position: activeSession.position,
        job_url: reopenData.session_info?.vacancy_url || "",
        user_id: user?.id || "",
      };

      localStorage.setItem("interviewSession", JSON.stringify(sessionData));

      // Сохраняем историю сообщений в формате для useSessionRestore
      const restoredHistory = {
        sessionId: reopenData.session_id,
        sessionInfo: reopenData.session_info,
        messages: reopenData.messages || [],
        restoredAt: Date.now(),
      };

      localStorage.setItem(
        "restoredSessionHistory",
        JSON.stringify(restoredHistory),
      );
      console.log(
        `📦 История сохранена в localStorage: ${reopenData.messages?.length || 0} сообщений`,
      );
      console.log(
        "💾 Сохранённая история:",
        JSON.stringify(restoredHistory, null, 2),
      );

      // Переходим на страницу интервью
      router.push("/interview");
    } catch (error) {
      console.error("❌ Ошибка при возобновлении сессии:", error);
      setInfoModal({
        isOpen: true,
        message:
          error instanceof Error
            ? error.message
            : "Не удалось загрузить историю сессии",
        type: "error",
      });
    }
  };

  // Обработчик завершения активной сессии
  const handleCompleteSession = async (sessionId: string) => {
    setLoadingSessions((prev) => new Set([...prev, sessionId]));
    try {
      await closeInterviewSession(sessionId);
      await loadActiveSessions(); // Перезагружаем активные сессии
      setInfoModal({
        isOpen: true,
        message: "Сессия успешно закрыта!",
        type: "success",
      });
    } catch (error) {
      console.error("Ошибка закрытия сессии:", error);
      setInfoModal({
        isOpen: true,
        message: `Ошибка при закрытии сессии: ${error instanceof Error ? error.message : "Неизвестная ошибка"}`,
        type: "error",
      });
    } finally {
      setLoadingSessions((prev) => {
        const newSet = new Set(prev);
        newSet.delete(sessionId);
        return newSet;
      });
    }
  };

  const openInterviewConsent = (data: InterviewFormData) => {
    pendingInterviewSubmitRef.current = data;
    setIsInterviewConsentOpen(true);
  };

  const handleInterviewConsentClose = () => {
    setIsInterviewConsentOpen(false);
  };

  const handleInterviewConsentConfirm = async () => {
    if (!pendingInterviewSubmitRef.current) {
      handleInterviewConsentClose();
      return;
    }
    if (!user?.id) {
      setInfoModal({
        isOpen: true,
        message: "Не удалось получить ID пользователя",
        type: "error",
      });
      handleInterviewConsentClose();
      return;
    }
    if (typeof window !== "undefined") {
      localStorage.setItem(interviewConsentStorageKey, "1");
    }
    setHasInterviewConsent(true);
    const payload = pendingInterviewSubmitRef.current;
    pendingInterviewSubmitRef.current = null;
    setIsInterviewConsentOpen(false);
    await submitInterview(payload);
  };

  const handleFormSubmit = async (data: InterviewFormData) => {
    if (!hasInterviewConsent) {
      openInterviewConsent(data);
      return;
    }

    await submitInterview(data);
  };

  // Функция создания сессии с новым API
  const submitInterview = async (data: InterviewFormData) => {
    if (!user?.id) {
      console.error("❌ [INTERVIEW-FORM] user.id отсутствует:", user);
      setInfoModal({
        isOpen: true,
        message: "Не удалось получить ID пользователя",
        type: "error",
      });
      return;
    }

    // Трекинг клика по кнопке submit
    track("dash_new_interview_submit_clicked", {
      button_id: "submit_interview",
    });

    // Валидация успешна, если мы попали сюда
    track("dash_new_interview_validation_completed", {
      result: "success",
    });

    console.log("🔍 [INTERVIEW-FORM] Проверка user объекта:", {
      user,
      userId: user?.id,
      userKeys: user ? Object.keys(user) : [],
    });

    setIsLoading(true);

    try {
      // Формируем памятки для отправки (только непустые)
      const nonEmptyNotes = data.notes
        .map((note) => note.text?.trim() || "")
        .filter((text) => text.length > 0)
        .map((text, index) => ({
          id: index + 1,
          text,
        }));

      // Формируем тело запроса согласно backend API документации
      const sessionData = {
        user_guid: user.id, // Backend ожидает user_guid
        vacancy: data.jobUrl || null, // null вместо пустой строки для корректной валидации
        position: data.position,
        goal: data.position
          ? `Подготовка к собеседованию на позицию ${data.position}`
          : "Подготовка к собеседованию", // Осмысленное описание цели
        notes: {
          notes: nonEmptyNotes.map((note) => ({
            id: note.id,
            text: note.text,
            category: "technical", // Используем категорию из API документации вместо "general"
            created_at: new Date().toISOString(), // Добавляем timestamp
          })),
        },
      };

      // Добавляем новые поля, которые ожидает backend: response_mode, language, language_speech
      // language: 'russian' | 'english' (язык ответов AI)
      // language_speech: 'russian' | 'english' | 'multi' (язык распознавания речи)
      // response_mode: 'analytical' | 'quick'
      const payload = {
        ...sessionData,
        response_mode: hintsViewMode || "analytical",
        language: hintsLanguage === "ru" ? "russian" : "english",
        language_speech: selectedLanguage === "ru" ? "russian" : "english",
      };

      console.log("Отправка запроса на инициализацию сессии:", payload);

      const response = await secureFetch("/api/backend/session/init", {
        method: "POST",
        body: JSON.stringify(payload),
        csrfScope: "session.init",
        forceRefreshCsrf: true, // Принудительно обновляем CSRF токен перед созданием новой сессии
      });

      console.log("Ответ сервера:", {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Ошибка сервера:", errorData);

        let errorMessage = "Ошибка при инициализации сессии";

        if (response.status === 401) {
          errorMessage = "Недействительный токен авторизации";
        } else if (response.status === 404) {
          errorMessage = "Пользователь не найден";
        } else if (response.status === 422) {
          errorMessage = "Некорректные данные в запросе";
        } else if (response.status === 500) {
          errorMessage = "Внутренняя ошибка сервера";
        } else if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        }

        throw new Error(errorMessage);
      }

      const responseWrapper = await response.json();
      console.log("Сессия успешно инициализирована:", responseWrapper);
      console.log(
        "🔍 [API-RESPONSE] Полная структура ответа:",
        JSON.stringify(responseWrapper, null, 2),
      );
      console.log(
        "🔍 [API-RESPONSE] responseWrapper.data:",
        responseWrapper.data,
      );
      console.log(
        "🔍 [API-RESPONSE] responseWrapper.success:",
        responseWrapper.success,
      );

      // Извлекаем данные из обёртки API
      const result = responseWrapper.data || responseWrapper;
      console.log("🔍 [INTERVIEW-SESSION] Извлеченные данные сессии:", result);

      // Очищаем старые данные таймера минут перед обработкой новых
      localStorage.removeItem("lowMinutesWarning");

      // Проверяем наличие low_minutes_warning
      if (result.low_minutes_warning) {
        console.log(
          "Получено предупреждение о минутах от бэкенда:",
          result.low_minutes_warning,
        );
        // Сохраняем предупреждение о минутах от бэкенда
        localStorage.setItem(
          "lowMinutesWarning",
          JSON.stringify({
            message: result.low_minutes_warning.message,
            remaining_minutes: result.low_minutes_warning.remaining_minutes,
            timestamp: result.low_minutes_warning.timestamp,
            type: result.low_minutes_warning.type,
          }),
        );
      } else {
        console.log(
          "Бэкенд не прислал предупреждения о минутах - значит минут достаточно",
        );
      }

      // Сохраняем данные сессии для использования на странице интервью
      const fullSessionData = {
        session_id: String(result.session_id), // Конвертируем в строку для совместимости с валидацией
        position: data.position,
        job_url: data.jobUrl, // Используем job_url вместо vacancy для совместимости
        user_id: user.id,
      };

      console.log("🔍 [INTERVIEW-SESSION] Сохраняем данные сессии:", {
        fullSessionData,
        resultSessionId: result.session_id,
        resultType: typeof result.session_id,
        convertedSessionId: String(result.session_id),
        convertedType: typeof String(result.session_id),
        userId: user.id,
        userIdType: typeof user.id,
      });

      localStorage.setItem("interviewSession", JSON.stringify(fullSessionData));

      // Проверяем, что данные сохранились корректно
      const savedData = localStorage.getItem("interviewSession");
      console.log(
        "🔍 [INTERVIEW-SESSION] Проверка сохраненных данных:",
        savedData,
      );

      // Переходим на страницу интервью
      router.push("/interview");
    } catch (error) {
      console.error("Ошибка при инициализации сессии:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Неизвестная ошибка";
      setInfoModal({
        isOpen: true,
        message: `Ошибка при инициализации сессии: ${errorMessage}`,
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Функция для продолжения интервью после предупреждения
  const handleContinueAfterWarning = () => {
    setLowMinutesModal({
      isOpen: false,
      warningMessage: "",
      minutesRemaining: 0,
    });
    if (pendingFormData) {
      // Запускаем интервью с данными из формы
      router.push(
        `/interview?jobUrl=${encodeURIComponent(pendingFormData.jobUrl || "")}&position=${encodeURIComponent(pendingFormData.position)}&notes=${encodeURIComponent(JSON.stringify(pendingFormData.notes?.map((n) => n.text || "").filter(Boolean) || []))}`,
      );
      setPendingFormData(null);
    }
  };

  const fieldSx = (hasError: boolean) => ({
    "& .MuiOutlinedInput-root": {
      backgroundColor: "var(--color-brand-input)",
      color: "var(--foreground)",
      "& fieldset": {
        borderColor: hasError
          ? "var(--color-signal-error)"
          : "var(--color-border-stronger)",
      },
      "&:hover fieldset": {
        borderColor: hasError
          ? "var(--color-signal-error)"
          : "color-mix(in srgb, var(--color-brand-primary) 50%, transparent)",
      },
      "&.Mui-focused fieldset": {
        borderColor: hasError
          ? "var(--color-signal-error)"
          : "var(--color-brand-primary)",
        borderWidth: "2px",
      },
      "&.Mui-disabled": {
        opacity: 0.7,
        color: "var(--foreground)",
        WebkitTextFillColor: "var(--foreground)",
        "& fieldset": {
          borderColor: "var(--color-border-muted)",
        },
      },
    },
    "& .MuiInputLabel-root": {
      color: hasError ? "var(--color-signal-error)" : "var(--color-text-muted)",
      "&.Mui-focused": {
        color: hasError
          ? "var(--color-signal-error)"
          : "var(--color-brand-primary)",
      },
    },
    "& input::placeholder, & textarea::placeholder": {
      color: "var(--color-text-muted)",
      opacity: 1,
    },
  });

  const helperMuted = { sx: { color: "var(--color-text-muted)" } };

  return (
    <Stack spacing={3}>
      <ActiveSessions
        sessions={activeSessions}
        onContinueSession={handleContinueSession}
        onCompleteSession={handleCompleteSession}
        loadingSessions={loadingSessions}
      />

      <Box
        component="form"
        onSubmit={handleSubmit(handleFormSubmit, (formErrors) => {
          const firstError = Object.entries(formErrors)[0];
          if (firstError) {
            const [field, error] = firstError;
            track("dash_new_interview_validation_failed", {
              result: "error",
              error: error.message || "Ошибка валидации",
              error_field: field,
            });
          }
        })}
        sx={{
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: "16px",
          p: { xs: 3, md: 4 },
          boxShadow:
            "0 16px 32px color-mix(in srgb, var(--color-brand-bg) 50%, transparent)",
        }}
      >
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: "12px",
              backgroundColor:
                "color-mix(in srgb, var(--color-brand-primary) 40%, transparent)",
              color: "var(--foreground)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <LightbulbOutlined />
          </Box>
          <Stack spacing={0.5}>
            <Typography
              sx={{
                color: "var(--foreground)",
                fontWeight: 700,
                fontSize: "1.1rem",
              }}
            >
              Новое интервью
            </Typography>
            <Typography sx={{ color: "var(--color-text-muted)" }}>
              Настройте параметры для нового интервью.
            </Typography>
          </Stack>
        </Stack>

        <Stack spacing={3}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <TextField
              label="Ссылка на вакансию"
              placeholder="https://hh.ru/vacancy/12345"
              disabled={isLoading}
              fullWidth
              {...register("jobUrl")}
              onFocus={() =>
                track("dash_new_interview_link_field_clicked", {
                  field_name: "job_link",
                })
              }
              error={!!errors.jobUrl}
              helperText={errors.jobUrl?.message}
              sx={fieldSx(!!errors.jobUrl)}
              FormHelperTextProps={helperMuted}
            />
            <TextField
              label="Позиция *"
              placeholder="Senior Python Developer"
              disabled={isLoading}
              fullWidth
              {...register("position")}
              onFocus={() =>
                track("dash_new_interview_position_field_clicked", {
                  field_name: "position",
                })
              }
              error={!!errors.position}
              helperText={errors.position?.message}
              sx={fieldSx(!!errors.position)}
              FormHelperTextProps={helperMuted}
            />
          </Stack>

          {/* Компактная строка настроек языка и вида */}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{
              p: 1.5,
              backgroundColor: "rgba(148, 163, 184, 0.05)",
              borderRadius: "10px",
              border: "1px solid rgba(148, 163, 184, 0.1)",
            }}
          >
            <TextField
              select
              label="Язык интервью"
              value={selectedLanguage}
              onChange={(e) =>
                setSelectedLanguage(e.target.value as "ru" | "en")
              }
              disabled={isLoading}
              size="small"
              sx={{
                ...fieldSx(false),
                flex: 1,
                "& .MuiInputBase-root": {
                  fontSize: "0.875rem",
                },
              }}
              SelectProps={{
                MenuProps: {
                  PaperProps: {
                    sx: {
                      backgroundColor: "var(--color-brand-input)",
                      color: "var(--foreground)",
                    },
                  },
                },
              }}
            >
              <MenuItem value="ru">Русский</MenuItem>
              <MenuItem value="en">English</MenuItem>
            </TextField>

            <TextField
              select
              label="Язык подсказок"
              value={hintsLanguage}
              onChange={(e) => setHintsLanguage(e.target.value as "ru" | "en")}
              disabled={isLoading}
              size="small"
              sx={{
                ...fieldSx(false),
                flex: 1,
                "& .MuiInputBase-root": {
                  fontSize: "0.875rem",
                },
              }}
              SelectProps={{
                MenuProps: {
                  PaperProps: {
                    sx: {
                      backgroundColor: "var(--color-brand-input)",
                      color: "var(--foreground)",
                    },
                  },
                },
              }}
            >
              <MenuItem value="ru">Русский</MenuItem>
              <MenuItem value="en">English</MenuItem>
            </TextField>

            <TextField
              select
              value={hintsViewMode}
              onChange={(e) =>
                setHintsViewMode(e.target.value as "quick" | "analytical")
              }
              disabled={isLoading}
              size="small"
              label="Формат ответов"
              sx={{
                ...fieldSx(false),
                flex: 1,
                "& .MuiInputBase-root": {
                  fontSize: "0.875rem",
                },
              }}
              SelectProps={{
                MenuProps: {
                  PaperProps: {
                    sx: {
                      backgroundColor: "var(--color-brand-input)",
                      color: "var(--foreground)",
                    },
                  },
                },
              }}
            >
              <MenuItem value="quick">Полный</MenuItem>
              <MenuItem value="analytical">Краткий</MenuItem>
            </TextField>
          </Stack>

          <Divider sx={{ borderColor: "var(--color-border-muted)" }} />

          <Stack spacing={1.5}>
            <Typography sx={{ color: "var(--foreground)", fontWeight: 600 }}>
              Памятки:
            </Typography>

            {fields.map((field, index) => {
              const noteError = errors.notes?.[index]?.text?.message;
              const valueLen = watch(`notes.${index}.text`)?.length || 0;
              return (
                <Box
                  key={field.id}
                  sx={{
                    backgroundColor: "var(--color-brand-card)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "12px",
                    p: 2,
                    display: "flex",
                    flexDirection: "column",
                    gap: 1,
                  }}
                >
                  <TextField
                    multiline
                    minRows={3}
                    maxRows={6}
                    placeholder="О чём бы вы хотели не забыть на собеседовании"
                    disabled={isLoading}
                    {...register(`notes.${index}.text`)}
                    onFocus={() =>
                      track("dash_new_interview_note_field_clicked", {
                        field_name: "note",
                        note_index: index,
                      })
                    }
                    error={!!noteError}
                    helperText={noteError}
                    sx={fieldSx(!!noteError)}
                  />
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                  >
                    <Typography
                      sx={{
                        color: "var(--color-text-muted)",
                        fontSize: "0.85rem",
                      }}
                    >
                      Памятка {index + 1}
                      {valueLen > 4800 && (
                        <Typography
                          component="span"
                          sx={{ ml: 1, color: "var(--color-text-muted)" }}
                        >
                          {valueLen}/5000 символов
                        </Typography>
                      )}
                    </Typography>
                    <Button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={isLoading}
                      startIcon={<DeleteIcon fontSize="small" />}
                      sx={{
                        color: "var(--color-signal-error)",
                        textTransform: "none",
                        fontWeight: 600,
                        px: 1,
                      }}
                    >
                      Удалить
                    </Button>
                  </Stack>
                </Box>
              );
            })}

            {fields.length < MAX_NOTES && (
              <Button
                onClick={() => {
                  track("dash_new_interview_note_add_clicked", {
                    button_id: "add_note",
                  });
                  append({ text: "" });
                }}
                type="button"
                disabled={isLoading}
                startIcon={<AddIcon fontSize="small" />}
                sx={{
                  width: "100%",
                  border: "1px dashed var(--color-border-muted)",
                  color: "var(--color-text-muted)",
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: "10px",
                  py: 1.5,
                  "&:hover": {
                    borderColor: "var(--color-brand-primary)",
                    color: "var(--foreground)",
                  },
                  "&.Mui-disabled": {
                    opacity: 0.5,
                    color: "var(--color-text-muted)",
                  },
                }}
              >
                Добавить памятку
              </Button>
            )}
            {fields.length >= MAX_NOTES && (
              <Typography
                sx={{
                  textAlign: "center",
                  color: "var(--color-text-muted)",
                  fontSize: "0.85rem",
                }}
              >
                Достигнуто максимальное количество памяток ({MAX_NOTES})
              </Typography>
            )}
          </Stack>

          <Box sx={{ pt: 2 }}>
            <Button
              type="submit"
              disabled={isLoading}
              fullWidth
              sx={{
                backgroundColor: "var(--color-brand-primary)",
                color: "var(--foreground)",
                fontWeight: 700,
                py: 1.5,
                borderRadius: "12px",
                textTransform: "none",
                "&:hover": {
                  backgroundColor: "var(--color-brand-primary)",
                },
                "&.Mui-disabled": {
                  opacity: 0.6,
                  color: "var(--foreground)",
                },
              }}
            >
              {isLoading ? "Инициализация сессии..." : "Перейти к интервью"}
            </Button>
          </Box>
        </Stack>
      </Box>

      <AlertDialog
        isOpen={infoModal.isOpen}
        onClose={() => setInfoModal((prev) => ({ ...prev, isOpen: false }))}
        message={infoModal.message}
        tone={infoModal.type}
      />

      <ConfirmDialog
        isOpen={isInterviewConsentOpen}
        onClose={handleInterviewConsentClose}
        onConfirm={handleInterviewConsentConfirm}
        title="Напоминание об ответственности в AI Interview Copilot"
        confirmText="Продолжить"
        cancelText="Отмена"
        tone="info"
        message={
          <Stack spacing={2}>
            <Typography
              sx={{
                color: "var(--color-text-secondary)",
                fontSize: "0.95rem",
                lineHeight: 1.6,
              }}
            >
              Перед запуском интервью напоминаем: вы самостоятельно уведомляете
              участника интервью о записи, транскрипции и использовании
              ИИ‑подсказок AI Interview Copilot, а также получаете его согласие.
            </Typography>
            <Box
              component="ul"
              sx={{
                pl: 2.5,
                m: 0,
                color: "var(--color-text-muted)",
                display: "grid",
                gap: 1,
              }}
            >
              <Box component="li">
                Вы несёте ответственность за раскрытие любых персональных
                данных и иных конфиденциальных сведений в ходе интервью.
              </Box>
              <Box component="li">
                Вы используете материалы интервью только при наличии
                соответствующих прав и в рамках пользовательского соглашения и
                применимого законодательства.
              </Box>
            </Box>
            <Typography
              component="span"
              sx={{
                color: "var(--color-text-secondary)",
                fontSize: "0.9rem",
              }}
            >
              Напоминание: условия использования описаны в{" "}
              <MuiLink
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                underline="always"
                sx={{ color: "var(--color-brand-primary)" }}
              >
                пользовательском соглашении
              </MuiLink>{" "}
              AI Interview Copilot.
            </Typography>
          </Stack>
        }
      />

      <ConfirmDialog
        isOpen={lowMinutesModal.isOpen}
        onClose={() =>
          setLowMinutesModal({
            isOpen: false,
            warningMessage: "",
            minutesRemaining: 0,
          })
        }
        onConfirm={handleContinueAfterWarning}
        title="Внимание"
        tone="warning"
        confirmText="Всё равно продолжить"
        cancelText="Отмена"
        message={
          <div className="space-y-3">
            <p className="text-sm text-[color:var(--color-text-secondary)]">
              {lowMinutesModal.warningMessage}
            </p>
            <div className="rounded-lg border border-[color:var(--color-border-muted)] bg-[color:var(--color-brand-input)] p-3 text-sm text-[color:var(--color-text-muted)]">
              <span className="text-[color:var(--color-text-secondary)]">
                Оставшиеся минуты:
              </span>{" "}
              <span className="font-semibold text-[color:var(--color-text-info)]">
                {lowMinutesModal.minutesRemaining} мин
              </span>
            </div>
          </div>
        }
      />
    </Stack>
  );
};

export default InterviewForm;
