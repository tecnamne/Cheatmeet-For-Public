"use client";

import React from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { AlertDialog } from "@/components/modals";

interface ServerErrorModalProps {
  isOpen: boolean;
  errorCode?: number;
  errorMessage?: string;
  onRetry?: () => void;
  onClose?: () => void;
}

/**
 * Модальное окно для отображения ошибок сервера (5xx)
 * Показывает понятное пользователю сообщение вместо зависания приложения
 */
export default function ServerErrorModal({
  isOpen,
  errorCode,
  errorMessage,
  onRetry,
  onClose,
}: ServerErrorModalProps) {
  if (!isOpen) return null;

  // Определяем тип ошибки и сообщение
  const getErrorDetails = () => {
    if (typeof errorCode !== "number") {
      return {
        title: "Ошибка сети",
        message:
          "Не удалось подключиться к серверу. Проверьте интернет соединение и повторите попытку.",
        icon: "📡",
        canRetry: true,
      };
    }

    switch (errorCode) {
      case 400:
        return {
          title: "Ошибка запроса",
          message: "Запрос содержит некорректные данные.",
          icon: "⚠️",
          canRetry: false,
        };
      case 401:
        return {
          title: "Требуется авторизация",
          message:
            "Сессия истекла или доступ запрещен. Пожалуйста, войдите снова.",
          icon: "🔒",
          canRetry: false,
        };
      case 403:
        return {
          title: "Доступ запрещен",
          message: "У вас нет прав для выполнения этого действия.",
          icon: "⛔",
          canRetry: false,
        };
      case 404:
        return {
          title: "Ресурс не найден",
          message: "Запрошенные данные недоступны или были удалены.",
          icon: "🔎",
          canRetry: true,
        };
      case 409:
        return {
          title: "Конфликт данных",
          message: "Невозможно выполнить запрос из-за конфликта данных.",
          icon: "🧩",
          canRetry: false,
        };
      case 422:
        return {
          title: "Ошибка валидации",
          message: "Проверьте введенные данные и повторите попытку.",
          icon: "📝",
          canRetry: false,
        };
      case 429:
        return {
          title: "Слишком много запросов",
          message: "Вы отправляете запросы слишком часто. Попробуйте позже.",
          icon: "⏳",
          canRetry: true,
        };
      case 522:
        return {
          title: "Сервер не отвечает",
          message:
            "Превышено время ожидания ответа от сервера. Возможно, сервер перегружен или временно недоступен.",
          icon: "⏱️",
          canRetry: true,
        };
      case 502:
        return {
          title: "Ошибка шлюза",
          message: "Сервер временно недоступен. Пожалуйста, попробуйте позже.",
          icon: "🚧",
          canRetry: true,
        };
      case 503:
        return {
          title: "Сервис недоступен",
          message:
            "Сервер временно перегружен или на техническом обслуживании.",
          icon: "🔧",
          canRetry: true,
        };
      case 504:
        return {
          title: "Превышено время ожидания",
          message: "Сервер не успел обработать запрос в отведенное время.",
          icon: "⏱️",
          canRetry: true,
        };
      default:
        return {
          title: "Ошибка сервера",
          message:
            "Произошла внутренняя ошибка сервера. Попробуйте обновить страницу.",
          icon: "❌",
          canRetry: true,
        };
    }
  };

  const details = getErrorDetails();
  const trimmedMessage = errorMessage?.trim();
  const canUseServerMessage =
    (typeof errorCode !== "number" ||
      (errorCode >= 400 && errorCode < 500)) &&
    Boolean(trimmedMessage);
  const mainMessage = canUseServerMessage ? trimmedMessage : details.message;
  const detailsMessage = !canUseServerMessage ? trimmedMessage : undefined;

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      // По умолчанию - перезагружаем страницу
      window.location.reload();
    }
  };

  const handleGoHome = () => {
    window.location.href = "/";
  };

  return (
    <AlertDialog
      isOpen={isOpen}
      onClose={onClose || handleGoHome}
      title={details.title}
      tone="error"
      message={
        <Stack spacing={1.5} alignItems="center" textAlign="center">
          <Box sx={{ fontSize: "1.75rem" }}>{details.icon}</Box>
          <Typography sx={{ color: "var(--color-text-secondary)" }}>
            {mainMessage}
          </Typography>
          {typeof errorCode === "number" && (
            <Typography
              sx={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}
            >
              Код ошибки: {errorCode}
            </Typography>
          )}
        </Stack>
      }
      details={detailsMessage}
      actions={
        <Stack direction="row" spacing={1.5} sx={{ width: "100%" }}>
          {details.canRetry && (
            <Button
              onClick={handleRetry}
              fullWidth
              sx={{
                backgroundColor: "var(--color-signal-error)",
                color: "var(--foreground)",
                textTransform: "none",
                fontWeight: 600,
                borderRadius: 2,
                "&:hover": {
                  backgroundColor: "var(--color-text-error)",
                },
              }}
            >
              Попробовать снова
            </Button>
          )}
          <Button
            onClick={onClose || handleGoHome}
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
            {onClose ? "Закрыть" : "На главную"}
          </Button>
        </Stack>
      }
    />
  );
}
