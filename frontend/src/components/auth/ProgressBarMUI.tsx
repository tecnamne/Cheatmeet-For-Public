"use client";

import { Box } from "@mui/material";
import { Check } from "@mui/icons-material";

interface ProgressBarMUIProps {
  currentStep: number; // 1-based (1, 2, 3)
  totalSteps: number;
}

/**
 * Step indicator для multi-step forms (MUI7 версия)
 *
 * Используется в register page для отображения прогресса 3-шаговой формы
 *
 * @example
 * <ProgressBarMUI currentStep={2} totalSteps={3} />
 */
export default function ProgressBarMUI({
  currentStep,
  totalSteps,
}: ProgressBarMUIProps) {
  return (
    <Box sx={{ mb: 4 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {Array.from({ length: totalSteps }, (_, index) => {
          const step = index + 1;
          const isActive = step === currentStep;
          const isCompleted = step < currentStep;

          return (
            <Box key={step} sx={{ display: "flex", alignItems: "center" }}>
              {/* Step circle */}
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s ease-in-out",
                  backgroundColor: isActive
                    ? "var(--color-brand-primary)"
                    : isCompleted
                      ? "rgb(251, 146, 60)"
                      : "rgb(71, 85, 105)",
                  boxShadow: isActive
                    ? "0 0 16px rgba(250, 54, 0, 0.5)"
                    : "none",
                }}
              >
                {isCompleted && (
                  <Check
                    sx={{
                      fontSize: 8,
                      color: "white",
                    }}
                  />
                )}
              </Box>

              {/* Connecting line */}
              {step < totalSteps && (
                <Box
                  sx={{
                    width: 32,
                    height: 1,
                    mx: 1,
                    transition: "all 0.2s ease-in-out",
                    backgroundColor: isCompleted
                      ? "rgb(251, 146, 60)"
                      : "rgb(71, 85, 105)",
                  }}
                />
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
