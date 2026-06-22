"use client";

import { Box, Button, Stack, Typography } from "@mui/material";
import { ArrowForward, Description, TipsAndUpdates } from "@mui/icons-material";

export default function AnalysisMUI() {
  return (
    <Box
      component="section"
      id="analysis"
      sx={{
        position: "relative",
        py: { xs: 7, md: 10 },
        px: { xs: 3, lg: 4 },
        backgroundColor: "var(--color-brand-bg)",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at 18% 28%, var(--color-primary-08) 0%, transparent 55%), radial-gradient(circle at 78% 62%, var(--color-glow-light) 0%, transparent 60%)",
          opacity: 1,
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)",
        }}
      />
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          opacity: 0.35,
          backgroundImage:
            "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
          backgroundSize: { xs: "48px 48px", md: "58px 58px" },
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)",
        }}
      />
      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: { xs: 140, md: 200 },
          pointerEvents: "none",
          background:
            "linear-gradient(to bottom, rgba(var(--color-brand-bg-rgb), 0) 0%, var(--color-brand-bg) 70%, var(--color-brand-bg) 100%)",
        }}
      />
      <Box sx={{ maxWidth: "1152px", mx: "auto" }}>
        {/* Заголовок секции */}
        <Box sx={{ textAlign: "center", mb: { xs: 4, md: 6 } }}>
          <Typography
            variant="h3"
            component="h2"
            sx={{
              fontSize: { xs: "1.9rem", md: "2.5rem" },
              fontWeight: 900,
              color: "var(--color-brand-secondary)",
              mb: 1.5,
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
            }}
          >
            Полный разбор каждого интервью
          </Typography>

          <Typography
            sx={{
              fontSize: { xs: "1rem", md: "1.1rem" },
              color: "var(--color-text-muted)",
              maxWidth: "880px",
              mx: "auto",
              lineHeight: 1.6,
            }}
          >
            Каждое слово сохранено. Легко понять где ты ответил хорошо, а где можно было лучше.
          </Typography>
        </Box>

        <Box
          sx={{
            maxWidth: "1080px",
            mx: "auto",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: { xs: 2.5, md: 3 },
            alignItems: "stretch",
          }}
        >
          {/* Транскрипция */}
          <Box
            sx={{
              borderRadius: "24px",
              backgroundColor: "var(--color-brand-card)",
              p: { xs: 3.5, md: 4.5 },
              display: "flex",
              flexDirection: "column",
              gap: 2.5,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                position: "absolute",
                top: 0,
                right: 0,
                width: "180px",
                height: "180px",
                borderRadius: "50%",
                background: "var(--color-primary-05)",
                filter: "blur(60px)",
                opacity: 0.6,
                pointerEvents: "none",
              }}
            />

            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: "16px",
                  backgroundColor: "var(--color-brand-input)",
                  display: "grid",
                  placeItems: "center",
                  color: "var(--color-brand-primary)",
                }}
              >
                <Description sx={{ fontSize: 26 }} />
              </Box>
              <Typography
                sx={{
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: { xs: "1.3rem", md: "1.5rem" },
                  letterSpacing: "-0.01em",
                }}
              >
                Транскрипция
              </Typography>
            </Stack>

            <Box
              sx={{
                width: "100%",
                aspectRatio: "16 / 10",
                borderRadius: "16px",
                backgroundColor: "var(--color-brand-input)",
                border: "1px solid var(--color-border-muted)",
                p: { xs: 2, md: 2.5 },
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                overflow: "hidden",
              }}
            >
              {/* Вопрос интервьюера */}
              <Box sx={{ display: "flex", justifyContent: "flex-start" }}>
                <Box
                  sx={{
                    maxWidth: "80%",
                    backgroundColor: "var(--color-surface-glass)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "16px 16px 16px 4px",
                    px: 1.5,
                    py: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: { xs: "0.75rem", md: "0.8rem" },
                      color: "var(--color-text-muted)",
                      lineHeight: 1.5,
                    }}  
                  >
                    Мы хотим пригласить вас на следующий этап
                  </Typography>
                </Box>
              </Box>

              {/* Ответ кандидата */}
              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Box
                  sx={{
                    maxWidth: "80%",
                    backgroundColor: "var(--color-brand-primary)",
                    borderRadius: "16px 16px 4px 16px",
                    px: 1.5,
                    py: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: { xs: "0.75rem", md: "0.8rem" },
                      color: "var(--color-brand-secondary)",
                      lineHeight: 1.5,
                    }}
                  >
                    Здорово, спасибо! Когда он будет?
                  </Typography>
                </Box>
              </Box>

              {/* Вопрос */}
              <Box sx={{ display: "flex", justifyContent: "flex-start" }}>
                <Box
                  sx={{
                    maxWidth: "80%",
                    backgroundColor: "var(--color-surface-glass)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "16px 16px 16px 4px",
                    px: 1.5,
                    py: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: { xs: "0.75rem", md: "0.8rem" },
                      color: "var(--color-text-muted)",
                      lineHeight: 1.5,
                    }}
                  >
                    В среду вам подойдет?
                  </Typography>
                </Box>
              </Box>

              {/* Ответ */}
              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Box
                  sx={{
                    maxWidth: "80%",
                    backgroundColor: "var(--color-brand-primary)",
                    borderRadius: "16px 16px 4px 16px",
                    px: 1.5,
                    py: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: { xs: "0.75rem", md: "0.8rem" },
                      color: "var(--color-brand-secondary)",
                      lineHeight: 1.5,
                    }}
                  >
                    Да, конечно, в любое время
                  </Typography>
                </Box>
              </Box>

              {/* Вопрос */}
              <Box sx={{ display: "flex", justifyContent: "flex-start" }}>
                <Box
                  sx={{
                    maxWidth: "80%",
                    backgroundColor: "var(--color-surface-glass)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "16px 16px 16px 4px",
                    px: 1.5,
                    py: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: { xs: "0.75rem", md: "0.8rem" },
                      color: "var(--color-text-muted)",
                      lineHeight: 1.5,
                    }}
                  >
                    Тогда до связи!
                  </Typography>
                </Box>
              </Box>
            </Box>

            <Box
              sx={{
                borderRadius: "16px",
                backgroundColor: "var(--color-surface-glass)",
                border: "1px solid var(--color-border-muted)",
                p: 2,
              }}
            >
              <Typography
                sx={{
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: "0.95rem",
                  mb: 0.75,
                }}
              >
                Что остаётся после звонка
              </Typography>
              <Typography
                sx={{
                  color: "var(--color-text-muted)",
                  fontSize: { xs: "0.95rem", md: "1rem" },
                  lineHeight: 1.65,
                }}
              >
                Полная транскрипция всего собеседования. Её удобно пересмотреть самостоятельно или
                вместе с ментором — чтобы быстро вспомнить, что происходило на встрече.
              </Typography>
            </Box>
          </Box>

          {/* Рекомендации */}
          <Box
            sx={{
              borderRadius: "24px",
              backgroundColor: "var(--color-brand-card)",
              p: { xs: 3.5, md: 4.5 },
              display: "flex",
              flexDirection: "column",
              gap: 2.5,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                position: "absolute",
                bottom: 0,
                left: 0,
                width: "160px",
                height: "160px",
                borderRadius: "50%",
                background: "var(--color-success-green)",
                filter: "blur(70px)",
                opacity: 0.15,
                pointerEvents: "none",
              }}
            />

            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: "16px",
                  backgroundColor: "var(--color-brand-input)",
                  display: "grid",
                  placeItems: "center",
                  color: "var(--color-success-green)",
                }}
              >
                <TipsAndUpdates sx={{ fontSize: 26 }} />
              </Box>
              <Typography
                sx={{
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: { xs: "1.3rem", md: "1.5rem" },
                  letterSpacing: "-0.01em",
                }}
              >
                Рекомендации
              </Typography>
            </Stack>

            <Box
              sx={{
                width: "100%",
                aspectRatio: "16 / 10",
                borderRadius: "16px",
                backgroundColor: "var(--color-brand-input)",
                border: "1px solid var(--color-border-muted)",
                p: { xs: 2.5, md: 3 },
                display: "flex",
                flexDirection: "column",
                gap: 3,
                justifyContent: "space-between",
              }}
            >
              {/* Линейный график */}
              <Box sx={{ position: "relative", height: "40%", display: "flex", alignItems: "flex-end" }}>
                <svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ position: "absolute", top: 0, left: 0 }}
                >
                  {/* Сегменты линии между точками */}
                  <line x1="0" y1="25" x2="17" y2="10" stroke="#4ADE80" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <line x1="17" y1="10" x2="33" y2="15" stroke="#4ADE80" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <line x1="33" y1="15" x2="50" y2="60" stroke="#FB923C" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <line x1="50" y1="60" x2="67" y2="55" stroke="#FB923C" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <line x1="67" y1="55" x2="83" y2="20" stroke="#4ADE80" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <line x1="83" y1="20" x2="100" y2="40" stroke="#4ADE80" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                </svg>
                
                {/* Точки на графике */}
                <Box sx={{ display: "flex", justifyContent: "space-between", width: "100%", position: "relative", height: "100%" }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-success)", position: "absolute", top: "25%", left: "0%", transform: "translate(-50%, -50%)" }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-success)", position: "absolute", top: "10%", left: "17%", transform: "translate(-50%, -50%)" }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-success)", position: "absolute", top: "15%", left: "33%", transform: "translate(-50%, -50%)" }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-warning)", position: "absolute", top: "60%", left: "50%", transform: "translate(-50%, -50%)" }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-warning)", position: "absolute", top: "55%", left: "67%", transform: "translate(-50%, -50%)" }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-success)", position: "absolute", top: "20%", left: "83%", transform: "translate(-50%, -50%)" }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "var(--color-signal-success)", position: "absolute", top: "40%", left: "100%", transform: "translate(-50%, -50%)" }} />
                </Box>
              </Box>

              {/* Bar chart */}
              <Box sx={{ display: "flex", gap: { xs: 1, md: 1.5 }, alignItems: "flex-end", height: "45%" }}>
                <Box
                  sx={{
                    flex: 1,
                    height: "85%",
                    backgroundColor: "var(--color-signal-success)",
                    borderRadius: "6px 6px 0 0",
                    opacity: 0.9,
                  }}
                />
                <Box
                  sx={{
                    flex: 1,
                    height: "92%",
                    backgroundColor: "var(--color-signal-success)",
                    borderRadius: "6px 6px 0 0",
                    opacity: 0.9,
                  }}
                />
                <Box
                  sx={{
                    flex: 1,
                    height: "60%",
                    backgroundColor: "var(--color-signal-warning)",
                    borderRadius: "6px 6px 0 0",
                    opacity: 0.9,
                  }}
                />
                <Box
                  sx={{
                    flex: 1,
                    height: "38%",
                    backgroundColor: "var(--color-signal-error)",
                    borderRadius: "6px 6px 0 0",
                    opacity: 0.9,
                  }}
                />
                <Box
                  sx={{
                    flex: 1,
                    height: "75%",
                    backgroundColor: "var(--color-signal-success)",
                    borderRadius: "6px 6px 0 0",
                    opacity: 0.9,
                  }}
                />
                <Box
                  sx={{
                    flex: 1,
                    height: "88%",
                    backgroundColor: "var(--color-signal-success)",
                    borderRadius: "6px 6px 0 0",
                    opacity: 0.9,
                  }}
                />
              </Box>
            </Box>

            <Box
              sx={{
                borderRadius: "16px",
                backgroundColor: "var(--color-surface-glass)",
                border: "1px solid var(--color-border-muted)",
                p: 2,
              }}
            >
              <Typography
                sx={{
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: "0.95rem",
                  mb: 0.75,
                }}
              >
                Что мы разбираем
              </Typography>

              <Typography
                sx={{
                  color: "var(--color-text-muted)",
                  fontSize: { xs: "0.95rem", md: "1rem" },
                  lineHeight: 1.65,
                  mb: 1.25,
                }}
              >
                Мы анализируем диалог на:
              </Typography>

              <Box
                component="ul"
                sx={{
                  m: 0,
                  pl: 2.25,
                  display: "grid",
                  gap: 0.75,
                  color: "var(--color-text-muted)",
                }}
              >
                <Typography component="li" sx={{ color: "var(--color-text-muted)", lineHeight: 1.6 }}>
                  Общие показатели (пруфрид, харды и софты)
                </Typography>
                <Typography component="li" sx={{ color: "var(--color-text-muted)", lineHeight: 1.6 }}>
                  Качество ответов (конкретность, полнота, релевантность вопросу)
                </Typography>
                <Typography component="li" sx={{ color: "var(--color-text-muted)", lineHeight: 1.6 }}>
                  Пишем рекомендации по улучшению, ред флаги, сильные стороны
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>

        <Box sx={{ textAlign: "center", mt: { xs: 4, md: 5 } }}>
          <Button
            href="/register"
            component="a"
            endIcon={<ArrowForward />}
            sx={{
              backgroundColor: "var(--color-brand-primary)",
              color: "var(--color-brand-secondary)",
              fontWeight: 900,
              fontSize: { xs: "16px", md: "17px" },
              px: { xs: 3.25, md: 3.75 },
              py: { xs: 1.3, md: 1.5 },
              borderRadius: "14px",
              textTransform: "none",
              transition: "all 0.16s ease",
              "&:hover": {
                backgroundColor: "var(--color-primary-90)",
                transform: "translateY(-2px)",
              },
            }}
          >
            Начать бесплатно
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
