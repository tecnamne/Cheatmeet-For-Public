"use client";

import React from "react";
import { Box, Slide } from "@mui/material";

interface StepTransitionMUIProps {
  stepKey: string | number;
  children: React.ReactNode;
  direction: "forward" | "backward";
}

/**
 * Slide transitions для multi-step forms (MUI7 версия)
 *
 * Анимирует переход между шагами регистрации
 * - forward: slide from right to left
 * - backward: slide from left to right
 *
 * @example
 * <StepTransitionMUI stepKey={currentStep} direction={direction}>
 *   <Step1Form />
 * </StepTransitionMUI>
 */
export default function StepTransitionMUI({
  stepKey,
  children,
  direction,
}: StepTransitionMUIProps) {
  return (
    <Box sx={{ width: "100%", overflow: "hidden" }}>
      <Slide
        key={stepKey}
        direction={direction === "forward" ? "left" : "right"}
        in={true}
        timeout={350}
        mountOnEnter
        unmountOnExit
      >
        <Box>{children}</Box>
      </Slide>
    </Box>
  );
}
