/**
 * Карточка инсайтов с иконкой, заголовком и списком
 *
 * @example
 * <InsightCard
 *   type="warning"
 *   icon={<WarningIcon />}
 *   title="Что исправить"
 *   items={['Нет метрик в ответах', 'Не применён STAR']}
 * />
 */

import { Box, BoxProps, Typography } from "@mui/material";
import { ReactNode } from "react";

interface InsightCardProps extends BoxProps {
  /** Тип карточки (определяет цвета) */
  type: "warning" | "success" | "info";
  /** Иконка в круглом контейнере */
  icon: ReactNode;
  /** Заголовок карточки */
  title: string;
  /** Список пунктов */
  items: string[];
}

const typeMap = {
  warning: {
    bg: "rgba(234, 179, 8, 0.08)",
    border: "rgba(234, 179, 8, 0.3)",
    iconBg: "rgba(234, 179, 8, 0.1)",
    iconBorder: "rgba(234, 179, 8, 0.2)",
    iconColor: "rgb(250, 204, 21)",
    bulletColor: "rgb(250, 204, 21)",
  },
  success: {
    bg: "rgba(34, 197, 94, 0.08)",
    border: "rgba(34, 197, 94, 0.3)",
    iconBg: "rgba(34, 197, 94, 0.1)",
    iconBorder: "rgba(34, 197, 94, 0.2)",
    iconColor: "rgb(74, 222, 128)",
    bulletColor: "rgb(74, 222, 128)",
  },
  info: {
    bg: "rgba(59, 130, 246, 0.08)",
    border: "rgba(59, 130, 246, 0.3)",
    iconBg: "rgba(59, 130, 246, 0.1)",
    iconBorder: "rgba(59, 130, 246, 0.2)",
    iconColor: "rgb(96, 165, 250)",
    bulletColor: "rgb(96, 165, 250)",
  },
};

export function InsightCard({
  type,
  icon,
  title,
  items,
  sx,
  ...props
}: InsightCardProps) {
  const colors = typeMap[type];

  return (
    <Box
      sx={{
        backgroundColor: colors.bg,
        border: `1px solid ${colors.border}`,
        borderRadius: "12px",
        p: 3,
        ...sx,
      }}
      {...props}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
        {/* Иконка в круглом контейнере */}
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            backgroundColor: colors.iconBg,
            border: `1px solid ${colors.iconBorder}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            color: colors.iconColor,
            fontSize: "20px",
          }}
        >
          {icon}
        </Box>

        <Box sx={{ flex: 1 }}>
          {/* Заголовок */}
          <Typography
            sx={{
              fontSize: "1.125rem",
              fontWeight: 700,
              color: "white",
              mb: 1.5,
            }}
          >
            {title}
          </Typography>

          {/* Список */}
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {items.map((item, index) => (
              <Box
                key={index}
                component="li"
                sx={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 1,
                  mb: index < items.length - 1 ? 1 : 0,
                }}
              >
                <Box
                  sx={{
                    color: colors.bulletColor,
                    mt: 0.5,
                    fontSize: "14px",
                    lineHeight: 1,
                  }}
                >
                  •
                </Box>
                <Typography
                  sx={{
                    fontSize: "14px",
                    color: "rgb(148, 163, 184)",
                    lineHeight: 1.6,
                    flex: 1,
                  }}
                >
                  {item}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
