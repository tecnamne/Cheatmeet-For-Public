import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import {
  CheckCircleOutline,
  CloseOutlined,
  LockOutlined,
} from "@mui/icons-material";
import ChangePasswordForm from "../tools/ChangePasswordForm";
import { changeUserPassword } from "@/services/profileApi";
import { useAnalytics } from "@/hooks/useAnalytics";

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [isSuccess, setIsSuccess] = useState(false);
  const { track } = useAnalytics();

  // Трекаем открытие модалки
  useEffect(() => {
    if (isOpen && !isSuccess) {
      track("dash_password_change_modal_opened", {
        modal: "password_change",
      });
    }
  }, [isOpen, isSuccess, track]);

  const handleChangePassword = async (
    oldPassword: string,
    newPassword: string,
  ) => {
    try {
      console.log("Changing password...");

      // Вызываем API смены пароля
      await changeUserPassword({
        old_password: oldPassword,
        new_password: newPassword,
      });

      // Трекаем успешную смену пароля
      track("dash_password_change_completed", {
        result: "success",
      });

      // Show success state
      setIsSuccess(true);

      // Auto close after 3 seconds
      setTimeout(() => {
        setIsSuccess(false);
        onClose();
      }, 3000);
    } catch (error) {
      // Трекаем неудачную смену пароля
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      track("dash_password_change_failed", {
        result: "error",
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      // Пробрасываем ошибку в форму для отображения
      throw error;
    }
  };

  const handleCancel = useCallback(() => {
    setIsSuccess(false);
    onClose();
  }, [onClose]);

  const handleClose = useCallback(() => {
    if (!isSuccess) {
      // Трекаем закрытие модалки
      track("dash_password_change_modal_closed", {
        modal: "password_change",
        close_reason: "close_icon",
      });
      setIsSuccess(false);
      onClose();
    }
  }, [isSuccess, onClose, track]);

  const modalConfig = useMemo(
    () =>
      isSuccess
        ? {
            title: "Пароль изменен",
            subtitle: "Ваш пароль успешно обновлен",
            icon: <CheckCircleOutline sx={{ fontSize: 22 }} />,
            iconBg: "var(--color-surface-success)",
            iconColor: "var(--color-signal-success)",
          }
        : {
            title: "Смена пароля",
            subtitle: "Измените пароль для входа в систему",
            icon: <LockOutlined sx={{ fontSize: 22 }} />,
            iconBg: "var(--color-primary-15)",
            iconColor: "var(--color-brand-primary)",
          },
    [isSuccess],
  );

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      disableEscapeKeyDown={isSuccess}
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
              backgroundColor: modalConfig.iconBg,
              color: modalConfig.iconColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {modalConfig.icon}
          </Box>
          <Box>
            <Typography
              sx={{
                color: "var(--foreground)",
                fontWeight: 600,
                fontSize: "1.125rem",
              }}
            >
              {modalConfig.title}
            </Typography>
            <Typography
              sx={{
                color: "var(--color-text-muted)",
                fontSize: "0.875rem",
              }}
            >
              {modalConfig.subtitle}
            </Typography>
          </Box>
        </Stack>
        <IconButton
          onClick={handleClose}
          disabled={isSuccess}
          sx={{ color: "var(--color-text-muted)" }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ p: 3, pt: 2.5 }}>
        {isSuccess ? (
          <Stack spacing={2}>
            <Box
              sx={{
                backgroundColor: "var(--color-surface-success)",
                border: "1px solid var(--color-border-success)",
                borderRadius: 2,
                p: 2,
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <CheckCircleOutline
                  sx={{ color: "var(--color-signal-success)", fontSize: 20 }}
                />
                <Typography
                  sx={{
                    color: "var(--color-signal-success)",
                    fontSize: "0.875rem",
                  }}
                >
                  Пароль успешно изменен! Модальное окно закроется автоматически
                  через несколько секунд.
                </Typography>
              </Stack>
            </Box>
          </Stack>
        ) : (
          <Box sx={{ mt: 1 }}>
            <ChangePasswordForm
              onSubmit={handleChangePassword}
              onCancel={handleCancel}
            />
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ChangePasswordModal;
