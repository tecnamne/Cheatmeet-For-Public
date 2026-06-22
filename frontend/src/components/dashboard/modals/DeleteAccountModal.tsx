import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  CheckCircleOutline,
  CloseOutlined,
  DeleteOutline,
  InfoOutlined,
  ScheduleOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material";
import {
  deleteAccountSchema,
  type DeleteAccountFormData,
} from "@/lib/validations/auth";
import { secureLogout } from "@/lib/secureAuth";
import { secureFetch } from "@/lib/secureFetch";
import { useAnalytics } from "@/hooks/useAnalytics";

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [recoveryDate, setRecoveryDate] = useState("");
  const { track } = useAnalytics();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<DeleteAccountFormData>({
    resolver: zodResolver(deleteAccountSchema),
    mode: "onBlur",
  });

  // Трекаем открытие модалки
  useEffect(() => {
    if (isOpen && !isSuccess) {
      track("dash_account_delete_modal_opened", {
        modal: "account_delete",
      });
    }
  }, [isOpen, isSuccess, track]);

  // Трекаем заполнение полей
  const password = watch("password");
  const reason = watch("reason");

  useEffect(() => {
    if (password && password.length > 0) {
      track("dash_account_delete_password_filled", {
        field_name: "confirm_password",
        input_length: password.length,
      });
    }
  }, [password, track]);

  useEffect(() => {
    if (reason && reason.length > 0) {
      track("dash_account_delete_reason_filled", {
        field_name: "delete_reason",
        input_value: reason,
      });
    }
  }, [reason, track]);

  // Обработчики фокуса полей
  const handlePasswordFocus = () => {
    track("dash_account_delete_password_field_clicked", {
      field_name: "confirm_password",
    });
  };

  const handleReasonFocus = () => {
    track("dash_account_delete_reason_field_clicked", {
      field_name: "delete_reason",
    });
  };

  // Расчет даты удаления через 6 месяцев
  const getAccountDeletionDate = () => {
    const currentDate = new Date();
    const deletionDate = new Date(
      currentDate.setMonth(currentDate.getMonth() + 6),
    );
    return deletionDate.toLocaleDateString("ru-RU", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const onFormSubmit = async (data: DeleteAccountFormData) => {
    setIsLoading(true);
    setError("");

    // Трекаем клик по кнопке удаления
    track("dash_account_delete_submit_clicked", {
      button_id: "account_delete_submit",
    });

    try {
      const response = await secureFetch("/api/backend/auth/delete-account", {
        method: "DELETE",
        csrfScope: "auth.delete-account",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          password: data.password,
          reason: data.reason || "Не указана",
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("API Error:", response.status, errorData);

        // Обработка массива ошибок из detail
        let errorMessage = `Ошибка сервера: ${response.status}`;
        if (errorData.detail) {
          if (Array.isArray(errorData.detail)) {
            errorMessage = errorData.detail
              .map((err: unknown) =>
                typeof err === "string"
                  ? err
                  : (err as { msg?: string; message?: string }).msg ||
                    (err as { msg?: string; message?: string }).message ||
                    JSON.stringify(err),
              )
              .join(", ");
          } else if (typeof errorData.detail === "string") {
            errorMessage = errorData.detail;
          }
        } else if (errorData.message) {
          errorMessage = errorData.message;
        }

        throw new Error(errorMessage);
      }

      const responseData = await response.json();

      // Трекаем успешное удаление аккаунта
      track("dash_account_delete_completed", {
        result: "success",
      });

      // Успешное удаление
      setIsSuccess(true);
      setRecoveryDate(responseData.recovery_expires_at);

      // Автоматическое закрытие через 10 секунд и выход из системы
      setTimeout(async () => {
        try {
          await secureLogout();
          window.location.href = "/";
        } catch (error) {
          console.error("Secure logout failed, using fallback:", error);
          localStorage.removeItem("dashboard-active-tab");
          window.location.href = "/";
        }
      }, 10000);
    } catch (error) {
      console.error("Ошибка при удалении аккаунта:", error);

      // Трекаем неудачное удаление
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      track("dash_account_delete_failed", {
        result: "error",
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Произошла неизвестная ошибка при удалении аккаунта");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (!isLoading && !isSuccess) {
      track("dash_account_delete_cancel_clicked", {
        button_id: "account_delete_cancel",
      });
      reset();
      setError("");
      onClose();
    }
  };

  const handleClose = () => {
    if (!isLoading && !isSuccess) {
      track("dash_account_delete_modal_closed", {
        modal: "account_delete",
        close_reason: "close_icon",
      });
      handleCancel();
    }
  };

  const formattedRecoveryDate = useMemo(() => {
    if (!recoveryDate) {
      return getAccountDeletionDate();
    }
    return new Date(recoveryDate).toLocaleDateString("ru-RU", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }, [isOpen, recoveryDate]);

  const handleSuccessClose = useCallback(async () => {
    try {
      await secureLogout();
      window.location.href = "/";
    } catch (error) {
      console.error("Secure logout failed, using fallback:", error);
      localStorage.removeItem("dashboard-active-tab");
      window.location.href = "/";
    }
  }, []);

  const fieldStyles = useMemo(
    () => ({
      "& .MuiOutlinedInput-root": {
        backgroundColor: "var(--color-brand-input)",
        color: "var(--foreground)",
        borderRadius: 2,
        "& fieldset": {
          borderColor: "var(--color-muted-border-40)",
        },
        "&:hover fieldset": {
          borderColor: "var(--color-muted-border-60)",
        },
        "&.Mui-focused fieldset": {
          borderColor: "var(--color-brand-primary)",
        },
        "&.Mui-disabled": {
          opacity: 0.6,
        },
      },
      "& .MuiInputLabel-root": {
        color: "var(--color-text-subtle)",
        "&.Mui-focused": {
          color: "var(--color-text-secondary)",
        },
      },
      "& input::placeholder": {
        color: "var(--color-muted-text-60)",
        opacity: 1,
      },
      "& textarea::placeholder": {
        color: "var(--color-muted-text-60)",
        opacity: 1,
      },
    }),
    [],
  );

  if (isSuccess) {
    return (
      <Dialog
        open={isOpen}
        onClose={handleSuccessClose}
        fullWidth
        maxWidth="sm"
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
                backgroundColor: "var(--color-surface-success)",
                color: "var(--color-signal-success)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CheckCircleOutline sx={{ fontSize: 22 }} />
            </Box>
            <Box>
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontWeight: 600,
                  fontSize: "1.125rem",
                }}
              >
                Аккаунт успешно удален
              </Typography>
              <Typography
                sx={{
                  color: "var(--color-text-muted)",
                  fontSize: "0.875rem",
                }}
              >
                Письмо с инструкциями отправлено на ваш email
              </Typography>
            </Box>
          </Stack>
          <IconButton
            onClick={handleSuccessClose}
            sx={{ color: "var(--color-text-muted)" }}
          >
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 3, pt: 0 }}>
          <Stack spacing={2}>
            <Box
              sx={{
                backgroundColor: "var(--color-surface-success)",
                border: "1px solid var(--color-border-success)",
                borderRadius: 2,
                p: 2,
              }}
            >
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <CheckCircleOutline
                    sx={{ color: "var(--color-signal-success)", fontSize: 18 }}
                  />
                  <Typography
                    sx={{
                      color: "var(--color-signal-success)",
                      fontSize: "0.875rem",
                    }}
                  >
                    Ваш аккаунт был успешно деактивирован.
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <ScheduleOutlined
                    sx={{ color: "var(--color-text-warning)", fontSize: 18 }}
                  />
                  <Typography
                    sx={{
                      color: "var(--color-text-warning)",
                      fontSize: "0.875rem",
                    }}
                  >
                    <strong>Окончательное удаление:</strong>{" "}
                    {formattedRecoveryDate}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <InfoOutlined
                    sx={{ color: "var(--color-text-info)", fontSize: 18 }}
                  />
                  <Typography
                    sx={{
                      color: "var(--color-text-info)",
                      fontSize: "0.875rem",
                    }}
                  >
                    До этой даты вы можете восстановить аккаунт, войдя с теми же
                    данными.
                  </Typography>
                </Stack>
              </Stack>
            </Box>

            <Box
              sx={{
                backgroundColor: "var(--color-surface-error)",
                border: "1px solid var(--color-border-error)",
                borderRadius: 2,
                p: 2,
                textAlign: "center",
              }}
            >
              <Typography
                sx={{ color: "var(--color-text-error)", fontSize: "0.875rem" }}
              >
                Через 10 секунд вы будете автоматически перенаправлены на главную
                страницу.
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      fullWidth
      maxWidth="md"
      disableEscapeKeyDown={isLoading}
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
              backgroundColor: "var(--color-surface-error)",
              color: "var(--color-text-error)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <WarningAmberOutlined sx={{ fontSize: 22 }} />
          </Box>
          <Box>
            <Typography
              sx={{
                color: "var(--foreground)",
                fontWeight: 600,
                fontSize: "1.125rem",
              }}
            >
              Удаление аккаунта
            </Typography>
            <Typography
              sx={{
                color: "var(--color-text-muted)",
                fontSize: "0.875rem",
              }}
            >
              Внимательно прочитайте информацию ниже
            </Typography>
          </Box>
        </Stack>
        <IconButton
          onClick={handleClose}
          disabled={isLoading}
          sx={{ color: "var(--color-text-muted)" }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ p: 3, pt: 0 }}>
        <Stack spacing={2.5}>
          <Box
            sx={{
              backgroundColor: "var(--color-surface-warning)",
              border: "1px solid var(--color-border-warning)",
              borderRadius: 2,
              p: 2,
            }}
          >
            <Stack direction="row" spacing={2} alignItems="flex-start">
              <WarningAmberOutlined
                sx={{
                  color: "var(--color-text-warning)",
                  fontSize: 20,
                  mt: 0.25,
                }}
              />
              <Box>
                <Typography
                  sx={{
                    color: "var(--color-text-warning)",
                    fontWeight: 600,
                    mb: 0.5,
                  }}
                >
                  Важная информация
                </Typography>
                <Typography
                  sx={{
                    color: "var(--color-text-secondary)",
                    fontSize: "0.875rem",
                  }}
                >
                  В соответствии с российским законодательством, мы обязаны
                  хранить данные пользователей в течение 6 месяцев с момента
                  удаления аккаунта. В течение этого времени:
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    mt: 1,
                    pl: 2,
                    color: "var(--color-text-secondary)",
                    fontSize: "0.875rem",
                  }}
                >
                  <li>Вы можете восстановить свой аккаунт</li>
                  <li>Нельзя создать новый аккаунт на ту же почту</li>
                  <li>
                    <strong>Окончательное удаление:</strong>{" "}
                    {getAccountDeletionDate()}
                  </li>
                </Box>
              </Box>
            </Stack>
          </Box>

          <Box
            sx={{
              backgroundColor: "var(--color-surface-info)",
              border: "1px solid var(--color-muted-border-30)",
              borderRadius: 2,
              p: 2,
            }}
          >
            <Stack direction="row" spacing={2} alignItems="flex-start">
              <InfoOutlined
                sx={{
                  color: "var(--color-text-info)",
                  fontSize: 20,
                  mt: 0.25,
                }}
              />
              <Box>
                <Typography
                  sx={{
                    color: "var(--color-text-info)",
                    fontWeight: 600,
                    mb: 0.5,
                  }}
                >
                  Как восстановить аккаунт
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    pl: 2,
                    color: "var(--color-text-secondary)",
                    fontSize: "0.875rem",
                  }}
                >
                  <li>
                    Войдите с теми же данными — система предложит восстановление
                  </li>
                  <li>
                    Используйте ссылку из письма, которое придет на вашу почту
                  </li>
                </Box>
              </Box>
            </Stack>
          </Box>

          <Box
            component="form"
            onSubmit={handleSubmit(onFormSubmit)}
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            <TextField
              label="Подтвердите пароль для удаления аккаунта"
              type="password"
              placeholder="Введите ваш пароль"
              disabled={isLoading}
              InputLabelProps={{ shrink: true }}
              {...register("password")}
              onFocus={handlePasswordFocus}
              error={Boolean(errors.password)}
              helperText={errors.password?.message}
              FormHelperTextProps={{
                sx: { color: "var(--color-text-error)" },
              }}
              sx={fieldStyles}
              fullWidth
            />

            <TextField
              label="Причина удаления (необязательно)"
              placeholder="Расскажите, почему вы удаляете аккаунт (поможет нам стать лучше)"
              disabled={isLoading}
              InputLabelProps={{ shrink: true }}
              {...register("reason")}
              onFocus={handleReasonFocus}
              error={Boolean(errors.reason)}
              helperText={errors.reason?.message}
              FormHelperTextProps={{
                sx: { color: "var(--color-text-error)" },
              }}
              sx={fieldStyles}
              fullWidth
              multiline
              rows={3}
            />

            {error && (
              <Box
                sx={{
                  backgroundColor: "var(--color-surface-error)",
                  border: "1px solid var(--color-border-error)",
                  borderRadius: 2,
                  p: 1.5,
                }}
              >
                <Typography
                  sx={{ color: "var(--color-text-error)", fontSize: 14 }}
                >
                  {error}
                </Typography>
              </Box>
            )}

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              sx={{ pt: 1 }}
            >
              <Button
                type="button"
                onClick={handleCancel}
                disabled={isLoading}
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
                  "&.Mui-disabled": {
                    opacity: 0.6,
                  },
                }}
              >
                Отмена
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                fullWidth
                startIcon={!isLoading ? <DeleteOutline /> : undefined}
                sx={{
                  backgroundColor: "var(--color-signal-error)",
                  color: "var(--foreground)",
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 2,
                  "&:hover": {
                    backgroundColor: "var(--color-text-error)",
                  },
                  "&.Mui-disabled": {
                    opacity: 0.6,
                    color: "var(--foreground)",
                  },
                }}
              >
                {isLoading ? (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <CircularProgress
                      size={16}
                      sx={{ color: "var(--foreground)" }}
                    />
                    <span>Удаление...</span>
                  </Stack>
                ) : (
                  "Удалить аккаунт"
                )}
              </Button>
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteAccountModal;
