"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TextField, Button, Stack, Box, Typography } from "@mui/material";
import { AlertDialog } from "@/components/modals";
import { AuthLayoutMUI, PasswordFieldMUI } from "@/components/auth";
import { loginSchema, type LoginFormData } from "@/lib/validations/auth";
import FormFieldError from "@/components/ui/FormFieldError";

import type { LoginResponse } from "@/types/auth";
import { useAnonAuth } from "@/hooks/useAnonAuth";
import { trackEvent } from "@/lib/analytics";

export default function LoginPage() {
  // Track page view
  useEffect(() => {
    trackEvent("auth_login_viewed", {
      page_path: "/login",
      page_title: "Вход",
    });
  }, []);
  const [errorModal, setErrorModal] = useState<{
    isOpen: boolean;
    message: string;
    details?: string;
  }>({
    isOpen: false,
    message: "",
    details: undefined,
  });
  const [queueLimitModal, setQueueLimitModal] = useState({
    isOpen: false,
    message: "",
  });

  const router = useRouter();

  // Anon Auth хук
  const { login, isLoading } = useAnonAuth({
    onError: (errorMessage) => {
      trackEvent("auth_login_failed", {
        error: errorMessage,
        error_type: "auth_error",
      });
      setErrorModal({
        isOpen: true,
        message: errorMessage,
        details: undefined,
      });
    },
    onSuccess: (data) => {
      console.log("🔐 Login onSuccess callback called with data:", data);
      const responseData = data as LoginResponse;

      // Проверяем, находится ли пользователь в очереди
      if (
        responseData.access_token === null &&
        responseData.action === "queue_notification"
      ) {
        console.log("🔐 User in queue, showing queue modal");
        setQueueLimitModal({
          isOpen: true,
          message:
            responseData.message ||
            "Вы находитесь в очереди. Мы уведомим вас, когда авторизация будет доступна.",
        });
        return;
      }

      // Проверяем успешность логина по наличию access_token
      if (responseData.access_token) {
        console.log("🔐 Login successful, redirecting to dashboard...");
        trackEvent("auth_login_completed", {
          method: "password",
        });
        if (typeof window !== "undefined") {
          window.__lastLoginSuccessTs = Date.now();
        }
        router.push("/dashboard");
        return;
      }

      console.log(
        "🔐 Login response does not contain access_token:",
        responseData,
      );
    },
  });

  // Инициализация react-hook-form с Zod валидацией
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: "onChange",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    console.log("🔐 Validated form data:", data);

    trackEvent("auth_login_submitted", {
      button_id: "login_submit",
    });

    try {
      console.log("Starting CSRF-protected login process with:", {
        email: data.email,
      });

      // Используем CSRF-защищенный login
      await login(data.email, data.password);
    } catch (error) {
      console.error("Ошибка входа:", error);
      // Ошибка уже обработана в onError callback хука
    }
  };

  const handleBackClick = () => {
    trackEvent("auth_login_back_clicked", {
      from_path: "/login",
      to_path: "/",
    });
  };

  const handleForgotClick = () => {
    trackEvent("auth_login_forgot_clicked", {
      from_path: "/login",
      to_path: "/forgot-password",
    });
  };

  const handleRegisterClick = () => {
    trackEvent("auth_login_register_clicked", {
      from_path: "/login",
      to_path: "/register",
    });
  };

  return (
    <>
      <AlertDialog
        isOpen={errorModal.isOpen}
        onClose={() =>
          setErrorModal({ isOpen: false, message: "", details: undefined })
        }
        title="Ошибка входа"
        message={errorModal.message}
        details={errorModal.details}
        tone="error"
      />

      <AlertDialog
        isOpen={queueLimitModal.isOpen}
        onClose={() => setQueueLimitModal({ isOpen: false, message: "" })}
        title="Вы в очереди"
        tone="info"
        confirmText="Вернуться на главную"
        onConfirm={() => {
          setQueueLimitModal({ isOpen: false, message: "" });
          router.push("/");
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
        title="Вход"
        subtitle="Введите свои email и пароль"
        onBackClick={handleBackClick}
      >
        <Stack
          component="form"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          spacing={3}
        >
          <Box>
            <TextField
              type="email"
              placeholder="Email"
              {...register("email")}
              onChange={(e) => {
                register("email").onChange(e);
                if (e.target.value) {
                  trackEvent("auth_login_email_filled", {
                    field_name: "email",
                    input_value: e.target.value,
                  });
                }
              }}
              fullWidth
              error={!!errors.email}
              sx={{
                "& .MuiOutlinedInput-root": {
                  backgroundColor: "var(--color-brand-input)",
                  color: "var(--foreground)",
                  "& fieldset": {
                    borderColor: errors.email
                      ? "var(--color-signal-error)"
                      : "rgba(148, 163, 184, 0.5)",
                  },
                  "&:hover fieldset": {
                    borderColor: errors.email
                      ? "var(--color-signal-error)"
                      : "rgba(148, 163, 184, 0.5)",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: errors.email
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
            <FormFieldError error={errors.email} />
          </Box>

          <Box>
            <PasswordFieldMUI
              placeholder="Пароль"
              registerProps={register("password")}
              error={!!errors.password}
              sx={{
                "& .MuiOutlinedInput-root": {
                  "& fieldset": {
                    borderColor: errors.password
                      ? "var(--color-signal-error)"
                      : "rgba(148, 163, 184, 0.5)",
                  },
                  "&:hover fieldset": {
                    borderColor: errors.password
                      ? "var(--color-signal-error)"
                      : "rgba(148, 163, 184, 0.5)",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: errors.password
                      ? "var(--color-signal-error)"
                      : "rgba(148, 163, 184, 0.6)",
                    borderWidth: "1px",
                  },
                },
              }}
              onChange={(value) => {
                if (value) {
                  trackEvent("auth_login_password_filled", {
                    field_name: "password",
                    input_length: value.length,
                  });
                }
              }}
            />
            <FormFieldError error={errors.password} />
          </Box>

          <Button
            type="submit"
            disabled={isLoading || !isValid}
            fullWidth
            sx={{
              py: 1.5,
              background:
                "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
              color: "var(--foreground)",
              fontSize: "1rem",
              fontWeight: 500,
              textTransform: "none",
              borderRadius: "8px",
              boxShadow:
                "0 10px 15px -3px color-mix(in srgb, var(--color-brand-bg) 60%, transparent)",
              "&.Mui-disabled": {
                opacity: 0.5,
                color: "var(--foreground)",
              },
            }}
          >
            {isLoading ? "Вход..." : "Войти"}
          </Button>
        </Stack>

        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Button
            component={Link}
            href="/forgot-password"
            onClick={handleForgotClick}
            sx={{
              color: "var(--color-brand-primary)",
              fontSize: "0.875rem",
              fontWeight: 500,
              textTransform: "none",
              "&:hover": {
                color: "var(--color-primary-90)",
                backgroundColor: "transparent",
              },
            }}
          >
            Забыли пароль?
          </Button>
        </Box>

        <Box sx={{ mt: 2, textAlign: "center" }}>
          <Typography
            variant="body2"
            sx={{
              color: "var(--color-text-muted)",
              fontSize: "0.875rem",
            }}
          >
            Нет аккаунта?{" "}
            <Button
              component={Link}
              href="/register"
              onClick={handleRegisterClick}
              sx={{
                color: "var(--color-brand-primary)",
                fontWeight: 500,
                textTransform: "none",
                p: 0,
                minWidth: "auto",
                "&:hover": {
                  color: "var(--color-primary-90)",
                  backgroundColor: "transparent",
                },
              }}
            >
              Зарегистрироваться
            </Button>
          </Typography>
        </Box>
      </AuthLayoutMUI>
    </>
  );
}
