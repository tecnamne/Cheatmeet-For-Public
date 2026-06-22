/**
 * Кнопка для auth-экранов с брендовой заливкой или вторичным стилем.
 *
 * @example
 * <AuthActionButton variantType="primary">Далее</AuthActionButton>
 */
import { Button, type ButtonProps } from "@mui/material";

export type AuthActionButtonVariant = "primary" | "secondary" | "success";

interface AuthActionButtonProps extends ButtonProps {
  variantType?: AuthActionButtonVariant;
}

const variantStyles: Record<AuthActionButtonVariant, ButtonProps["sx"]> = {
  primary: {
    background:
      "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
    color: "var(--foreground)",
    "&.Mui-disabled": {
      opacity: 0.5,
      color: "var(--foreground)",
    },
  },
  secondary: {
    color: "var(--foreground)",
    border: "1px solid var(--color-border-stronger)",
    backgroundColor: "var(--color-brand-input)",
    "&.Mui-disabled": {
      opacity: 0.5,
      color: "var(--color-text-muted)",
    },
  },
  success: {
    background:
      "linear-gradient(90deg, var(--color-signal-success), color-mix(in srgb, var(--color-signal-success) 80%, var(--foreground)))",
    color: "var(--foreground)",
    "&.Mui-disabled": {
      opacity: 0.5,
      color: "var(--foreground)",
    },
  },
};

export function AuthActionButton({
  variantType = "primary",
  sx,
  children,
  ...props
}: AuthActionButtonProps) {
  const baseSx: ButtonProps["sx"] = {
    minWidth: props.fullWidth ? undefined : 160,
    py: 1.25,
    px: 2.5,
    fontWeight: 600,
    textTransform: "none",
    borderRadius: "10px",
    boxShadow:
      variantType === "secondary"
        ? "none"
        : "0 10px 15px -3px rgba(0, 0, 0, 0.3)",
    ...variantStyles[variantType],
  };

  const mergedSx: ButtonProps["sx"] = Array.isArray(sx)
    ? [baseSx, ...sx]
    : sx
      ? [baseSx, sx]
      : baseSx;

  return (
    <Button {...props} sx={mergedSx}>
      {children}
    </Button>
  );
}
