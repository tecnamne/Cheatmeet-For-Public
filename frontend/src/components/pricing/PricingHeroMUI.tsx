/**
 * Hero секция страницы тарифов (MUI7)
 *
 * @example
 * <PricingHeroMUI
 *   title={<>Выберите свой <span>тарифный план</span></>}
 *   description="Описание тарифов"
 * />
 */

import { Box, Typography, Container } from "@mui/material";
import React from "react";

interface PricingHeroMUIProps {
  title: React.ReactNode;
  description: string;
}

export default function PricingHeroMUI({
  title,
  description,
}: PricingHeroMUIProps) {
  return (
    <Box
      component="section"
      sx={{
        pt: { xs: 8, md: 16 },
        pb: { xs: 4, md: 6 },
        px: { xs: 2, sm: 3, lg: 4 },
      }}
    >
      <Container maxWidth="lg">
        <Box sx={{ textAlign: "center" }}>
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: "2.5rem", md: "4rem" },
              fontWeight: 700,
              color: "white",
              mb: 3,
              lineHeight: 1.2,
            }}
          >
            {title}
          </Typography>
          <Typography
            variant="h5"
            sx={{
              fontSize: { xs: "1.125rem", md: "1.25rem" },
              color: "rgb(203, 213, 225)",
              maxWidth: "900px",
              mx: "auto",
              mb: 4,
              lineHeight: 1.6,
            }}
          >
            {description}
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
