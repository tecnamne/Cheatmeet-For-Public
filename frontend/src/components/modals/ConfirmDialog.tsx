"use client";

import React from "react";
import { Button, CircularProgress, Stack, Typography } from "@mui/material";
import AppDialog, { type AppDialogTone } from "./AppDialog";

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  tone?: AppDialogTone;
  confirmDisabled?: boolean;
  isLoading?: boolean;
  maxWidth?: "xs" | "sm" | "md" | "lg" | "xl";
  actions?: React.ReactNode;
}

const getConfirmStyles = (tone: AppDialogTone) => {
  switch (tone) {
    case "error":
      return {
        backgroundColor: "var(--color-signal-error)",
        "&:hover": {
          backgroundColor: "var(--color-text-error)",
        },
      };
    case "warning":
      return {
        backgroundColor: "var(--color-signal-warning)",
        "&:hover": {
          backgroundColor: "var(--color-text-warning)",
        },
      };
    case "success":
      return {
        backgroundColor: "var(--color-signal-success)",
        "&:hover": {
          backgroundColor: "var(--color-success-green-80)",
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

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Подтверждение",
  message,
  confirmText = "Подтвердить",
  cancelText = "Отмена",
  tone = "warning",
  confirmDisabled = false,
  isLoading = false,
  maxWidth = "sm",
  actions,
}: ConfirmDialogProps) {
  const handleConfirm = async () => {
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      console.error("Подтверждение завершилось ошибкой:", error);
    }
  };

  const actionNode =
    actions || (
      <Stack direction="row" spacing={1.5} sx={{ width: "100%" }}>
        <Button
          onClick={onClose}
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
          {cancelText}
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={confirmDisabled || isLoading}
          fullWidth
          sx={{
            color: "var(--foreground)",
            textTransform: "none",
            fontWeight: 600,
            borderRadius: 2,
            ...getConfirmStyles(tone),
            "&.Mui-disabled": {
              opacity: 0.6,
              color: "var(--foreground)",
            },
          }}
        >
          {isLoading ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <CircularProgress size={16} sx={{ color: "var(--foreground)" }} />
              <span>{confirmText}</span>
            </Stack>
          ) : (
            confirmText
          )}
        </Button>
      </Stack>
    );

  return (
    <AppDialog
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      tone={tone}
      maxWidth={maxWidth}
      actions={actionNode}
      isLoading={isLoading}
    >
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
    </AppDialog>
  );
}
