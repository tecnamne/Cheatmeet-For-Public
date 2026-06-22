/**
 * Карточка шага процесса с бейджем и описанием
 *
 * @example
 * <FeatureStepCard
 *   badge={<BadgeLabel color="cyan" icon={<MicIcon />}>Система слушает</BadgeLabel>}
 *   description="Фокус на живом диалоге"
 * />
 */

import { Box, BoxProps, Typography } from "@mui/material";
import { ReactNode } from "react";

interface FeatureStepCardProps extends BoxProps {
  /** Бейдж в верхней части карточки */
  badge: ReactNode;
  /** Описание под бейджем */
  description: string;
}

export function FeatureStepCard({
  badge,
  description,
  sx,
  ...props
}: FeatureStepCardProps) {
  return (
    <Box
      sx={{
        position: "relative",
        overflow: "hidden",
        borderRadius: "18px",
        border: "1px solid var(--color-border-muted)",
        background:
          "linear-gradient(180deg, rgba(var(--color-brand-card-rgb), 0.92) 0%, rgba(var(--color-brand-bg-rgb), 0.5) 100%)",
        p: 3,
        boxShadow: "0 0 0 1px var(--color-slate-15)",
        transition: "transform 0.16s ease, box-shadow 0.16s ease",
        "&:before": {
          content: '""',
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 2,
          background:
            "linear-gradient(90deg, var(--color-primary-25) 0%, transparent 55%)",
          opacity: 0.9,
        },
        "&:after": {
          content: '""',
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at 80% 20%, var(--color-primary-08) 0%, transparent 45%)",
          opacity: 0.9,
        },
        "&:hover": {
          transform: "translateY(-4px)",
          boxShadow:
            "0 0 0 1px var(--color-border-strong), 0 18px 40px var(--color-black-30)",
        },
        ...sx,
      }}
      {...props}
    >
      <Box sx={{ mb: 2 }}>{badge}</Box>
      <Typography
        sx={{
          fontSize: "14px",
          color: "var(--color-text-muted)",
          lineHeight: 1.6,
        }}
      >
        {description}
      </Typography>
    </Box>
  );
}
