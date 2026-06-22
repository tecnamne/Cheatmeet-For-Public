"use client";

import { useState } from "react";
import {
  TextField,
  InputAdornment,
  IconButton,
  TextFieldProps,
} from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { UseFormRegisterReturn } from "react-hook-form";

interface PasswordFieldMUIProps extends Omit<
  TextFieldProps,
  "type" | "onChange"
> {
  label?: string;
  placeholder?: string;
  registerProps?: UseFormRegisterReturn; // для React Hook Form
  value?: string; // для controlled mode
  onChange?: (value: string) => void; // для controlled mode
}

/**
 * Password field с show/hide toggle (MUI7 версия)
 *
 * Поддерживает два режима:
 * 1. React Hook Form (через registerProps)
 * 2. Controlled mode (через value/onChange)
 *
 * @example
 * // С React Hook Form
 * <PasswordFieldMUI
 *   label="Пароль"
 *   placeholder="Введите пароль"
 *   registerProps={register('password')}
 *   error={!!errors.password}
 *   helperText={errors.password?.message}
 * />
 *
 * // Controlled mode
 * <PasswordFieldMUI
 *   value={password}
 *   onChange={(value) => setPassword(value)}
 * />
 */
export default function PasswordFieldMUI({
  label,
  placeholder = "Пароль",
  registerProps,
  value,
  onChange,
  error,
  helperText,
  disabled,
  sx,
  ...props
}: PasswordFieldMUIProps) {
  const [showPassword, setShowPassword] = useState(false);

  const handleTogglePassword = () => {
    setShowPassword((prev) => !prev);
  };

  // Controlled mode props
  const controlledProps =
    value !== undefined && onChange !== undefined
      ? {
          value,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            onChange(e.target.value),
        }
      : {};

  const baseSx: TextFieldProps["sx"] = {
    "& .MuiOutlinedInput-root": {
      backgroundColor: "var(--color-brand-input)",
      color: "var(--foreground)",
      "& fieldset": {
        borderColor: "rgba(148, 163, 184, 0.5)",
      },
      "&:hover fieldset": {
        borderColor: "rgba(148, 163, 184, 0.5)",
      },
      "&.Mui-focused fieldset": {
        borderColor: "rgba(148, 163, 184, 0.6)",
        borderWidth: "1px",
      },
      "&.Mui-disabled": {
        opacity: 0.5,
      },
    },
    "& .MuiInputLabel-root": {
      color: "rgba(148, 163, 184, 0.6)",
      "&.Mui-focused": {
        color: "rgba(148, 163, 184, 0.8)",
      },
    },
    "& .MuiFormHelperText-root": {
      color: error ? "var(--color-signal-error)" : "rgba(148, 163, 184, 0.6)",
      fontSize: "0.875rem",
    },
    "& input::placeholder": {
      color: "rgba(148, 163, 184, 0.5)",
      opacity: 1,
    },
    "& input": {
      "&::placeholder": {
        color: "rgba(148, 163, 184, 0.5)",
        opacity: 1,
      },
    },
  };

  const mergedSx = Array.isArray(sx)
    ? [baseSx, ...sx]
    : sx
      ? [baseSx, sx]
      : baseSx;

  return (
    <TextField
      {...(registerProps || controlledProps)}
      type={showPassword ? "text" : "password"}
      label={label}
      placeholder={placeholder}
      error={error}
      helperText={helperText}
      disabled={disabled}
      fullWidth
      InputProps={{
        endAdornment: (
          <InputAdornment position="end" sx={{ mr: 1 }}>
            <IconButton
              onClick={handleTogglePassword}
              edge="end"
              disabled={disabled}
              tabIndex={-1}
              sx={{
                color: "rgba(148, 163, 184, 0.7)",
                "&:hover": {
                  color: "rgba(148, 163, 184, 0.9)",
                },
              }}
            >
              {showPassword ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          </InputAdornment>
        ),
      }}
      sx={mergedSx}
      {...props}
    />
  );
}
