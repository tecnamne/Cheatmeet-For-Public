"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { getUserProfile } from "@/services/profileApi";
import { useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { Button, IconButton, Box, Stack, Drawer } from "@mui/material";

export default function HeaderMUI() {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLoginOrDashboard = async () => {
    try {
      await getUserProfile();
      router.push("/dashboard");
    } catch {
      trackEvent("auth_login_clicked", {
        element: "header_login",
        from_path: pathname,
        to_path: "/login",
      });
      router.push("/login");
    }
  };

  const handleRegisterClick = () => {
    trackEvent("auth_register_clicked", {
      element: "header_register",
      from_path: pathname,
      to_path: "/register",
    });
  };

  const handleNavClick = (section: string) => {
    setMobileMenuOpen(false);

    if (pathname !== "/") {
      router.push(`/#${section}`);
      return;
    }

    const element = document.getElementById(section);
    if (!element) {
      return;
    }

    const headerOffset = 80;
    const elementPosition = element.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth",
    });
  };

  return (
    <>
      <Box
        component="header"
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          backgroundColor: "rgba(14, 14, 17, 0.8)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <Box
          sx={{
            maxWidth: "1280px",
            mx: "auto",
            px: { xs: 3, lg: 4 },
          }}
        >
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ height: { xs: "64px", md: "80px" } }}
          >
            {/* Логотип */}
            <Link
              href="/"
              style={{
                display: "flex",
                alignItems: "center",
                opacity: 1,
                transition: "opacity 0.2s",
              }}
            >
              <Image
                src="/images/ai-interview-copilot-logo.svg"
                alt="AI Interview Copilot"
                width={180}
                height={32}
                style={{ height: "32px", width: "auto" }}
              />
            </Link>

            {/* Десктопная навигация */}
            <Stack
              component="nav"
              direction="row"
              spacing={4}
              sx={{ display: { xs: "none", lg: "flex" }, alignItems: "center" }}
            >
              <Button
                onClick={() => handleNavClick("hero")}
                sx={{
                  color: "white",
                  textTransform: "none",
                  fontSize: "16px",
                  fontWeight: 400,
                  minWidth: "auto",
                  padding: "8px 12px",
                  "&:hover": {
                    backgroundColor: "transparent",
                    color: "var(--color-brand-primary)",
                  },
                  transition: "color 0.2s",
                }}
              >
                Live-помощник
              </Button>
              <Button
                onClick={() => handleNavClick("preparation")}
                sx={{
                  color: "white",
                  textTransform: "none",
                  fontSize: "16px",
                  fontWeight: 400,
                  minWidth: "auto",
                  padding: "8px 12px",
                  "&:hover": {
                    backgroundColor: "transparent",
                    color: "var(--color-brand-primary)",
                  },
                  transition: "color 0.2s",
                }}
              >
                Подготовка
              </Button>
              <Button
                onClick={() => handleNavClick("analysis")}
                sx={{
                  color: "white",
                  textTransform: "none",
                  fontSize: "16px",
                  fontWeight: 400,
                  minWidth: "auto",
                  padding: "8px 12px",
                  "&:hover": {
                    backgroundColor: "transparent",
                    color: "var(--color-brand-primary)",
                  },
                  transition: "color 0.2s",
                }}
              >
                Анализ
              </Button>
              <Button
                component={Link}
                href="/upgrade"
                sx={{
                  color: "white",
                  textTransform: "none",
                  fontSize: "16px",
                  fontWeight: 400,
                  minWidth: "auto",
                  padding: "8px 12px",
                  "&:hover": {
                    backgroundColor: "transparent",
                    color: "var(--color-brand-primary)",
                  },
                  transition: "color 0.2s",
                }}
              >
                Цены
              </Button>
            </Stack>

            {/* Десктопные кнопки */}
            <Stack
              direction="row"
              spacing={2}
              sx={{ display: { xs: "none", lg: "flex" }, alignItems: "center" }}
            >
              <Button
                onClick={handleLoginOrDashboard}
                sx={{
                  color: "white",
                  textTransform: "none",
                  fontSize: "16px",
                  fontWeight: 600,
                  minWidth: "auto",
                  padding: "8px 16px",
                  "&:hover": {
                    backgroundColor: "transparent",
                    color: "var(--color-brand-primary)",
                  },
                  transition: "color 0.2s",
                }}
              >
                Войти
              </Button>
              <Button
                component={Link}
                href="/register"
                onClick={handleRegisterClick}
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  backgroundColor: "var(--color-brand-primary)",
                  color: "white",
                  padding: "10px 24px",
                  borderRadius: "12px",
                  fontWeight: 600,
                  textTransform: "none",
                  "&:hover": {
                    backgroundColor: "rgba(250, 54, 0, 0.9)",
                    transform: "translateY(-2px)",
                  },
                  transition: "all 0.16s ease",
                }}
              >
                Начать
                <svg
                  width="16"
                  height="16"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                  />
                </svg>
              </Button>
            </Stack>

            {/* Мобильная кнопка бургер */}
            <IconButton
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              sx={{
                display: { xs: "flex", lg: "none" },
                color: "white",
                "&:hover": {
                  backgroundColor: "transparent",
                  color: "var(--color-brand-primary)",
                },
                transition: "color 0.2s",
              }}
              aria-label="Toggle menu"
            >
              <svg
                width="24"
                height="24"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                {mobileMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </IconButton>
          </Stack>
        </Box>
      </Box>

      {/* Мобильный Drawer */}
      <Drawer
        anchor="right"
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        sx={{
          display: { xs: "block", lg: "none" },
          "& .MuiDrawer-paper": {
            width: "280px",
            backgroundColor: "var(--color-brand-card)",
            borderLeft: "1px solid rgba(255, 255, 255, 0.08)",
          },
        }}
      >
        {/* Drawer Header */}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{
            p: 3,
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <Image
            src="/images/ai-interview-copilot-logo.svg"
            alt="AI Interview Copilot"
            width={160}
            height={28}
            style={{ height: "28px", width: "auto" }}
          />
          <IconButton
            onClick={() => setMobileMenuOpen(false)}
            sx={{
              color: "white",
              "&:hover": {
                backgroundColor: "transparent",
                color: "var(--color-brand-primary)",
              },
              transition: "color 0.2s",
            }}
          >
            <svg
              width="20"
              height="20"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </IconButton>
        </Stack>

        {/* Drawer Navigation */}
        <Stack component="nav" spacing={2} sx={{ p: 3 }}>
          <Button
            onClick={() => handleNavClick("hero")}
            sx={{
              justifyContent: "flex-start",
              color: "white",
              textTransform: "none",
              fontSize: "18px",
              padding: "8px 0",
              "&:hover": {
                backgroundColor: "transparent",
                color: "var(--color-brand-primary)",
              },
              transition: "color 0.2s",
            }}
          >
            Live-помощник
          </Button>
          <Button
            onClick={() => handleNavClick("preparation")}
            sx={{
              justifyContent: "flex-start",
              color: "white",
              textTransform: "none",
              fontSize: "18px",
              padding: "8px 0",
              "&:hover": {
                backgroundColor: "transparent",
                color: "var(--color-brand-primary)",
              },
              transition: "color 0.2s",
            }}
          >
            Подготовка
          </Button>
          <Button
            onClick={() => handleNavClick("analysis")}
            sx={{
              justifyContent: "flex-start",
              color: "white",
              textTransform: "none",
              fontSize: "18px",
              padding: "8px 0",
              "&:hover": {
                backgroundColor: "transparent",
                color: "var(--color-brand-primary)",
              },
              transition: "color 0.2s",
            }}
          >
            Анализ
          </Button>
          <Button
            component={Link}
            href="/upgrade"
            sx={{
              justifyContent: "flex-start",
              color: "white",
              textTransform: "none",
              fontSize: "18px",
              padding: "8px 0",
              "&:hover": {
                backgroundColor: "transparent",
                color: "var(--color-brand-primary)",
              },
              transition: "color 0.2s",
            }}
          >
            Цены
          </Button>
        </Stack>

        {/* Drawer CTA Buttons */}
        <Stack
          spacing={1.5}
          sx={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            p: 3,
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <Button
            onClick={handleLoginOrDashboard}
            fullWidth
            sx={{
              color: "white",
              textTransform: "none",
              fontSize: "16px",
              fontWeight: 600,
              padding: "12px",
              "&:hover": {
                backgroundColor: "transparent",
                color: "var(--color-brand-primary)",
              },
              transition: "color 0.2s",
            }}
          >
            Войти
          </Button>
          <Button
            component={Link}
            href="/register"
            onClick={() => {
              handleRegisterClick();
              setMobileMenuOpen(false);
            }}
            fullWidth
            sx={{
              backgroundColor: "var(--color-brand-primary)",
              color: "white",
              padding: "12px 24px",
              borderRadius: "12px",
              fontWeight: 600,
              textTransform: "none",
              "&:hover": {
                backgroundColor: "rgba(250, 54, 0, 0.9)",
              },
              transition: "all 0.2s",
            }}
          >
            Начать
          </Button>
        </Stack>
      </Drawer>
    </>
  );
}
