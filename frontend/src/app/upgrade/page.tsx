"use client";

import React, { useState, useEffect } from "react";
import { Box, CircularProgress, Alert, Button } from "@mui/material";
import { HeaderMUI as Header, FooterMUI as Footer } from "@/components/home";
import {
  PricingHeroMUI as PricingHero,
  PricingGridMUI as PricingGrid,
  PaymentMethodsMUI as PaymentMethods,
  PlanTypeSwitchMUI as PlanTypeSwitch,
  type PricingPlan,
  type PlanType,
  convertAPITariffToPricingPlan,
} from "../../components/pricing";
import { getTariffs } from "../../services/tariffsApi";
import { AlertDialog } from "@/components/modals";

// Месячные планы (подписка) - заглушка на время загрузки
const monthlyPlansDefault: PricingPlan[] = [];

// Разовые планы (сессионные) - заглушка на время загрузки
const sessionPlansDefault: PricingPlan[] = [];

export default function UpgradePage() {
  const [selectedPlanType, setSelectedPlanType] = useState<PlanType>("monthly");
  const [monthlyPlans, setMonthlyPlans] =
    useState<PricingPlan[]>(monthlyPlansDefault);
  const [sessionPlans, setSessionPlans] =
    useState<PricingPlan[]>(sessionPlansDefault);
  const [currentPlan, setCurrentPlan] = useState<string | null>(null);
  const [isLoadingTariffs, setIsLoadingTariffs] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Состояние для модального окна
  const [infoModal, setInfoModal] = useState({ isOpen: false, message: "" });

  // Получаем планы в зависимости от выбранного типа
  const getCurrentPlans = (): PricingPlan[] => {
    return selectedPlanType === "monthly" ? monthlyPlans : sessionPlans;
  };

  // Загружаем тарифы из API
  useEffect(() => {
    const loadTariffs = async () => {
      try {
        setIsLoadingTariffs(true);
        setErrorMessage(null);

        const tariffsData = await getTariffs();

        // Преобразуем данные от API в формат компонента
        const convertedMonthlyPlans = tariffsData.monthly_plans.map(
          convertAPITariffToPricingPlan,
        );
        const convertedSessionPlans = tariffsData.one_time_packages.map(
          convertAPITariffToPricingPlan,
        );

        setMonthlyPlans(convertedMonthlyPlans);
        setSessionPlans(convertedSessionPlans);

        // Устанавливаем текущий план если есть
        if (tariffsData.current_plan) {
          setCurrentPlan(tariffsData.current_plan.name);
        }
      } catch (error) {
        console.error("Ошибка при загрузке тарифов:", error);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Ошибка при загрузке тарифов",
        );
      } finally {
        setIsLoadingTariffs(false);
      }
    };

    loadTariffs();
  }, []);

  const handleUpgrade = (planId: string) => {
    if (planId === currentPlan) return;

    // Здесь будет интеграция с системой платежей
    console.log(`Upgrading to ${planId}`);
    setInfoModal({
      isOpen: true,
      message: `Переход на план ${planId} будет реализован в следующих версиях!`,
    });
  };

  const heroTitle = (
    <>
      Выберите{" "}
      <span className="bg-gradient-to-r from-orange-500 to-orange-400 bg-clip-text text-transparent">
        тариф
      </span>
    </>
  );

  // Показываем ошибку если не удалось загрузить тарифы
  if (errorMessage) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          backgroundColor: "var(--color-brand-bg)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Box sx={{ textAlign: "center", maxWidth: 600, px: 3 }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            Ошибка загрузки тарифов
          </Alert>
          <Box sx={{ color: "rgb(148, 163, 184)", mb: 3 }}>{errorMessage}</Box>
          <Button
            onClick={() => window.location.reload()}
            variant="contained"
            sx={{
              backgroundColor: "var(--color-brand-primary)",
              "&:hover": { backgroundColor: "rgb(220, 48, 0)" },
            }}
          >
            Попробовать еще раз
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E0E11] relative overflow-hidden">
      {/* Радиальный градиент фон */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full"
          style={{
            backgroundColor: "var(--color-brand-primary)",
            opacity: 0.08,
            filter: "blur(128px)",
          }}
        />
        <div
          className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full"
          style={{
            backgroundColor: "white",
            opacity: 0.06,
            filter: "blur(128px)",
          }}
        />
      </div>

      <div className="relative z-10">
        <Header />

        <Box component="main" sx={{ pt: 4, pb: 8 }}>
          <PricingHero
            title={heroTitle}
            description="Подсказки от ИИ во время собеседования"
          />

          <PlanTypeSwitch
            selectedType={selectedPlanType}
            onTypeChange={setSelectedPlanType}
          />

          {isLoadingTariffs ? (
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                py: 10,
              }}
            >
              <CircularProgress sx={{ color: "var(--color-brand-primary)" }} />
            </Box>
          ) : (
            <PricingGrid
              plans={getCurrentPlans()}
              currentPlan={currentPlan}
              onUpgrade={handleUpgrade}
            />
          )}

          <PaymentMethods />
        </Box>

        <Footer />

        {/* Модальное окно */}
        <AlertDialog
          isOpen={infoModal.isOpen}
          onClose={() => setInfoModal({ isOpen: false, message: "" })}
          message={infoModal.message}
          tone="info"
        />
      </div>
    </div>
  );
}
