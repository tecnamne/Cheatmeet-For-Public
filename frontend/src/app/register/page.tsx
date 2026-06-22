"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  TextField,
  Stack,
  Box,
  Typography,
  Checkbox,
  FormControlLabel,
  Button,
} from "@mui/material";
import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import { AlertDialog } from "@/components/modals";
import {
  AuthLayoutMUI,
  ProgressBar,
  PasswordFieldMUI,
} from "@/components/auth";
import RegisterStepTransition from "@/components/auth/RegisterStepTransition";
import FormFieldError from "@/components/ui/FormFieldError";
import { AuthActionButton } from "@/components/ui";
import {
  registerStep1Schema,
  registerStep2Schema,
  registerStep3Schema,
  registerFullSchema,
  type RegisterStep1Data,
  type RegisterStep2Data,
  type RegisterStep3Data,
  type RegisterFullData,
} from "@/lib/validations/auth";
import { useAnonAuth } from "@/hooks/useAnonAuth";
import { trackEvent } from "@/lib/analytics";

export default function RegisterPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");

  // Track step views
  useEffect(() => {
    if (currentStep === 1) {
      trackEvent("auth_register_step1_viewed", {
        page_path: "/register",
        page_title: "Давайте знакомиться",
      });
    } else if (currentStep === 2) {
      trackEvent("auth_register_step2_viewed", {
        page_path: "/register",
        page_title: "Ваш email",
      });
    } else if (currentStep === 3) {
      trackEvent("auth_register_step3_viewed", {
        page_path: "/register",
        page_title: "Пароль и согласие",
      });
    }
  }, [currentStep]);
  const [isLoading, setIsLoading] = useState(false);

  // Anon Auth hook для регистрации с анонимными токенами
  const { register: registerWithCSRF } = useAnonAuth({
    onSuccess: (data: unknown) => {
      console.log("✅ Регистрация успешна:", data);

      trackEvent("auth_register_completed", {
        flow: "multistep",
      });

      setSuccessModal({
        isOpen: true,
        message:
          "Регистрация завершена успешно! Теперь вы можете войти в свой аккаунт.",
      });
    },
    onError: (error: string) => {
      console.error("❌ Ошибка регистрации:", error);
      // Ошибки обрабатываются в catch блоке handleRegisterSubmit
      // Здесь только логируем
    },
  });

  // Состояние для модальных окон
  const [errorModal, setErrorModal] = useState({
    isOpen: false,
    message: "",
    details: "",
  });
  const [successModal, setSuccessModal] = useState({
    isOpen: false,
    message: "",
  });
  const [alreadyRegisteredModal, setAlreadyRegisteredModal] = useState({
    isOpen: false,
    email: "",
  });
  const [queueLimitModal, setQueueLimitModal] = useState({
    isOpen: false,
    message: "",
  });
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [isStep3Mounted, setIsStep3Mounted] = useState(false);

  // React Hook Form для каждого шага
  const step1Form = useForm<RegisterStep1Data>({
    resolver: zodResolver(registerStep1Schema),
    mode: "onBlur", // Валидация только при потере фокуса
    defaultValues: { name: "" },
  });

  const step2Form = useForm<RegisterStep2Data>({
    resolver: zodResolver(registerStep2Schema),
    mode: "onBlur", // Валидация только при потере фокуса
    defaultValues: { email: "" },
  });

  const step3Form = useForm<RegisterStep3Data>({
    resolver: zodResolver(registerStep3Schema),
    mode: "onSubmit",
    defaultValues: {
      password: "",
      confirmPassword: "",
      agreeToPolicy: false,
      agreeToPersonalDataConsent: false,
    },
  });

  // Очищаем состояние формы при входе на шаг 3
  useEffect(() => {
    if (currentStep === 3) {
      setHasAttemptedSubmit(false);
      setIsStep3Mounted(false);
      step3Form.reset({
        password: "",
        confirmPassword: "",
        agreeToPolicy: false,
        agreeToPersonalDataConsent: false,
      });
      // Устанавливаем флаг монтирования через небольшую задержку
      setTimeout(() => {
        setIsStep3Mounted(true);
      }, 100);
    }
  }, [currentStep, step3Form]);

  const handleNext = async () => {
    let isValid = false;

    if (currentStep === 1) {
      isValid = await step1Form.trigger();
      if (isValid) {
        trackEvent("auth_register_step1_next_clicked", {
          from_step: 1,
          to_step: 2,
        });
      } else {
        trackEvent("auth_register_step1_failed", {
          error: "Validation failed",
          error_type: "validation",
        });
      }
    } else if (currentStep === 2) {
      isValid = await step2Form.trigger();
      if (isValid) {
        trackEvent("auth_register_step2_next_clicked", {
          from_step: 2,
          to_step: 3,
        });
      }
    }

    if (isValid) {
      const nextStep = currentStep + 1;

      if (nextStep === 3) {
        setHasAttemptedSubmit(false);
        setIsStep3Mounted(false);
        step3Form.clearErrors();
      }

      setDirection("forward");
      setCurrentStep(nextStep);
    }
  };

  const handlePrev = () => {
    if (currentStep === 3) {
      setHasAttemptedSubmit(false);
      setIsStep3Mounted(false);
      step3Form.clearErrors();
    }

    setDirection("backward");
    if (currentStep === 2) {
      trackEvent("auth_register_step2_back_clicked", {
        from_step: 2,
        to_step: 1,
      });
    } else if (currentStep === 3) {
      trackEvent("auth_register_step3_back_clicked", {
        from_step: 3,
        to_step: 2,
      });
    }
    setCurrentStep((prev) => prev - 1);
  };

  const handleRegisterSubmit = async (data: RegisterStep3Data) => {
    // Сначала валидируем данные шага 3
    const step3ValidationResult = registerStep3Schema.safeParse(data);

    if (!step3ValidationResult.success) {
      // Устанавливаем ошибки вручную для отображения
      step3ValidationResult.error.errors.forEach((error) => {
        const fieldName = error.path[0] as keyof RegisterStep3Data;
        step3Form.setError(fieldName, {
          type: "manual",
          message: error.message,
        });
      });
      return;
    }

    // Собираем данные со всех шагов
    const step1Data = step1Form.getValues();
    const step2Data = step2Form.getValues();

    const fullData: RegisterFullData = {
      ...step1Data,
      ...step2Data,
      ...data,
    };

    // Валидируем полные данные
    const validationResult = registerFullSchema.safeParse(fullData);
    if (!validationResult.success) {
      setErrorModal({
        isOpen: true,
        message: "Ошибка валидации данных",
        details: validationResult.error.errors.map((e) => e.message).join(", "),
      });
      return;
    }

    setIsLoading(true);
    try {
      console.log("🔐 Validated registration data:", validationResult.data);

      // Используем useAnonAuth для регистрации с анонимным CSRF токеном
      await registerWithCSRF({
        name: validationResult.data.name,
        email: validationResult.data.email,
        password: validationResult.data.password,
        confirm_password: validationResult.data.confirmPassword,
        experience: "junior", // Можно добавить поле для опыта в форму
        terms:
          validationResult.data.agreeToPolicy &&
          validationResult.data.agreeToPersonalDataConsent,
      });

      // Очистить формы после успешной регистрации
      step1Form.reset();
      step2Form.reset();
      step3Form.reset();
      setCurrentStep(1);
    } catch (error) {
      console.error("Ошибка регистрации:", error);

      if (error instanceof Error) {
        const errorMessage = error.message;

        // Проверяем специфические ошибки для показа кастомных модалок
        if (
          errorMessage.includes("Email already registered") ||
          errorMessage.includes("уже зарегистрирован")
        ) {
          setAlreadyRegisteredModal({
            isOpen: true,
            email: validationResult.data.email,
          });
          trackEvent("auth_register_step3_failed", {
            error: "email_already_registered",
            error_type: "validation_error",
          });
        } else if (
          errorMessage.includes("limits_exceeded") ||
          errorMessage.includes("очередь")
        ) {
          setQueueLimitModal({
            isOpen: true,
            message: errorMessage,
          });
          // Трекаем событие достижения лимита регистраций
          trackEvent("auth_register_step3_limit_returned", {
            limit_type: "registration_cap",
            message: errorMessage,
          });
          // Также трекаем failed для общей статистики
          trackEvent("auth_register_step3_failed", {
            error: errorMessage,
            error_type: "limit_exceeded",
          });
        } else {
          // Обычная ошибка - показываем в ErrorModal
          setErrorModal({
            isOpen: true,
            message: errorMessage,
            details: "",
          });
          trackEvent("auth_register_step3_failed", {
            error: errorMessage,
            error_type: "registration_error",
          });
        }
      } else {
        setErrorModal({
          isOpen: true,
          message: "Произошла неизвестная ошибка при регистрации",
          details: "",
        });
        trackEvent("auth_register_step3_failed", {
          error: "unknown_error",
          error_type: "registration_error",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Если не на шаге 3, игнорируем submit
    if (currentStep !== 3) {
      return;
    }

    // Игнорируем автоматический submit при монтировании
    if (!isStep3Mounted) {
      return;
    }

    // Устанавливаем флаг что пользователь попытался отправить форму
    setHasAttemptedSubmit(true);

    trackEvent("auth_register_step3_register_clicked", {
      button_id: "register_submit",
    });
    step3Form.handleSubmit(handleRegisterSubmit)();
  };

  const renderStep1 = () => (
    <Stack spacing={3}>
      <Box sx={{ textAlign: "center", mb: 2 }}>
        <Typography
          variant="h5"
          sx={{
            fontWeight: 600,
            background:
              "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            mb: 1,
          }}
        >
          Введите имя
        </Typography>
        <Typography variant="body2" sx={{ color: "var(--color-text-muted)" }}>
          Для персонализации
        </Typography>
      </Box>

      <Box>
        <TextField
          type="text"
          placeholder="Ваше имя"
          fullWidth
          {...step1Form.register("name")}
          error={
            !!(
              (step1Form.formState.touchedFields.name ||
                step1Form.formState.isSubmitted) &&
              step1Form.formState.errors.name
            )
          }
          onFocus={() => {
            trackEvent("auth_register_step1_name_field_clicked", {
              field_name: "name",
            });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleNext();
            }
          }}
          onChange={(e) => {
            step1Form.register("name").onChange(e);
            if (e.target.value) {
              trackEvent("auth_register_step1_name_filled", {
                field_name: "name",
                input_value: e.target.value,
              });
            }
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              backgroundColor: "var(--color-brand-input)",
              color: "var(--foreground)",
              "& fieldset": {
                borderColor:
                  (step1Form.formState.touchedFields.name ||
                    step1Form.formState.isSubmitted) &&
                  step1Form.formState.errors.name
                    ? "var(--color-signal-error)"
                    : "rgba(148, 163, 184, 0.5)",
              },
              "&:hover fieldset": {
                borderColor:
                  (step1Form.formState.touchedFields.name ||
                    step1Form.formState.isSubmitted) &&
                  step1Form.formState.errors.name
                    ? "var(--color-signal-error)"
                    : "rgba(148, 163, 184, 0.5)",
              },
              "&.Mui-focused fieldset": {
                borderColor:
                  (step1Form.formState.touchedFields.name ||
                    step1Form.formState.isSubmitted) &&
                  step1Form.formState.errors.name
                    ? "var(--color-signal-error)"
                    : "rgba(148, 163, 184, 0.6)",
                borderWidth: "1px",
              },
            },
            "& input::placeholder": {
              color: "rgba(148, 163, 184, 0.5)",
              opacity: 1,
            },
          }}
        />
        {(step1Form.formState.touchedFields.name ||
          step1Form.formState.isSubmitted) && (
          <FormFieldError error={step1Form.formState.errors.name} />
        )}
        <Typography
          variant="caption"
          sx={{
            display: "block",
            mt: 1,
            color:
              (step1Form.formState.touchedFields.name ||
                step1Form.formState.isSubmitted) &&
              step1Form.formState.errors.name
                ? "var(--color-signal-error)"
                : "rgba(148, 163, 184, 0.6)",
          }}
        >
          До 20 символов, только буквы без спецзнаков
        </Typography>
      </Box>
    </Stack>
  );

  const renderStep2 = () => (
    <Stack spacing={3}>
      <Box sx={{ textAlign: "center", mb: 2 }}>
        <Typography
          variant="h5"
          sx={{
            fontWeight: 600,
            background:
              "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            mb: 1,
          }}
        >
          Ваш email
        </Typography>
        <Typography variant="body2" sx={{ color: "var(--color-text-muted)" }}>
          Это будет ваш логин для входа
        </Typography>
      </Box>

      <Box>
        <TextField
          type="email"
          placeholder="example@mail.com"
          fullWidth
          {...step2Form.register("email")}
          error={
            !!(
              (step2Form.formState.touchedFields.email ||
                step2Form.formState.isSubmitted) &&
              step2Form.formState.errors.email
            )
          }
          onFocus={() => {
            trackEvent("auth_register_step2_email_field_clicked", {
              field_name: "email",
            });
          }}
          onChange={(e) => {
            step2Form.register("email").onChange(e);
            if (e.target.value) {
              trackEvent("auth_register_step2_email_filled", {
                field_name: "email",
                input_value: e.target.value,
              });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleNext();
            }
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              backgroundColor: "var(--color-brand-input)",
              color: "var(--foreground)",
              "& fieldset": {
                borderColor:
                  (step2Form.formState.touchedFields.email ||
                    step2Form.formState.isSubmitted) &&
                  step2Form.formState.errors.email
                    ? "var(--color-signal-error)"
                    : "rgba(148, 163, 184, 0.5)",
              },
              "&:hover fieldset": {
                borderColor:
                  (step2Form.formState.touchedFields.email ||
                    step2Form.formState.isSubmitted) &&
                  step2Form.formState.errors.email
                    ? "var(--color-signal-error)"
                    : "rgba(148, 163, 184, 0.5)",
              },
              "&.Mui-focused fieldset": {
                borderColor:
                  (step2Form.formState.touchedFields.email ||
                    step2Form.formState.isSubmitted) &&
                  step2Form.formState.errors.email
                    ? "var(--color-signal-error)"
                    : "rgba(148, 163, 184, 0.6)",
                borderWidth: "1px",
              },
            },
            "& input::placeholder": {
              color: "rgba(148, 163, 184, 0.5)",
              opacity: 1,
            },
          }}
        />
        {(step2Form.formState.touchedFields.email ||
          step2Form.formState.isSubmitted) && (
          <FormFieldError error={step2Form.formState.errors.email} />
        )}
        <Typography
          variant="caption"
          sx={{
            display: "block",
            mt: 1,
            color:
              (step2Form.formState.touchedFields.email ||
                step2Form.formState.isSubmitted) &&
              step2Form.formState.errors.email
                ? "var(--color-signal-error)"
                : "rgba(148, 163, 184, 0.6)",
          }}
        >
          Никакого спама, только важные уведомления
        </Typography>
      </Box>
    </Stack>
  );

  const renderStep3 = () => {
    const { errors } = step3Form.formState;

    // Показываем ошибки ТОЛЬКО если пользователь нажал кнопку "Зарегистрироваться"
    const showErrors = hasAttemptedSubmit;

    const shouldShowPasswordError = showErrors && Boolean(errors.password);
    const shouldShowConfirmError =
      showErrors && Boolean(errors.confirmPassword);
    const shouldShowPolicyError = showErrors && Boolean(errors.agreeToPolicy);
    const shouldShowPersonalDataConsentError =
      showErrors && Boolean(errors.agreeToPersonalDataConsent);

    return (
      <Stack spacing={3}>
        <Box sx={{ textAlign: "center", mb: 2 }}>
          <Typography
            variant="h5"
            sx={{
              fontWeight: 600,
              background:
                "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              mb: 1,
            }}
          >
            Пароль и согласия
          </Typography>
          <Typography variant="body2" sx={{ color: "var(--color-text-muted)" }}>
            Последний шаг к созданию аккаунта
          </Typography>
        </Box>

        <Box>
          <PasswordFieldMUI
            placeholder="Пароль"
            registerProps={step3Form.register("password")}
            error={shouldShowPasswordError}
            onFocus={() => {
              trackEvent("auth_register_step3_password_field_clicked", {
                field_name: "password",
              });
            }}
          />
          {shouldShowPasswordError && (
            <FormFieldError error={errors.password} />
          )}
        </Box>

        <Box>
          <PasswordFieldMUI
            placeholder="Повторите пароль"
            registerProps={step3Form.register("confirmPassword")}
            error={shouldShowConfirmError}
            onFocus={() => {
              trackEvent("auth_register_step3_password_repeat_field_clicked", {
                field_name: "password_repeat",
              });
            }}
          />
          {shouldShowConfirmError && (
            <FormFieldError error={errors.confirmPassword} />
          )}
        </Box>

        {/* Чекбоксы согласий */}
        <Box>
          <FormControlLabel
            control={
              <Checkbox
                {...step3Form.register("agreeToPolicy")}
                onChange={(e) => {
                  step3Form.register("agreeToPolicy").onChange(e);
                  if (e.target.checked) {
                    trackEvent("auth_register_step3_consent_enabled", {
                      checkbox_id: "personal_data_consent",
                      value: true,
                    });
                  } else {
                    trackEvent("auth_register_step3_consent_disabled", {
                      checkbox_id: "personal_data_consent",
                      value: false,
                    });
                  }
                }}
                sx={{
                  color: shouldShowPolicyError
                    ? "var(--color-signal-error)"
                    : "var(--color-text-muted)",
                  "&.Mui-checked": {
                    color: "var(--color-brand-primary)",
                  },
                }}
              />
            }
            label={
              <Typography
                variant="body2"
                sx={{
                  color: shouldShowPolicyError
                    ? "var(--color-signal-error)"
                    : "var(--color-text-muted)",
                  fontSize: "0.875rem",
                }}
              >
                Соглашаюсь с{" "}
                <Link
                  href="/terms"
                  style={{
                    color: "var(--color-brand-primary)",
                    textDecoration: "none",
                  }}
                >
                  пользовательским соглашением
                </Link>{" "}
                и{" "}
                <Link
                  href="/consent"
                  style={{
                    color: "var(--color-brand-primary)",
                    textDecoration: "none",
                  }}
                >
                  политикой обработки персональных данных
                </Link>
              </Typography>
            }
            sx={{ alignItems: "flex-start", ml: 0 }}
          />
          {shouldShowPolicyError && (
            <FormFieldError error={errors.agreeToPolicy} />
          )}
        </Box>
        <Box>
          <FormControlLabel
            control={
              <Checkbox
                {...step3Form.register("agreeToPersonalDataConsent")}
                onChange={(e) => {
                  step3Form.register("agreeToPersonalDataConsent").onChange(e);
                  if (e.target.checked) {
                    trackEvent("auth_register_step3_consent_enabled", {
                      checkbox_id: "personal_data_consent",
                      value: true,
                    });
                  } else {
                    trackEvent("auth_register_step3_consent_disabled", {
                      checkbox_id: "personal_data_consent",
                      value: false,
                    });
                  }
                }}
                sx={{
                  color: shouldShowPersonalDataConsentError
                    ? "var(--color-signal-error)"
                    : "var(--color-text-muted)",
                  "&.Mui-checked": {
                    color: "var(--color-brand-primary)",
                  },
                }}
              />
            }
            label={
              <Typography
                variant="body2"
                sx={{
                  color: shouldShowPersonalDataConsentError
                    ? "var(--color-signal-error)"
                    : "var(--color-text-muted)",
                  fontSize: "0.875rem",
                }}
              >
                Даю{" "}
                <Link
                  href="/personal-data-consent"
                  style={{
                    color: "var(--color-brand-primary)",
                    textDecoration: "none",
                  }}
                >
                  согласие на обработку персональных данных
                </Link>
              </Typography>
            }
            sx={{ alignItems: "flex-start", ml: 0 }}
          />
          {shouldShowPersonalDataConsentError && (
            <FormFieldError error={errors.agreeToPersonalDataConsent} />
          )}
        </Box>
      </Stack>
    );
  };

  return (
    <>
      <AlertDialog
        isOpen={errorModal.isOpen}
        onClose={() =>
          setErrorModal({ isOpen: false, message: "", details: "" })
        }
        message={errorModal.message}
        details={errorModal.details}
        tone="error"
      />

      <AlertDialog
        isOpen={successModal.isOpen}
        onClose={() => setSuccessModal({ isOpen: false, message: "" })}
        message={successModal.message}
        tone="success"
        confirmText="Перейти к входу"
        onConfirm={() => {
          setSuccessModal({ isOpen: false, message: "" });
          window.location.href = "/login";
        }}
      />

      <AlertDialog
        isOpen={alreadyRegisteredModal.isOpen}
        onClose={() => setAlreadyRegisteredModal({ isOpen: false, email: "" })}
        title="Пользователь уже существует"
        tone="info"
        actions={
          <Stack direction="column" spacing={1.5} sx={{ width: "100%" }}>
            <Button
              component={Link}
              href="/login"
              fullWidth
              sx={{
                backgroundColor: "var(--color-brand-primary)",
                color: "var(--foreground)",
                textTransform: "none",
                fontWeight: 600,
                borderRadius: 2,
                "&:hover": {
                  backgroundColor: "var(--color-primary-90)",
                },
              }}
            >
              Войти в аккаунт
            </Button>
            <Button
              component={Link}
              href="/forgot-password"
              fullWidth
              sx={{
                backgroundColor: "var(--color-surface-ghost)",
                color: "var(--color-text-secondary)",
                textTransform: "none",
                fontWeight: 600,
                borderRadius: 2,
                border: "1px solid var(--color-border-muted)",
                "&:hover": {
                  backgroundColor: "var(--color-surface-ghost-strong)",
                },
              }}
            >
              Забыли пароль?
            </Button>
          </Stack>
        }
        message={
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Typography sx={{ color: "var(--color-text-secondary)" }}>
              Аккаунт с email{" "}
              <Box component="span" sx={{ color: "var(--color-text-info)" }}>
                {alreadyRegisteredModal.email}
              </Box>{" "}
              уже зарегистрирован в нашей системе.
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}
            >
              Если это не ваш email, попробуйте зарегистрироваться с другим
              адресом.
            </Typography>
          </Box>
        }
      />

      <AlertDialog
        isOpen={queueLimitModal.isOpen}
        onClose={() => setQueueLimitModal({ isOpen: false, message: "" })}
        title="Вы в очереди"
        tone="info"
        confirmText="Вернуться на главную"
        onConfirm={() => {
          setQueueLimitModal({ isOpen: false, message: "" });
          window.location.href = "/";
        }}
        message={
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography sx={{ color: "var(--color-text-secondary)" }}>
              {queueLimitModal.message}
            </Typography>
            <Box
              sx={{
                backgroundColor: "var(--color-brand-input)",
                border: "1px solid var(--color-border-muted)",
                borderRadius: 2,
                p: 2,
              }}
            >
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontWeight: 600,
                  mb: 1,
                }}
              >
                Что дальше?
              </Typography>
              <Box
                component="ul"
                sx={{
                  pl: 2,
                  color: "var(--color-text-muted)",
                  fontSize: "0.9rem",
                }}
              >
                <li>Мы сохранили ваши данные</li>
                <li>Отправим приглашение на ваш email</li>
                <li>Уведомим о запуске новых возможностей</li>
              </Box>
            </Box>
          </Box>
        }
      />

      <AuthLayoutMUI
        title=""
        subtitle=""
        onBackClick={() => {
          if (currentStep === 1) {
            trackEvent("auth_register_step1_home_clicked", {
              from_step: 1,
              to_path: "/",
            });
          } else if (currentStep === 2) {
            trackEvent("auth_register_step2_home_clicked", {
              from_step: 2,
              to_path: "/",
            });
          } else {
            trackEvent("auth_register_step3_home_clicked", {
              from_step: 3,
              to_path: "/",
            });
          }
        }}
      >
        <ProgressBar currentStep={currentStep} totalSteps={3} />

        {currentStep !== 3 ? (
          <form noValidate onSubmit={(e) => e.preventDefault()}>
            <RegisterStepTransition stepKey={currentStep} direction={direction}>
              {currentStep === 1 && renderStep1()}
              {currentStep === 2 && renderStep2()}
            </RegisterStepTransition>

            {/* Навигационные кнопки */}
            <Stack
              direction="row"
              justifyContent={currentStep > 1 ? "space-between" : "center"}
              spacing={2}
              sx={{ mt: 4 }}
            >
              {currentStep > 1 && (
                <AuthActionButton
                  variantType="secondary"
                  onClick={handlePrev}
                  startIcon={<ChevronLeft sx={{ fontSize: 16 }} />}
                >
                  Назад
                </AuthActionButton>
              )}

              <AuthActionButton
                variantType="primary"
                onClick={handleNext}
                endIcon={<ChevronRight sx={{ fontSize: 16 }} />}
              >
                Далее
              </AuthActionButton>
            </Stack>
          </form>
        ) : (
          <form noValidate onSubmit={handleFormSubmit}>
            <RegisterStepTransition stepKey={currentStep} direction={direction}>
              {renderStep3()}
            </RegisterStepTransition>

            {/* Навигационные кнопки */}
            <Stack
              direction="row"
              justifyContent="space-between"
              spacing={2}
              sx={{ mt: 4 }}
            >
              <AuthActionButton
                variantType="secondary"
                onClick={handlePrev}
                startIcon={<ChevronLeft sx={{ fontSize: 16 }} />}
              >
                Назад
              </AuthActionButton>

              <AuthActionButton
                type="submit"
                variantType="primary"
                disabled={isLoading}
              >
                {isLoading ? "Регистрируем..." : "Регистрация"}
              </AuthActionButton>
            </Stack>
          </form>
        )}

        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Typography variant="body2" sx={{ color: "var(--color-text-muted)" }}>
            Уже есть аккаунт?{" "}
            <Link
              href="/login"
              onClick={() => {
                if (currentStep === 1) {
                  trackEvent("auth_register_step1_login_clicked", {
                    from_step: 1,
                    to_path: "/login",
                  });
                } else if (currentStep === 2) {
                  trackEvent("auth_register_step2_login_clicked", {
                    from_step: 2,
                    to_path: "/login",
                  });
                } else {
                  trackEvent("auth_register_step3_login_clicked", {
                    from_step: 3,
                    to_path: "/login",
                  });
                }
              }}
              style={{
                color: "var(--color-brand-primary)",
                textDecoration: "none",
                fontWeight: 500,
              }}
            >
              Войти
            </Link>
          </Typography>
        </Box>
      </AuthLayoutMUI>
    </>
  );
}
