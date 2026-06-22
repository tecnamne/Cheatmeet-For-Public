"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  recoverAccountSchema,
  type RecoverAccountFormData,
} from "@/lib/validations/auth";
import { TextField, Button, Stack, Box } from "@mui/material";
import { AuthLayoutMUI, PasswordFieldMUI } from "@/components/auth";
import { AlertDialog } from "@/components/modals";
import FormFieldError from "@/components/ui/FormFieldError";
import { useAnonAuth } from "@/hooks/useAnonAuth";

function RecoverAccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Anon Auth хук
  const { recoverAccount, isLoading } = useAnonAuth({
    onError: (errorMessage: string) => {
      setErrorMessage(errorMessage);
      setShowErrorModal(true);
    },
    onSuccess: (data: unknown) => {
      console.log("🔐 Account recovery successful:", data);
      setShowSuccessModal(true);
      // Перенаправляем на страницу входа через 3 секунды
      setTimeout(() => {
        router.push("/login");
      }, 3000);
    },
  });

  // Инициализация react-hook-form с Zod валидацией
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RecoverAccountFormData>({
    resolver: zodResolver(recoverAccountSchema),
    mode: "onChange",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Получаем email из URL параметров при загрузке
  useEffect(() => {
    const emailParam = searchParams.get("email");
    if (emailParam) {
      setValue("email", emailParam);
    }
  }, [searchParams, setValue]);

  const onSubmit = async (data: RecoverAccountFormData) => {
    console.log("🔐 Validated form data:", data);

    try {
      console.log("Starting CSRF-protected account recovery process with:", {
        email: data.email,
      });

      // Используем CSRF-защищенное восстановление аккаунта
      await recoverAccount(data.email, data.password);
    } catch (error) {
      console.error("Ошибка восстановления аккаунта:", error);
      // Ошибка уже обработана в onError callback хука
    }
  };

  return (
    <AuthLayoutMUI
      title="Восстановление аккаунта"
      subtitle="Введите ваш пароль для восстановления удаленного аккаунта"
    >
      <Stack component="form" onSubmit={handleSubmit(onSubmit)} spacing={3}>
        <Box>
          <TextField
            id="email"
            type="email"
            autoComplete="email"
            {...register("email")}
            placeholder="Email"
            disabled={isLoading}
            InputProps={{
              readOnly: !!searchParams.get("email"), // Делаем поле только для чтения, если email пришёл из URL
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
                    : "var(--color-border-stronger)",
                },
                "&:hover fieldset": {
                  borderColor: errors.email
                    ? "var(--color-signal-error)"
                    : "color-mix(in srgb, var(--color-brand-primary) 50%, transparent)",
                },
                "&.Mui-focused fieldset": {
                  borderColor: errors.email
                    ? "var(--color-signal-error)"
                    : "var(--color-brand-primary)",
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

        <Box>
          <PasswordFieldMUI
            placeholder="Пароль"
            registerProps={register("password")}
            error={!!errors.password}
            disabled={isLoading}
          />
          <FormFieldError error={errors.password} />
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
          {isLoading ? "Восстанавливаем..." : "Восстановить аккаунт"}
        </Button>

        <Box sx={{ textAlign: "center" }}>
          <Button
            type="button"
            onClick={() => router.push("/login")}
            disabled={isLoading}
            sx={{
              color: "var(--color-brand-primary)",
              fontSize: "0.875rem",
              textTransform: "none",
              "&:hover": {
                color: "var(--color-primary-90)",
                backgroundColor: "transparent",
              },
            }}
          >
            Вернуться к входу
          </Button>
        </Box>
      </Stack>

      {/* Модальные окна */}
      <AlertDialog
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Аккаунт восстановлен!"
        message="Ваш аккаунт успешно восстановлен. Добро пожаловать обратно! Через несколько секунд вы будете перенаправлены на страницу входа."
        tone="success"
      />

      <AlertDialog
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Ошибка восстановления"
        message={errorMessage}
        tone="error"
      />
    </AuthLayoutMUI>
  );
}

export default function RecoverAccountPage() {
  return (
    <Suspense
      fallback={
        <AuthLayoutMUI title="Восстановление аккаунта" subtitle="Загрузка...">
          <div className="flex justify-center py-8">
            <div className="w-8 h-8 border-2 border-[var(--color-brand-primary)] border-t-transparent rounded-full animate-spin"></div>
          </div>
        </AuthLayoutMUI>
      }
    >
      <RecoverAccountContent />
    </Suspense>
  );
}
