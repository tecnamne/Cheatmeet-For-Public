"use client";

import Link from "next/link";
import { Box, Container, Typography, Button } from "@mui/material";
import { ArrowBack } from "@mui/icons-material";

interface AuthLayoutMUIProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackClick?: () => void;
}

/**
 * Layout wrapper для страниц авторизации (MUI7 версия)
 *
 * Используется на всех auth страницах: login, register, forgot-password, reset-password, recover-account
 *
 * @example
 * <AuthLayoutMUI title="Вход в аккаунт" subtitle="Введите ваши данные">
 *   <LoginForm />
 * </AuthLayoutMUI>
 */
export default function AuthLayoutMUI({
  children,
  title,
  subtitle,
  showBackButton = true,
  onBackClick,
}: AuthLayoutMUIProps) {
  return (
    <Box
      component="main"
      suppressHydrationWarning
      sx={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, var(--color-brand-bg) 0%, var(--color-brand-card) 50%, var(--color-brand-bg) 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: 2,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Radial gradient background (как на главной) */}
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
        }}
      >
        {/* Orange gradient circle - top left */}
        <Box
          sx={{
            position: "absolute",
            top: "25%",
            left: "25%",
            width: "384px",
            height: "384px",
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-brand-primary) 25%, transparent) 0%, transparent 70%)",
            filter: "blur(128px)",
            transform: "translate(-50%, -50%)",
          }}
        />
        {/* White gradient circle - bottom right */}
        <Box
          sx={{
            position: "absolute",
            bottom: "25%",
            right: "25%",
            width: "384px",
            height: "384px",
            background:
              "radial-gradient(circle, var(--color-glow-light) 0%, transparent 70%)",
            filter: "blur(128px)",
            transform: "translate(50%, 50%)",
          }}
        />
      </Box>

      {/* Content container */}
      <Container
        maxWidth="md"
        sx={{
          position: "relative",
          zIndex: 10,
          maxWidth: "448px !important", // точный max-w-md из Tailwind
        }}
      >
        <Box
          sx={{
            backgroundColor: "rgb(var(--color-brand-card-rgb, 24 24 27) / 0.8)",
            backdropFilter: "blur(12px)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "16px",
            p: { xs: 4, md: 5 },
            boxShadow:
              "0 25px 50px -12px color-mix(in srgb, var(--color-brand-bg) 70%, transparent)",
          }}
        >
          {/* Back button */}
          {showBackButton && (
            <Box sx={{ mb: 3 }}>
              <Button
                component={Link}
                href="/"
                onClick={onBackClick}
                startIcon={<ArrowBack />}
                sx={{
                  color: "var(--color-brand-primary)",
                  textTransform: "none",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  "&:hover": {
                    color: "var(--color-primary-90)",
                    backgroundColor: "transparent",
                  },
                }}
              >
                На главную
              </Button>
            </Box>
          )}

          {/* Title and subtitle */}
          {title && (
            <Box sx={{ textAlign: "center", mb: 4 }}>
              <Typography
                variant="h1"
                sx={{
                  fontSize: { xs: "2rem", md: "2.5rem" },
                  fontWeight: 700,
                  mb: 1,
                  background:
                    "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
                  backgroundClip: "text",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                {title}
              </Typography>
              {subtitle && (
                <Typography
                  variant="body1"
                  sx={{
                    color: "var(--color-text-muted)",
                    fontSize: "1rem",
                  }}
                >
                  {subtitle}
                </Typography>
              )}
            </Box>
          )}

          {/* Page content */}
          {children}
        </Box>
      </Container>
    </Box>
  );
}
