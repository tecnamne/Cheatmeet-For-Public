"use client";

import { Box, Typography, Stack } from "@mui/material";
import Link from "next/link";
import Image from "next/image";

export default function FooterMUI() {
  const handleSmoothScroll = (elementId: string) => {
    const element = document.getElementById(elementId);
    if (element) {
      const headerOffset = 80;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition =
        elementPosition + window.pageYOffset - headerOffset;
      window.scrollTo({ top: offsetPosition, behavior: "smooth" });
    }
  };

  return (
    <Box
      component="footer"
      sx={{
        position: "relative",
        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        backgroundColor: "rgba(14, 14, 17, 0.8)",
        backdropFilter: "blur(12px)",
      }}
    >
      <Box
        sx={{
          maxWidth: "1280px",
          mx: "auto",
          px: { xs: 3, lg: 4 },
          py: { xs: 6, md: 8 },
        }}
      >
        {/* Основной контент футера */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              lg: "repeat(4, 1fr)",
            },
            gap: { xs: 4, lg: 6 },
          }}
        >
          {/* Колонка 1: Логотип и слоган */}
          <Box>
            <Link
              href="/"
              style={{ display: "inline-block", marginBottom: "16px" }}
            >
              <Box
                sx={{
                  transition: "opacity 0.16s ease",
                  "&:hover": { opacity: 0.8 },
                }}
              >
                <Image
                  src="/images/ai-interview-copilot-logo.svg"
                  alt="AI Interview Copilot"
                  width={160}
                  height={28}
                  style={{ height: "28px", width: "auto" }}
                />
              </Box>
            </Link>
            <Typography
              sx={{
                fontSize: "14px",
                color: "rgb(148, 163, 184)",
                lineHeight: 1.6,
                maxWidth: "300px",
              }}
            >
              Умный помощник для собеседований
            </Typography>
          </Box>

          {/* Колонка 2: Ресурсы */}
          <Box>
            <Typography
              sx={{
                color: "white",
                fontWeight: 600,
                fontSize: "14px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                mb: 2,
              }}
            >
              Ресурсы
            </Typography>
            <Stack spacing={1.5}>
              <Box
                component="button"
                onClick={() => handleSmoothScroll("pricing")}
                sx={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "color 0.16s ease",
                  "&:hover": { color: "white" },
                }}
              >
                Цены
              </Box>
              <Box
                component="button"
                onClick={() => handleSmoothScroll("hero")}
                sx={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "color 0.16s ease",
                  "&:hover": { color: "white" },
                }}
              >
                Как это работает
              </Box>
            </Stack>
          </Box>

          {/* Колонка 3: Аккаунт */}
          <Box>
            <Typography
              sx={{
                color: "white",
                fontWeight: 600,
                fontSize: "14px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                mb: 2,
              }}
            >
              Аккаунт
            </Typography>
            <Stack spacing={1.5}>
              <Link
                href="/login"
                style={{
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textDecoration: "none",
                  transition: "color 0.16s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "white")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgb(148, 163, 184)")
                }
              >
                Вход
              </Link>
              <Link
                href="/register"
                style={{
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textDecoration: "none",
                  transition: "color 0.16s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "white")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgb(148, 163, 184)")
                }
              >
                Регистрация
              </Link>
            </Stack>
          </Box>

          {/* Колонка 4: Документы */}
          <Box>
            <Typography
              sx={{
                color: "white",
                fontWeight: 600,
                fontSize: "14px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                mb: 2,
              }}
            >
              Документы
            </Typography>
            <Stack spacing={1.5}>
              <Link
                href="/terms"
                style={{
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textDecoration: "none",
                  transition: "color 0.16s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "white")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgb(148, 163, 184)")
                }
              >
                Пользовательское соглашение
              </Link>
              <Link
                href="/consent"
                style={{
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textDecoration: "none",
                  transition: "color 0.16s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "white")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgb(148, 163, 184)")
                }
              >
                Политика обработки персональных данных
              </Link>
              <Link
                href="/personal-data-consent"
                style={{
                  color: "rgb(148, 163, 184)",
                  fontSize: "14px",
                  textDecoration: "none",
                  transition: "color 0.16s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "white")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgb(148, 163, 184)")
                }
              >
                Согласие на обработку персональных данных
              </Link>
            </Stack>
          </Box>
        </Box>

        {/* Разделитель */}
        <Box
          sx={{
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            mt: { xs: 6, md: 8 },
            pt: 4,
          }}
        >
          <Typography
            sx={{
              textAlign: "center",
              fontSize: "12px",
              color: "rgba(148, 163, 184, 0.5)",
            }}
          >
            © 2026 AI Interview Copilot. Все права защищены.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
