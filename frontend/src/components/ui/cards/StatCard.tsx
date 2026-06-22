/**
 * Карточка статистики с большой цифрой и подписью
 *
 * @example
 * <StatCard label="Общий балл" value="87%" color="purple" />
 * <StatCard label="Тех навыки" value="92%" color="blue" />
 */

import { Box, BoxProps, Typography } from "@mui/material";

interface StatCardProps extends BoxProps {
  /** Подпись под цифрой */
  label: string;
  /** Значение (обычно процент) */
  value: string;
  /** Цвет значения */
  color?: "purple" | "blue" | "green" | "orange" | "red";
}

const colorMap = {
  purple: "rgb(192, 132, 252)",
  blue: "rgb(96, 165, 250)",
  green: "rgb(74, 222, 128)",
  orange: "rgb(251, 146, 60)",
  red: "rgb(248, 113, 113)",
};

export function StatCard({
  label,
  value,
  color = "purple",
  sx,
  ...props
}: StatCardProps) {
  return (
    <Box
      sx={{
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        borderRadius: "12px",
        p: 3,
        textAlign: "center",
        ...sx,
      }}
      {...props}
    >
      <Typography
        sx={{
          fontSize: "14px",
          color: "rgb(148, 163, 184)",
          mb: 1,
        }}
      >
        {label}
      </Typography>
      <Typography
        sx={{
          fontSize: "2.5rem",
          fontWeight: 700,
          color: colorMap[color],
          lineHeight: 1,
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}
