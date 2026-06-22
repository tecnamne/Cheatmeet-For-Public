"use client";

import React from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import AppDialog, { type AppDialogTone } from "./AppDialog";

interface AlertDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: React.ReactNode;
  details?: string;
  tone?: AppDialogTone;
  confirmText?: string;
  onConfirm?: () => void | Promise<void>;
  actions?: React.ReactNode;
  maxWidth?: "xs" | "sm" | "md" | "lg" | "xl";
}

const getDefaultTitle = (tone: AppDialogTone) => {
  switch (tone) {
    case "success":
      return "Успешно";
    case "warning":
      return "Внимание";
    case "error":
      return "Ошибка";
    case "info":
      return "Информация";
    default:
      return "Уведомление";
  }
};

const getConfirmText = (tone: AppDialogTone) => {
  if (tone === "success") return "ОК";
  return "Понятно";
};

const getConfirmStyles = (tone: AppDialogTone) => {
  switch (tone) {
    case "success":
      return {
        backgroundColor: "var(--color-signal-success)",
        "&:hover": {
          backgroundColor: "var(--color-success-green-80)",
        },
      };
    case "warning":
      return {
        backgroundColor: "var(--color-signal-warning)",
        "&:hover": {
          backgroundColor: "var(--color-text-warning)",
        },
      };
    case "error":
      return {
        backgroundColor: "var(--color-signal-error)",
        "&:hover": {
          backgroundColor: "var(--color-text-error)",
        },
      };
    case "info":
    case "neutral":
    default:
      return {
        backgroundColor: "var(--color-brand-primary)",
        "&:hover": {
          backgroundColor: "var(--color-primary-90)",
        },
      };
  }
};

export default function AlertDialog({
  isOpen,
  onClose,
  title,
  message,
  details,
  tone = "info",
  confirmText,
  onConfirm,
  actions,
  maxWidth = "sm",
}: AlertDialogProps) {
  const handleConfirm = async () => {
    if (onConfirm) {
      await onConfirm();
      return;
    }
    onClose();
  };

  const actionNode =
    actions ||
    (confirmText !== null && (
      <Button
        onClick={handleConfirm}
        sx={{
          color: "var(--foreground)",
          textTransform: "none",
          fontWeight: 600,
          borderRadius: 2,
          px: 3,
          ...getConfirmStyles(tone),
        }}
      >
        {confirmText || getConfirmText(tone)}
      </Button>
    ));

  return (
    <AppDialog
      isOpen={isOpen}
      onClose={onClose}
      title={title || getDefaultTitle(tone)}
      tone={tone}
      maxWidth={maxWidth}
      actions={actionNode}
    >
      <Stack spacing={2}>
        <Typography
          component="div"
          sx={{
            color: "var(--color-text-secondary)",
            fontSize: "0.95rem",
            lineHeight: 1.6,
          }}
        >
          {message}
        </Typography>

        {details && (
          <Box
            component="details"
            sx={{
              borderRadius: 2,
              border: "1px solid var(--color-border-muted)",
              backgroundColor: "var(--color-brand-input)",
              p: 1.5,
            }}
          >
            <Box
              component="summary"
              sx={{
                cursor: "pointer",
                color: "var(--color-text-muted)",
                fontSize: "0.875rem",
                fontWeight: 500,
                outline: "none",
              }}
            >
              Технические детали
            </Box>
            <Box
              sx={{
                mt: 1.5,
                backgroundColor: "var(--color-surface-ghost)",
                borderRadius: 2,
                p: 1.5,
                fontSize: "0.8rem",
                color: "var(--color-text-muted)",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                maxHeight: 160,
                overflowY: "auto",
                whiteSpace: "pre-wrap",
              }}
            >
              {details}
            </Box>
          </Box>
        )}
      </Stack>
    </AppDialog>
  );
}
