"use client";

import { useState, useEffect, Suspense, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  resetPasswordSchema,
  type ResetPasswordFormData,
} from "@/lib/validations/auth";
import Link from "next/link";
import {
  CircularProgress,
  Button,
  Stack,
  Box,
  Typography,
} from "@mui/material";
import { AlertDialog } from "@/components/modals";
import { AuthLayoutMUI, PasswordFieldMUI } from "@/components/auth";
import FormFieldError from "@/components/ui/FormFieldError";
import { ValidationError } from "@/types/auth";
import { secureFetch } from "@/lib/secureFetch";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isLoading, setIsLoading] = useState(false);
  const [isValidatingToken, setIsValidatingToken] = useState(true);
  const [resetToken, setResetToken] = useState("");
  const hasValidatedToken = useRef(false);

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

  // Инициализация react-hook-form с Zod валидацией
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onChange",
    defaultValues: {
      token: "",
      password: "",
      confirmPassword: "",
    },
  });

  // Извлекаем токен из URL при загрузке страницы
  useEffect(() => {
    let cleanUrlTimeoutId: ReturnType<typeof setTimeout> | null = null;

    // Если уже валидировали токен, не запускаем повторно
    if (hasValidatedToken.current) {
      setIsValidatingToken(false);
      return;
    }

    const extractToken = (): string | null => {
      // Попытка 1: через searchParams (Next.js)
      const fromSearchParams = searchParams?.get("token");
      console.log('[Token Debug] searchParams.get("token"):', fromSearchParams);

      if (fromSearchParams && fromSearchParams.trim() !== "") {
        return fromSearchParams.trim();
      }

      // Попытка 2: через window.location (fallback)
      if (typeof window !== "undefined") {
        console.log(
          "[Token Debug] window.location.href:",
          window.location.href,
        );
        console.log(
          "[Token Debug] window.location.search:",
          window.location.search,
        );

        const params = new URLSearchParams(window.location.search);
        const fromWindow = params.get("token");
        console.log('[Token Debug] URLSearchParams.get("token"):', fromWindow);

        if (fromWindow && fromWindow.trim() !== "") {
          return fromWindow.trim();
        }
      }

      return null;
    };

    const token = extractToken();
    console.log("[Token Debug] Final extracted token:", token);

    if (token) {
      console.log("[Token Debug] Token found, applying...");
      hasValidatedToken.current = true;
      setResetToken(token);
      setValue("token", token, { shouldValidate: true });
      setIsValidatingToken(false);

      // Очищаем URL для безопасности
      if (typeof window !== "undefined") {
        cleanUrlTimeoutId = setTimeout(() => {
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete("token");
            window.history.replaceState({}, document.title, url.pathname);
            console.log("[Token Debug] URL cleaned");
          } catch (error) {
            console.warn("[Token Debug] Failed to clean URL:", error);
          }
        }, 1000);
      }
    } else {
      console.warn("[Token Debug] No token found in URL");
      setErrorModal({
        isOpen: true,
        message: "Недействительная ссылка",
        details:
          "Токен восстановления не найден в ссылке. Проверьте правильность ссылки из email.",
      });
      setIsValidatingToken(false);
    }

    return () => {
      if (cleanUrlTimeoutId) {
        clearTimeout(cleanUrlTimeoutId);
      }
    };
  }, [searchParams, setValue]);

  const onSubmit = async (data: ResetPasswordFormData) => {
    setIsLoading(true);

    try {
      // Отправляем JSON запрос согласно API спецификации
      const response = await secureFetch(`/api/auth/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token: data.token,
          new_password: data.password,
        }),
        csrfScope: "auth.reset-password",
      });

      if (!response.ok) {
        const errorText = await response.text();

        console.error("Backend error:", response.status, errorText);

        try {
          const errorData = JSON.parse(errorText);

          // Обрабатываем специфичные ошибки бэкенда
          if (response.status === 400) {
            if (
              errorData.detail?.includes("Недействительный или истекший токен")
            ) {
              throw new Error(
                "Ссылка для восстановления пароля недействительна или истекла. Запросите новую ссылку.",
              );
            }
            if (errorData.detail?.includes("Пароль должен содержать минимум")) {
              throw new Error("Пароль должен содержать минимум 8 символов");
            }
          }

          // Обрабатываем ошибки валидации (422)
          if (response.status === 422 && errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              const tokenError = errorData.detail.find((err: ValidationError) =>
                err.loc?.includes("token"),
              );
              const passwordError = errorData.detail.find(
                (err: ValidationError) => err.loc?.includes("new_password"),
              );

              if (tokenError) {
                throw new Error("Недействительный токен восстановления");
              }
              if (passwordError) {
                throw new Error("Проверьте правильность введенного пароля");
              }
            }
            throw new Error("Проверьте правильность введенных данных");
          }

          throw new Error(
            errorData.detail ||
              errorData.message ||
              `Ошибка ${response.status}`,
          );
        } catch (parseError) {
          if (
            parseError instanceof Error &&
            parseError.message !== `Ошибка ${response.status}`
          ) {
            throw parseError;
          }
          throw new Error(
            `Ошибка сервера: ${response.status} ${response.statusText}`,
          );
        }
      }

      const responseData = await response.json();

      setSuccessModal({
        isOpen: true,
        message:
          responseData.message ||
          "Пароль успешно изменен. Теперь вы можете войти в систему с новым паролем.",
      });
    } catch (error) {
      console.error("Ошибка сброса пароля:", error);

      if (error instanceof Error) {
        setErrorModal({
          isOpen: true,
          message: "Ошибка сброса пароля",
          details: error.message,
        });
      } else {
        setErrorModal({
          isOpen: true,
          message: "Произошла неизвестная ошибка при сбросе пароля",
          details: "",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Показываем загрузку при валидации токена
  if (isValidatingToken) {
    return (
      <AuthLayoutMUI title="Сброс пароля" subtitle="Проверяем ссылку...">
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress sx={{ color: "var(--color-brand-primary)" }} />
        </Box>
      </AuthLayoutMUI>
    );
  }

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
        confirmText="Войти в систему"
        onConfirm={() => {
          setSuccessModal({ isOpen: false, message: "" });
          router.push("/login");
        }}
      />

      <AuthLayoutMUI title="Сброс пароля" subtitle="Введите новый пароль">
        <Stack
          component="form"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          spacing={3}
        >
          <input
            type="hidden"
            value={resetToken}
            readOnly
            {...register("token")}
          />

          <Box>
            <PasswordFieldMUI
              label="Новый пароль"
              placeholder="Введите новый пароль"
              registerProps={register("password")}
              error={!!errors.password}
              disabled={isLoading}
            />
            <FormFieldError error={errors.password} />
          </Box>

          <Box>
            <PasswordFieldMUI
              label="Подтвердите пароль"
              placeholder="Повторите новый пароль"
              registerProps={register("confirmPassword")}
              error={!!errors.confirmPassword}
              disabled={isLoading}
            />
            <FormFieldError error={errors.confirmPassword} />
          </Box>

          <Typography
            variant="body2"
            sx={{
              color: "var(--color-text-muted)",
              fontSize: "0.875rem",
            }}
          >
            Пароль должен содержать минимум 8 символов
          </Typography>

          <Button
            type="submit"
            disabled={isLoading}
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
              "&:hover": {
                background:
                  "linear-gradient(90deg, var(--color-primary-90), color-mix(in srgb, var(--color-primary-90) 70%, var(--foreground)))",
              },
              "&.Mui-disabled": {
                opacity: 0.5,
                color: "var(--foreground)",
              },
            }}
          >
            {isLoading ? "Сброс пароля..." : "Сбросить пароль"}
          </Button>
        </Stack>

        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Typography
            variant="body2"
            sx={{
              color: "var(--color-text-muted)",
              fontSize: "0.875rem",
            }}
          >
            Вспомнили пароль?{" "}
            <Button
              component={Link}
              href="/login"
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
              Войти в систему
            </Button>
          </Typography>
        </Box>
      </AuthLayoutMUI>
    </>
  );
}

// Компонент загрузки для Suspense fallback
function ResetPasswordLoading() {
  return (
    <AuthLayoutMUI title="Сброс пароля" subtitle="Загрузка...">
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress sx={{ color: "var(--color-brand-primary)" }} />
      </Box>
    </AuthLayoutMUI>
  );
}

// Основной экспортируемый компонент с Suspense boundary
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordLoading />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
