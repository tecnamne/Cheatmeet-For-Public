/**
 * Цветной бейдж с иконкой для обозначения категорий/статусов
 *
 * @example
 * <BadgeLabel color="cyan" icon={<MicIcon />}>Система слушает интервью</BadgeLabel>
 * <BadgeLabel color="blue">Транскрипция вопросов</BadgeLabel>
 */

import { Box, BoxProps } from "@mui/material";
import { ReactNode } from "react";

interface BadgeLabelProps extends BoxProps {
  /** Цвет бейджа */
  color?: "cyan" | "blue" | "purple" | "green" | "yellow" | "orange" | "red";
  /** Иконка слева от текста */
  icon?: ReactNode;
  /** Содержимое бейджа */
  children: ReactNode;
}

const colorMap = {
  cyan: {
    bg: "rgba(6, 182, 212, 0.1)",
    border: "rgba(6, 182, 212, 0.2)",
    text: "rgb(34, 211, 238)",
  },
  blue: {
    bg: "rgba(59, 130, 246, 0.1)",
    border: "rgba(59, 130, 246, 0.2)",
    text: "rgb(96, 165, 250)",
  },
  purple: {
    bg: "rgba(168, 85, 247, 0.1)",
    border: "rgba(168, 85, 247, 0.2)",
    text: "rgb(192, 132, 252)",
  },
  green: {
    bg: "rgba(34, 197, 94, 0.1)",
    border: "rgba(34, 197, 94, 0.2)",
    text: "rgb(74, 222, 128)",
  },
  yellow: {
    bg: "rgba(234, 179, 8, 0.1)",
    border: "rgba(234, 179, 8, 0.2)",
    text: "rgb(250, 204, 21)",
  },
  orange: {
    bg: "rgba(251, 146, 60, 0.1)",
    border: "rgba(251, 146, 60, 0.2)",
    text: "rgb(251, 146, 60)",
  },
  red: {
    bg: "rgba(239, 68, 68, 0.1)",
    border: "rgba(239, 68, 68, 0.2)",
    text: "rgb(248, 113, 113)",
  },
};

export function BadgeLabel({
  color = "blue",
  icon,
  children,
  sx,
  ...props
}: BadgeLabelProps) {
  const colors = colorMap[color];

  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: icon ? 1 : 0,
        px: 1.5,
        py: 0.75,
        borderRadius: "8px",
        backgroundColor: colors.bg,
        border: `1px solid ${colors.border}`,
        color: colors.text,
        fontSize: "14px",
        fontWeight: 500,
        ...sx,
      }}
      {...props}
    >
      {icon && (
        <Box sx={{ display: "flex", alignItems: "center", fontSize: "16px" }}>
          {icon}
        </Box>
      )}
      {children}
    </Box>
  );
}
