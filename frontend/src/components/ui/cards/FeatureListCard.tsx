/**
 * Карточка с заголовком-бейджем и списком пунктов
 *
 * @example
 * <FeatureListCard
 *   badge={<BadgeLabel color="yellow" icon={<SpeedIcon />}>Скорость</BadgeLabel>}
 *   items={['Ответы 0.3–2 сек', 'Быстрый / детальный режим']}
 * />
 */

import { Box, BoxProps, Stack } from "@mui/material";
import { ReactNode } from "react";
import { Check } from "@mui/icons-material";

interface FeatureListCardProps extends BoxProps {
  /** Бейдж в верхней части */
  badge: ReactNode;
  /** Список пунктов */
  items: string[];
}

export function FeatureListCard({
  badge,
  items,
  sx,
  ...props
}: FeatureListCardProps) {
  return (
    <Box sx={{ ...sx }} {...props}>
      <Box sx={{ mb: 2 }}>{badge}</Box>
      <Stack spacing={1.5}>
        {items.map((item, index) => (
          <Box
            key={index}
            sx={{
              display: "flex",
              alignItems: "flex-start",
              gap: 1.5,
            }}
          >
            <Check
              sx={{
                fontSize: 20,
                color: "rgb(74, 222, 128)",
                mt: 0.25,
                flexShrink: 0,
              }}
            />
            <Box
              sx={{
                fontSize: "14px",
                color: "rgb(148, 163, 184)",
                lineHeight: 1.6,
              }}
            >
              {item}
            </Box>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}
