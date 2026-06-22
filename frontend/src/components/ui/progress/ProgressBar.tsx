/**
 * Горизонтальный прогресс-бар с градиентом
 *
 * @example
 * <ProgressBar label="Конкретность" value={85} />
 * <ProgressBar label="Полнота" value={78} />
 */

import { Box, BoxProps, Typography } from "@mui/material";

interface ProgressBarProps extends BoxProps {
  /** Название метрики */
  label: string;
  /** Значение от 0 до 100 */
  value: number;
}

export function ProgressBar({ label, value, sx, ...props }: ProgressBarProps) {
  return (
    <Box sx={{ ...sx }} {...props}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          mb: 1,
        }}
      >
        <Typography sx={{ fontSize: "14px", color: "rgb(148, 163, 184)" }}>
          {label}
        </Typography>
        <Typography sx={{ fontSize: "14px", color: "white", fontWeight: 600 }}>
          {value}%
        </Typography>
      </Box>
      <Box
        sx={{
          height: "8px",
          backgroundColor: "rgba(255, 255, 255, 0.05)",
          borderRadius: "4px",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            height: "100%",
            width: `${value}%`,
            background:
              "linear-gradient(90deg, var(--color-brand-primary), rgb(168, 85, 247))",
            borderRadius: "4px",
            transition: "width 0.5s ease",
          }}
        />
      </Box>
    </Box>
  );
}
