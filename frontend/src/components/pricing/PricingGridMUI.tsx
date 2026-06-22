/**
 * Сетка тарифных карточек (MUI7)
 *
 * @example
 * <PricingGridMUI
 *   plans={tariffPlans}
 *   currentPlan={currentPlan}
 *   onUpgrade={handleUpgrade}
 * />
 */

import { Box, Container } from "@mui/material";
import TariffCardMUI, { type PricingPlan } from "./TariffCardMUI";

interface PricingGridMUIProps {
  plans: PricingPlan[];
  currentPlan: string | null;
  onUpgrade: (planId: string) => void;
}

export default function PricingGridMUI({
  plans,
  currentPlan,
  onUpgrade,
}: PricingGridMUIProps) {
  // Определяем количество колонок в зависимости от количества планов
  const getGridColumns = () => {
    if (plans.length === 2) return { xs: "1fr", md: "repeat(2, 1fr)" };
    if (plans.length === 3) return { xs: "1fr", md: "repeat(3, 1fr)" };
    if (plans.length === 4)
      return { xs: "1fr", md: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" };
    if (plans.length === 5)
      return { xs: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" };
    return { xs: "1fr", md: "repeat(3, 1fr)" }; // default
  };

  return (
    <Box
      component="section"
      sx={{
        px: { xs: 2, sm: 3, lg: 4 },
        pt: { xs: 4, md: 6 },
        mb: 8,
      }}
    >
      <Container maxWidth="xl">
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: getGridColumns(),
            gap: 4,
            alignItems: "stretch",
            justifyContent: "center",
            mx: "auto",
            maxWidth:
              plans.length === 2
                ? "900px"
                : plans.length === 3
                  ? "1200px"
                  : "100%",
          }}
        >
          {plans.map((plan) => (
            <Box key={plan.id} sx={{ display: "flex" }}>
              <TariffCardMUI
                plan={plan}
                isCurrentPlan={currentPlan ? plan.name === currentPlan : false}
                onUpgrade={onUpgrade}
              />
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
}
