/**
 * Переключатель типа тарифного плана (MUI7)
 *
 * @example
 * <PlanTypeSwitchMUI
 *   selectedType={selectedPlanType}
 *   onTypeChange={setSelectedPlanType}
 * />
 */

import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Stack,
} from "@mui/material";
import { CalendarMonth, BoltOutlined } from "@mui/icons-material";

export type PlanType = "monthly" | "session";

interface PlanTypeSwitchMUIProps {
  selectedType: PlanType;
  onTypeChange: (type: PlanType) => void;
}

export default function PlanTypeSwitchMUI({
  selectedType,
  onTypeChange,
}: PlanTypeSwitchMUIProps) {
  const handleChange = (
    _event: React.MouseEvent<HTMLElement>,
    newType: PlanType | null,
  ) => {
    if (newType !== null) {
      onTypeChange(newType);
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        mb: 4,
      }}
    >
      <ToggleButtonGroup
        value={selectedType}
        exclusive
        onChange={handleChange}
        sx={{
          backgroundColor: "var(--color-brand-card)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "12px",
          padding: "6px",
          "& .MuiToggleButton-root": {
            color: "rgb(203, 213, 225)",
            border: "none",
            borderRadius: "8px",
            px: 3,
            py: 1.5,
            fontWeight: 500,
            textTransform: "none",
            transition: "all 0.2s",
            "&:hover": {
              backgroundColor: "rgba(255, 255, 255, 0.05)",
              color: "white",
            },
            "&.Mui-selected": {
              backgroundColor: "var(--color-brand-primary)",
              color: "white",
              boxShadow: "0 4px 12px rgba(250, 54, 0, 0.3)",
              "&:hover": {
                backgroundColor: "var(--color-brand-primary)",
              },
            },
          },
        }}
      >
        <ToggleButton value="monthly">
          <Stack spacing={0.5} alignItems="center">
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <CalendarMonth sx={{ fontSize: 20 }} />
              <Typography variant="body1" component="span" fontWeight={500}>
                Месячные планы
              </Typography>
            </Box>
            <Typography
              variant="caption"
              sx={{ color: "rgb(148, 163, 184)", fontSize: "0.75rem" }}
            >
              Подписка с автопродлением
            </Typography>
          </Stack>
        </ToggleButton>

        <ToggleButton value="session">
          <Stack spacing={0.5} alignItems="center">
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <BoltOutlined sx={{ fontSize: 20 }} />
              <Typography variant="body1" component="span" fontWeight={500}>
                Разовые покупки
              </Typography>
            </Box>
            <Typography
              variant="caption"
              sx={{ color: "rgb(148, 163, 184)", fontSize: "0.75rem" }}
            >
              Минуты сгорают за неделю
            </Typography>
          </Stack>
        </ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
