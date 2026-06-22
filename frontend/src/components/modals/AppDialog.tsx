"use client";

import React from "react";
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
  type DialogProps,
} from "@mui/material";
import {
  CheckCircleOutline,
  CloseOutlined,
  ErrorOutline,
  InfoOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material";

export type AppDialogTone = "neutral" | "info" | "success" | "warning" | "error";

interface AppDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: AppDialogTone;
  maxWidth?: DialogProps["maxWidth"];
  fullWidth?: boolean;
  disableBackdropClick?: boolean;
  disableEscapeKeyDown?: boolean;
  hideCloseButton?: boolean;
  isLoading?: boolean;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

const toneStyles: Record<
  AppDialogTone,
  { icon: React.ReactNode; iconBg: string; iconColor: string }
> = {
  neutral: {
    icon: <InfoOutlined sx={{ fontSize: 22 }} />,
    iconBg: "var(--color-surface-ghost)",
    iconColor: "var(--color-text-muted)",
  },
  info: {
    icon: <InfoOutlined sx={{ fontSize: 22 }} />,
    iconBg: "var(--color-surface-info)",
    iconColor: "var(--color-text-info)",
  },
  success: {
    icon: <CheckCircleOutline sx={{ fontSize: 22 }} />,
    iconBg: "var(--color-surface-success)",
    iconColor: "var(--color-signal-success)",
  },
  warning: {
    icon: <WarningAmberOutlined sx={{ fontSize: 22 }} />,
    iconBg: "var(--color-surface-warning)",
    iconColor: "var(--color-text-warning)",
  },
  error: {
    icon: <ErrorOutline sx={{ fontSize: 22 }} />,
    iconBg: "var(--color-surface-error)",
    iconColor: "var(--color-text-error)",
  },
};

export default function AppDialog({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  tone = "neutral",
  maxWidth = "sm",
  fullWidth = true,
  disableBackdropClick = false,
  disableEscapeKeyDown = false,
  hideCloseButton = false,
  isLoading = false,
  actions,
  children,
}: AppDialogProps) {
  const toneConfig = toneStyles[tone];
  const showHeader = Boolean(title || subtitle || icon);

  const handleClose: DialogProps["onClose"] = (_event, reason) => {
    if (isLoading) return;
    if (disableBackdropClick && reason === "backdropClick") return;
    if (disableEscapeKeyDown && reason === "escapeKeyDown") return;
    onClose();
  };

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      fullWidth={fullWidth}
      maxWidth={maxWidth}
      disableEscapeKeyDown={disableEscapeKeyDown || isLoading}
      PaperProps={{
        sx: {
          backgroundColor: "var(--color-brand-card)",
          border: "1px solid var(--color-border-muted)",
          borderRadius: 3,
        },
      }}
      BackdropProps={{
        sx: { backgroundColor: "var(--color-overlay-strong)" },
      }}
    >
      {showHeader && (
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            pb: 2,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                backgroundColor: toneConfig.iconBg,
                color: toneConfig.iconColor,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {icon || toneConfig.icon}
            </Box>
            <Box>
              {title && (
                <Typography
                  sx={{
                    color: "var(--foreground)",
                    fontWeight: 600,
                    fontSize: "1.125rem",
                  }}
                >
                  {title}
                </Typography>
              )}
              {subtitle && (
                <Typography
                  sx={{
                    color: "var(--color-text-muted)",
                    fontSize: "0.875rem",
                  }}
                >
                  {subtitle}
                </Typography>
              )}
            </Box>
          </Stack>
          {!hideCloseButton && (
            <IconButton
              onClick={onClose}
              disabled={isLoading}
              aria-label="Закрыть"
              sx={{ color: "var(--color-text-muted)" }}
            >
              <CloseOutlined />
            </IconButton>
          )}
        </DialogTitle>
      )}
      <DialogContent sx={{ p: 3, pt: showHeader ? 2 : 3 }}>
        {children}
      </DialogContent>
      {actions && <DialogActions sx={{ px: 3, pb: 3 }}>{actions}</DialogActions>}
    </Dialog>
  );
}
