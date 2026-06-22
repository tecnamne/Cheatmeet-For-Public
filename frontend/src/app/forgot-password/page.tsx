"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormData,
} from "@/lib/validations/auth";
import Link from "next/link";
import { TextField, Button, Box, Typography, Stack } from "@mui/material";
import { AlertDialog } from "@/components/modals";
import { AuthLayoutMUI } from "@/components/auth";
import FormFieldError from "@/components/ui/FormFieldError";
import { useAnonAuth } from "@/hooks/useAnonAuth";
import { trackEvent } from "@/lib/analytics";

export default function ForgotPasswordPage() {
  // Track page view
  useEffect(() => {
    trackEvent("auth_forgot_viewed", {
      page_path: "/forgot-password",
      page_title: "Забыли пароль",
    });
  }, []);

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

  const { forgotPassword, isLoading } = useAnonAuth({
    onError: (errorMessage) => {
      setErrorModal({
        isOpen: true,
        message: errorMessage,
        details: "",
      });
    },
    onSuccess: (data) => {
      console.log("🔐 Forgot password request successful:", data);
      const responseData = data as { message?: string };
      setSuccessModal({
        isOpen: true,
        message:
          responseData.message ||
          "Если указанный email зарегистрирован в системе, на него будет отправлено письмо с инструкциями по восстановлению пароля.",
      });
    },
  });

  // Инициализация react-hook-form с Zod валидацией
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onChange",
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    console.log("📧 Validated form data:", data);

    trackEvent("auth_forgot_send_link_clicked", {
      button_id: "forgot_send_link",
    });

    try {
      console.log("Starting CSRF-protected forgot password process with:", {
        email: data.email,
      });

      // Используем CSRF-защищенный forgot password
      await forgotPassword(data.email);
    } catch (error) {
      console.error("Ошибка восстановления пароля:", error);
      // Ошибка уже обработана в onError callback хука
    }
  };

  const handleBackClick = () => {
    trackEvent("auth_forgot_back_clicked", {
      from_path: "/forgot-password",
      to_path: "/",
    });
  };

  const handleReturnToLoginClick = () => {
    trackEvent("auth_forgot_return_to_login_clicked", {
      from_path: "/forgot-password",
      to_path: "/login",
    });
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
        confirmText="Вернуться ко входу"
        onConfirm={() => {
          setSuccessModal({ isOpen: false, message: "" });
          window.location.href = "/login";
        }}
      />

      <AuthLayoutMUI
        title="Забыли пароль?"
        subtitle="Укажите ваш email"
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
              onFocus={() => {
                trackEvent("auth_forgot_email_field_clicked", {
                  field_name: "email",
                });
              }}
              onChange={(e) => {
                register("email").onChange(e);
                if (e.target.value) {
                  trackEvent("auth_forgot_email_filled", {
                    field_name: "email",
                    input_value: e.target.value,
                  });
                }
              }}
              disabled={isLoading}
              fullWidth
              error={!!errors.email}
              sx={{
                "& .MuiOutlinedInput-root": {
                  backgroundColor: "var(--color-brand-input)",
                  color: "var(--foreground)",
                  "& fieldset": {
                    borderColor: "var(--color-border-stronger)",
                  },
                  "&:hover fieldset": {
                    borderColor:
                      "color-mix(in srgb, var(--color-brand-primary) 50%, transparent)",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: "var(--color-brand-primary)",
                    borderWidth: "2px",
                  },
                },
                "& input::placeholder": {
                  color: "var(--color-text-muted)",
                  opacity: 1,
                },
              }}
            />
            <FormFieldError error={errors.email} />
          </Box>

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
            {isLoading ? "Отправляем..." : "Отправить ссылку"}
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
            Вспомнили?{" "}
            <Button
              component={Link}
              href="/login"
              onClick={handleReturnToLoginClick}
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
              Вернуться ко входу
            </Button>
          </Typography>
        </Box>
      </AuthLayoutMUI>
    </>
  );
}
