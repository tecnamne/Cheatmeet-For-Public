import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  changePasswordSchema,
  type ChangePasswordFormData,
} from "../../../lib/validations/auth";
import { useAnalytics } from "@/hooks/useAnalytics";

interface ChangePasswordFormProps {
  onSubmit: (oldPassword: string, newPassword: string) => Promise<void>;
  onCancel: () => void;
}

const ChangePasswordForm: React.FC<ChangePasswordFormProps> = ({
  onSubmit,
  onCancel,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { track } = useAnalytics();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onBlur",
  });

  // Трекаем заполнение полей
  const oldPassword = watch("oldPassword");
  const newPassword = watch("newPassword");
  const confirmPassword = watch("confirmPassword");

  React.useEffect(() => {
    if (oldPassword && oldPassword.length > 0) {
      track("dash_password_current_filled", {
        field_name: "current_password",
        input_length: oldPassword.length,
      });
    }
  }, [oldPassword, track]);

  React.useEffect(() => {
    if (newPassword && newPassword.length > 0) {
      track("dash_password_new_filled", {
        field_name: "new_password",
        input_length: newPassword.length,
      });
    }
  }, [newPassword, track]);

  React.useEffect(() => {
    if (confirmPassword && confirmPassword.length > 0) {
      track("dash_password_confirm_filled", {
        field_name: "confirm_password",
        input_length: confirmPassword.length,
      });
    }
  }, [confirmPassword, track]);

  // Обработчики фокуса полей
  const handleOldPasswordFocus = () => {
    track("dash_password_current_field_clicked", {
      field_name: "current_password",
    });
  };

  const handleNewPasswordFocus = () => {
    track("dash_password_new_field_clicked", {
      field_name: "new_password",
    });
  };

  const handleConfirmPasswordFocus = () => {
    track("dash_password_confirm_field_clicked", {
      field_name: "confirm_password",
    });
  };

  const onFormSubmit = async (data: ChangePasswordFormData) => {
    setError("");
    setIsLoading(true);

    // Трекаем клик по кнопке отправки
    track("dash_password_change_submit_clicked", {
      button_id: "password_change_submit",
    });

    try {
      await onSubmit(data.oldPassword, data.newPassword);
      reset(); // Очищаем форму после успешной отправки
    } catch (err) {
      console.error("Password change error:", err);

      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Произошла неизвестная ошибка при смене пароля");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    track("dash_password_change_cancel_clicked", {
      button_id: "password_change_cancel",
    });
    onCancel();
  };

  return (
    <Box
      component="form"
      onSubmit={handleSubmit(onFormSubmit)}
      sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}
    >
      {error && (
        <Box
          sx={{
            backgroundColor: "var(--color-surface-error)",
            border: "1px solid var(--color-border-error)",
            borderRadius: 2,
            p: 1.5,
          }}
        >
          <Typography sx={{ color: "var(--color-text-error)", fontSize: 14 }}>
            {error}
          </Typography>
        </Box>
      )}

      <Stack spacing={2}>
        <TextField
          label="Текущий пароль"
          type="password"
          placeholder="Введите текущий пароль"
          disabled={isLoading}
          InputLabelProps={{ shrink: true }}
          {...register("oldPassword")}
          onFocus={handleOldPasswordFocus}
          error={Boolean(errors.oldPassword)}
          helperText={errors.oldPassword?.message}
          FormHelperTextProps={{
            sx: { color: "var(--color-text-error)" },
          }}
          sx={{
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
          }}
          fullWidth
        />

        <TextField
          label="Новый пароль"
          type="password"
          placeholder="Введите новый пароль"
          disabled={isLoading}
          InputLabelProps={{ shrink: true }}
          {...register("newPassword")}
          onFocus={handleNewPasswordFocus}
          error={Boolean(errors.newPassword)}
          helperText={errors.newPassword?.message}
          FormHelperTextProps={{
            sx: { color: "var(--color-text-error)" },
          }}
          sx={{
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
          }}
          fullWidth
        />

        <TextField
          label="Подтвердите новый пароль"
          type="password"
          placeholder="Повторите новый пароль"
          disabled={isLoading}
          InputLabelProps={{ shrink: true }}
          {...register("confirmPassword")}
          onFocus={handleConfirmPasswordFocus}
          error={Boolean(errors.confirmPassword)}
          helperText={errors.confirmPassword?.message}
          FormHelperTextProps={{
            sx: { color: "var(--color-text-error)" },
          }}
          sx={{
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
          }}
          fullWidth
        />
      </Stack>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ pt: 1 }}
      >
        <Button
          type="submit"
          disabled={isLoading}
          fullWidth
          sx={{
            backgroundColor: "var(--color-brand-primary)",
            color: "var(--foreground)",
            textTransform: "none",
            fontWeight: 600,
            borderRadius: 2,
            "&:hover": {
              backgroundColor: "var(--color-primary-90)",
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
              <span>Изменение...</span>
            </Stack>
          ) : (
            "Изменить пароль"
          )}
        </Button>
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
      </Stack>
    </Box>
  );
};

export default ChangePasswordForm;
