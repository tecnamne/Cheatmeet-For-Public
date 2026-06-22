"use client";

import Link from "next/link";
import { trackEvent } from "@/lib/analytics";
import { Box, Button, Stack, Typography } from "@mui/material";

export default function FinalCTAMUI() {
  const handleCTAClick = (action: string) => {
    trackEvent("mrk_cta_clicked", {
      cta_id: `final_cta_${action}`,
      cta_label: action === "free" ? "Создать аккаунт" : "Посмотреть интерфейс",
      section: "final_cta",
      destination_path: action === "free" ? "/register" : "/",
    });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Box
      component="section"
      sx={{
        position: "relative",
        py: { xs: 8, md: 12 },
        px: { xs: 3, lg: 4 },
        backgroundColor: "var(--color-brand-bg)",
        overflow: "hidden",
      }}
    >
      <Box sx={{ maxWidth: 960, mx: "auto" }}>
        <Box
          sx={{
            position: "relative",
            borderRadius: 4,
            p: { xs: 4, md: 6 },
            textAlign: "center",
            backgroundColor: "var(--color-brand-card)",
            border: "1px solid var(--color-border-muted)",
            boxShadow: "0 18px 48px var(--color-black-30)",
            overflow: "hidden",
          }}
        >
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background:
                "radial-gradient(circle at 80% 20%, var(--color-primary-15) 0%, transparent 45%)",
              opacity: 0.85,
            }}
          />
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              opacity: 0.35,
              backgroundImage:
                "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
              backgroundSize: "42px 42px",
              maskImage:
                "radial-gradient(circle at 50% 20%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.9) 45%, rgba(0,0,0,0) 78%)",
            }}
          />

          <Box sx={{ position: "relative" }}>
          <Stack spacing={2.5} sx={{ mb: 4 }}>
            <Typography
              variant="h2"
              component="h2"
              sx={{
                fontWeight: 800,
                fontSize: { xs: 28, md: 38 },
                lineHeight: 1.1,
                color: "var(--color-brand-secondary)",
              }}
            >
              Найди работу мечты с AI Interview Copilot
            </Typography>
          </Stack>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            justifyContent="center"
          >
            <Button
              component={Link}
              href="/register"
              onClick={() => handleCTAClick("free")}
              sx={{
                alignSelf: "center",
                backgroundColor: "var(--color-brand-primary)",
                color: "var(--color-brand-secondary)",
                px: 4,
                py: 1.75,
                borderRadius: 2,
                fontWeight: 700,
                fontSize: 16,
                textTransform: "none",
                "&:hover": {
                  backgroundColor: "var(--color-primary-90)",
                  transform: "translateY(-1px)",
                },
                transition: "all 0.16s ease",
              }}
            >
              Создать аккаунт
            </Button>

            <Button
              onClick={() => {
                handleCTAClick("demo");
                scrollToTop();
              }}
              sx={{
                alignSelf: "center",
                border: "1px solid var(--color-border-muted)",
                backgroundColor: "transparent",
                color: "var(--color-brand-secondary)",
                px: 4,
                py: 1.75,
                borderRadius: 2,
                fontWeight: 700,
                fontSize: 16,
                textTransform: "none",
                "&:hover": {
                  borderColor: "var(--color-brand-primary)",
                },
                transition: "all 0.16s ease",
              }}
            >
              Посмотреть интерфейс
            </Button>
          </Stack>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
