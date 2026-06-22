/**
 * Карточка тарифа (MUI7)
 *
 * @example
 * <TariffCardMUI
 *   plan={tariffPlan}
 *   isCurrentPlan={false}
 *   onUpgrade={handleUpgrade}
 * />
 */

import {
  Card,
  CardContent,
  Box,
  Typography,
  Button,
  Stack,
  Chip,
} from "@mui/material";
import { Info } from "@mui/icons-material";
import { TariffFromAPI } from "../../services/tariffsApi";

export interface PricingPlan {
  id: string;
  name: string;
  display_name: string;
  subtitle: string;
  targetAudience: string;
  minutes: number;
  price: number;
  price_display: string;
  period?: string;
  popular: boolean;
  buttonText: string;
  planType: "monthly" | "session";
  features?: string[];
}

interface TariffCardMUIProps {
  plan: PricingPlan;
  isCurrentPlan: boolean;
  onUpgrade: (planId: string) => void;
}

export default function TariffCardMUI({
  plan,
  isCurrentPlan,
  onUpgrade,
}: TariffCardMUIProps) {
  return (
    <Card
      sx={{
        position: "relative",
        background:
          "linear-gradient(135deg, var(--color-brand-card) 0%, rgba(14, 14, 17, 0.95) 100%)",
        backdropFilter: "blur(8px)",
        border: plan.popular
          ? "1px solid rgba(251, 146, 60, 0.5)"
          : "1px solid rgba(255, 255, 255, 0.08)",
        borderRadius: "16px",
        boxShadow: plan.popular
          ? "0 8px 32px rgba(251, 146, 60, 0.2)"
          : "0 4px 16px rgba(0, 0, 0, 0.3)",
        transition: "all 0.3s ease",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "visible",
        ...(isCurrentPlan && {
          outline: "2px solid rgb(34, 197, 94)",
          outlineOffset: "2px",
        }),
        "&:hover": {
          transform: "translateY(-8px)",
          boxShadow: plan.popular
            ? "0 12px 40px rgba(251, 146, 60, 0.3)"
            : "0 8px 24px rgba(0, 0, 0, 0.4)",
        },
      }}
    >
      {/* Популярный бейдж */}
      {plan.popular && (
        <Box
          sx={{
            position: "absolute",
            top: -16,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1,
          }}
        >
          <Chip
            label="Популярный"
            sx={{
              background:
                "linear-gradient(90deg, var(--color-brand-primary), rgb(251, 146, 60))",
              color: "white",
              fontWeight: 600,
              fontSize: "0.875rem",
              px: 2,
            }}
          />
        </Box>
      )}

      {/* Текущий план бейдж */}
      {isCurrentPlan && (
        <Box
          sx={{
            position: "absolute",
            top: -16,
            right: 16,
            zIndex: 1,
          }}
        >
          <Chip
            label="Активен"
            color="success"
            sx={{
              fontWeight: 600,
              fontSize: "0.875rem",
            }}
          />
        </Box>
      )}

      <CardContent
        sx={{
          p: 3,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        {/* Название плана */}
        <Box sx={{ textAlign: "center", mb: 1 }}>
          <Typography
            variant="h5"
            sx={{
              color: "white",
              fontWeight: 700,
              mb: 0.5,
            }}
          >
            {plan.display_name}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: "rgb(148, 163, 184)",
            }}
          >
            {plan.subtitle}
          </Typography>
        </Box>

        {/* Минуты - главный акцент */}
        <Box sx={{ textAlign: "center", mb: 1 }}>
          <Box sx={{ mb: 0.5 }}>
            <Typography
              component="span"
              sx={{
                color: "white",
                fontWeight: 700,
                fontSize: { xs: "3rem", md: "3.5rem" },
                lineHeight: 1,
              }}
            >
              {plan.minutes}
            </Typography>
            <Typography
              component="span"
              sx={{
                color: "white",
                fontWeight: 400,
                fontSize: { xs: "1.25rem", md: "1.5rem" },
                ml: 1,
              }}
            >
              минут
            </Typography>
          </Box>
          <Typography
            variant="body2"
            sx={{
              color: "rgb(148, 163, 184)",
              fontSize: "0.875rem",
            }}
          >
            {plan.planType === "session" ? "в неделю" : "в месяц"}
          </Typography>
        </Box>

        {/* Описание целевой аудитории */}
        <Box
          sx={{
            backgroundColor: "rgba(251, 146, 60, 0.05)",
            border: "1px solid rgba(251, 146, 60, 0.2)",
            borderRadius: "8px",
            p: 1.5,
            mb: 1,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="flex-start">
            <Info
              sx={{
                color: "rgb(251, 146, 60)",
                fontSize: 20,
                mt: 0.3,
                flexShrink: 0,
              }}
            />
            <Typography
              variant="body2"
              sx={{
                color: "rgb(203, 213, 225)",
                lineHeight: 1.6,
              }}
            >
              {plan.targetAudience}
            </Typography>
          </Stack>
        </Box>

        {/* Цена - внизу перед кнопкой */}
        <Box sx={{ textAlign: "center", mb: 1 }}>
          {plan.price === 0 ? (
            <Typography
              sx={{
                color: "rgb(148, 163, 184)",
                fontWeight: 600,
                fontSize: "1rem",
              }}
            >
              Бесплатно
            </Typography>
          ) : (
            <Box>
              <Typography
                sx={{
                  color: "white",
                  fontWeight: 600,
                  fontSize: "1.5rem",
                }}
              >
                {plan.price_display}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: "rgb(148, 163, 184)",
                  fontSize: "0.75rem",
                }}
              >
                {plan.period || "в месяц"}
              </Typography>
            </Box>
          )}
        </Box>

        {/* Кнопка */}
        <Box sx={{ mt: "auto", pt: 1 }}>
          {isCurrentPlan ? (
            <Button
              fullWidth
              variant="contained"
              disabled
              sx={{
                backgroundColor: "rgb(34, 197, 94)",
                color: "white",
                py: 1.25,
                fontWeight: 600,
                fontSize: "1rem",
                textTransform: "none",
                borderRadius: "12px",
              }}
            >
              Текущий план
            </Button>
          ) : (
            <Button
              fullWidth
              variant="contained"
              onClick={() => onUpgrade(plan.id)}
              sx={{
                backgroundColor: "var(--color-brand-primary)",
                color: "white",
                py: 1.25,
                fontWeight: 600,
                fontSize: "1rem",
                textTransform: "none",
                borderRadius: "12px",
                "&:hover": {
                  backgroundColor: "var(--color-brand-primary)",
                  opacity: 0.9,
                  transform: "translateY(-2px)",
                },
              }}
            >
              {plan.buttonText}
            </Button>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

// Функция для преобразования данных от API в формат компонента
export const convertAPITariffToPricingPlan = (
  tariff: TariffFromAPI,
): PricingPlan => {
  return {
    id: tariff.id.toString(),
    name: tariff.name,
    display_name: tariff.display_name,
    subtitle: tariff.subtitle,
    targetAudience: tariff.main_description,
    minutes: tariff.minutes,
    price: tariff.price,
    price_display: tariff.price_display,
    period: tariff.price_period || undefined,
    popular: tariff.is_popular,
    buttonText: tariff.button_text,
    planType: tariff.tariff_type === "monthly" ? "monthly" : "session",
    features: tariff.features,
  };
};
