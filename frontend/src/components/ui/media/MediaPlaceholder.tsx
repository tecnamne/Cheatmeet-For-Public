/**
 * Плейсхолдер под видео/картинку для лендинга.
 * Нужен, чтобы верстка была готова до появления реальных медиа.
 *
 * @example
 * <MediaPlaceholder
 *   variant="video"
 *   title="Демо интерфейса во время интервью"
 *   hint="(видео скоро)"
 * />
 */

import { Box, BoxProps, Stack, Typography } from "@mui/material";
import { ReactNode } from "react";
import { PlayArrow, Image as ImageIcon } from "@mui/icons-material";

export interface MediaPlaceholderProps extends Omit<BoxProps, "title"> {
  variant: "video" | "image";
  title: string;
  hint?: string;
  aspectRatio?: number;
  icon?: ReactNode;
  showCaption?: boolean;
}

export function MediaPlaceholder({
  variant,
  title,
  hint,
  aspectRatio = 16 / 9,
  icon,
  showCaption = true,
  sx,
  ...props
}: MediaPlaceholderProps) {
  const defaultIcon =
    variant === "video" ? (
      <PlayArrow sx={{ fontSize: 24, color: "var(--color-brand-secondary)" }} />
    ) : (
      <ImageIcon sx={{ fontSize: 22, color: "var(--color-text-muted)" }} />
    );

  return (
    <Box
      sx={{
        position: "relative",
        borderRadius: "24px",
        border: "1px solid var(--color-border-muted)",
        background:
          "linear-gradient(180deg, rgba(var(--color-brand-card-rgb), 0.9) 0%, rgba(var(--color-brand-bg-rgb), 0.55) 100%)",
        overflow: "hidden",
        boxShadow:
          "0 0 0 1px var(--color-border-muted), 0 18px 48px var(--color-black-30)",
        ...sx,
      }}
      {...props}
    >
      <Box
        sx={{
          position: "relative",
          width: "100%",
          aspectRatio: `${aspectRatio}`,
          borderBottom:
            showCaption && (title || hint) ? "1px solid var(--color-border-muted)" : "none",
          background:
            "radial-gradient(circle at 82% 18%, var(--color-primary-15) 0%, transparent 52%), radial-gradient(circle at 15% 85%, var(--color-glow-light) 0%, transparent 55%), linear-gradient(135deg, var(--color-surface-ghost) 0%, rgba(var(--color-brand-bg-rgb), 0.2) 100%)",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: 0.9,
            backgroundImage:
              "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
            backgroundSize: "34px 34px",
          }}
        />

        <Box
          sx={{
            position: "absolute",
            left: 16,
            top: 16,
            borderRadius: "999px",
            border: "1px solid var(--color-border-muted)",
            backgroundColor: "rgba(var(--color-brand-bg-rgb), 0.35)",
            backdropFilter: "blur(8px)",
            px: 1.25,
            py: 0.5,
          }}
        >
          <Typography
            sx={{
              fontSize: "0.75rem",
              fontWeight: 800,
              letterSpacing: "0.02em",
              color:
                variant === "video"
                  ? "var(--color-brand-secondary)"
                  : "var(--color-text-muted)",
            }}
          >
            {variant === "video" ? "Видео" : "Изображение"}
          </Typography>
        </Box>

        <Box
          sx={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Box
            sx={{
              width: 84,
              height: 84,
              borderRadius: "26px",
              border: "1px solid var(--color-border-muted)",
              backgroundColor: "rgba(var(--color-brand-bg-rgb), 0.35)",
              backdropFilter: "blur(10px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow:
                "0 0 0 1px var(--color-slate-15), 0 0 0 10px rgba(var(--color-brand-bg-rgb), 0.25)",
            }}
          >
            {icon ?? defaultIcon}
          </Box>
        </Box>

        <Box
          sx={{
            position: "absolute",
            left: 14,
            right: 14,
            top: 14,
            height: 34,
            borderRadius: "14px",
            border: "1px solid var(--color-border-muted)",
            backgroundColor: "rgba(var(--color-brand-bg-rgb), 0.35)",
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            px: 1.25,
            gap: 0.9,
          }}
        >
          <Box sx={{ width: 8, height: 8, borderRadius: "999px", backgroundColor: "var(--color-border-strong)" }} />
          <Box sx={{ width: 8, height: 8, borderRadius: "999px", backgroundColor: "var(--color-border-strong)" }} />
          <Box sx={{ width: 8, height: 8, borderRadius: "999px", backgroundColor: "var(--color-border-strong)" }} />
        </Box>
      </Box>

      {showCaption && (title || hint) ? (
        <Box sx={{ px: { xs: 2.5, md: 3 }, py: 2.25 }}>
          <Stack spacing={0.5}>
            {title ? (
              <Typography
                sx={{
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: { xs: "0.95rem", md: "1rem" },
                  lineHeight: 1.25,
                }}
              >
                {title}
              </Typography>
            ) : null}
            {hint ? (
              <Typography
                sx={{
                  color: "var(--color-text-muted)",
                  fontSize: "0.85rem",
                }}
              >
                {hint}
              </Typography>
            ) : null}
          </Stack>
        </Box>
      ) : null}
    </Box>
  );
}
