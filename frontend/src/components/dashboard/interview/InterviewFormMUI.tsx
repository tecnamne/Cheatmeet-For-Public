/**
 * InterviewFormMUI - Обёртка для формы нового интервью с MUI7
 *
 * Оборачивает существующий InterviewForm в MUI контейнеры для единообразия.
 *
 * @example
 * <InterviewFormMUI />
 */

import React from "react";
import { Box } from "@mui/material";
import InterviewForm from "./InterviewForm";

const InterviewFormMUI: React.FC = () => {
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <InterviewForm />
    </Box>
  );
};

export default InterviewFormMUI;
