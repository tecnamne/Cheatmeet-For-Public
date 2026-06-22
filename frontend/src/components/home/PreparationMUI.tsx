"use client";

import { Box, Button, Stack, Typography } from "@mui/material";
import { ArrowForward } from "@mui/icons-material";

export default function PreparationMUI() {
  return (
    <Box
      component="section"
      id="preparation"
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
            "radial-gradient(circle at 78% 28%, var(--color-purple-surface-10) 0%, transparent 55%), radial-gradient(circle at 22% 82%, var(--color-glow-light) 0%, transparent 60%)",
          opacity: 1,
        }}
      />
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          opacity: 0.4,
          backgroundImage:
            "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
          backgroundSize: { xs: "56px 56px", md: "66px 66px" },
          maskImage:
            "radial-gradient(circle at 50% 10%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0) 76%)",
        }}
      />
      <Box sx={{ maxWidth: "1152px", mx: "auto" }}>
        <Box sx={{ textAlign: "center", mb: { xs: 4, md: 6 } }}>
          <Typography
            variant="h3"
            component="h2"
            sx={{
              color: "var(--color-brand-secondary)",
              fontWeight: 900,
              letterSpacing: "-0.02em",
              fontSize: { xs: "2.05rem", md: "3.25rem" },
              lineHeight: 1.15,
              mb: 1.5,
            }}
          >
            Подготовься к собеседованию
          </Typography>

          <Typography
            sx={{
              color: "var(--color-text-muted)",
              fontSize: { xs: "1rem", md: "1.1rem" },
              lineHeight: 1.6,
              maxWidth: "860px",
              mx: "auto",
            }}
          >
            Описания вакансии и твоего резюме достаточно, чтобы предугадывать вопросы.
          </Typography>
        </Box>

        <Box
          sx={{
            maxWidth: "980px",
            mx: "auto",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1.15fr 0.85fr" },
            gap: 2,
            alignItems: "stretch",
          }}
        >
          <Box
            data-testid="preparation-preview"
            sx={{
              borderRadius: "24px",
              border: "1px solid var(--color-border-muted)",
              background:
                "linear-gradient(180deg, rgba(var(--color-brand-card-rgb), 0.9) 0%, rgba(var(--color-brand-bg-rgb), 0.55) 100%)",
              overflow: "hidden",
              boxShadow:
                "0 0 0 1px var(--color-border-muted), 0 18px 48px var(--color-black-30)",
              display: "flex",
            }}
          >
            <Box
              sx={{
                position: "relative",
                width: "100%",
                aspectRatio: "16 / 9",
                background:
                  "radial-gradient(circle at 78% 18%, var(--color-primary-15) 0%, transparent 52%), radial-gradient(circle at 12% 85%, var(--color-glow-light) 0%, transparent 55%), linear-gradient(135deg, var(--color-surface-ghost) 0%, rgba(var(--color-brand-bg-rgb), 0.2) 100%)",
                p: { xs: 2.5, md: 3 },
                display: "grid",
                gap: { xs: 1.5, md: 2 },
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  px: 1.5,
                  py: 1,
                  borderRadius: "12px",
                  border: "1px solid var(--color-border-muted)",
                  backgroundColor: "rgba(var(--color-brand-bg-rgb), 0.35)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "999px",
                    backgroundColor: "var(--color-border-strong)",
                  }}
                />
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "999px",
                    backgroundColor: "var(--color-border-strong)",
                  }}
                />
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "999px",
                    backgroundColor: "var(--color-border-strong)",
                  }}
                />
                <Box
                  sx={{
                    marginLeft: "auto",
                    width: 64,
                    height: 10,
                    borderRadius: "999px",
                    backgroundColor: "var(--color-border-muted)",
                  }}
                />
              </Box>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "1.15fr 0.85fr",
                  gap: { xs: 1.5, md: 2 },
                  alignItems: "stretch",
                }}
              >
                <Box
                  sx={{
                    borderRadius: "16px",
                    border: "1px solid var(--color-border-muted)",
                    backgroundColor: "var(--color-brand-input)",
                    p: { xs: 2, md: 2.5 },
                    display: "grid",
                    gap: 1.5,
                  }}
                >
                  <Stack spacing={1}>
                    <Box
                      sx={{
                        height: 12,
                        borderRadius: "8px",
                        backgroundColor: "var(--color-border-muted)",
                        width: "70%",
                      }}
                    />
                    <Box
                      sx={{
                        height: 10,
                        borderRadius: "8px",
                        backgroundColor: "var(--color-border-muted)",
                        width: "55%",
                      }}
                    />
                  </Stack>
                  <Box
                    sx={{
                      borderRadius: "12px",
                      border: "1px solid var(--color-border-muted)",
                      backgroundColor: "var(--color-surface-glass)",
                      p: 1.5,
                      display: "grid",
                      gap: 0.9,
                    }}
                  >
                    <Box
                      sx={{
                        height: 10,
                        borderRadius: "8px",
                        backgroundColor: "var(--color-border-muted)",
                        width: "60%",
                      }}
                    />
                    <Box
                      sx={{
                        height: 8,
                        borderRadius: "8px",
                        backgroundColor: "var(--color-border-muted)",
                        width: "80%",
                      }}
                    />
                    <Box
                      sx={{
                        height: 8,
                        borderRadius: "8px",
                        backgroundColor: "var(--color-border-muted)",
                        width: "70%",
                      }}
                    />
                  </Box>
                  <Stack spacing={1}>
                    <Box
                      sx={{
                        height: 6,
                        borderRadius: "999px",
                        backgroundColor: "var(--color-brand-bg)",
                        overflow: "hidden",
                      }}
                    >
                      <Box
                        sx={{
                          width: "62%",
                          height: "100%",
                          backgroundColor: "var(--color-brand-primary)",
                        }}
                      />
                    </Box>
                    <Box
                      sx={{
                        height: 8,
                        borderRadius: "8px",
                        backgroundColor: "var(--color-border-muted)",
                        width: "72%",
                      }}
                    />
                  </Stack>
                </Box>

                <Box
                  sx={{
                    borderRadius: "16px",
                    border: "1px solid var(--color-border-muted)",
                    backgroundColor: "var(--color-brand-input)",
                    p: { xs: 2, md: 2.5 },
                    display: "grid",
                    gap: 1.25,
                  }}
                >
                  <Box
                    sx={{
                      height: 12,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "75%",
                    }}
                  />
                  <Box
                    sx={{
                      borderRadius: "12px",
                      border: "1px solid var(--color-border-muted)",
                      backgroundColor: "var(--color-surface-glass)",
                      p: 1.5,
                      display: "grid",
                      gap: 0.7,
                    }}
                  >
                  <Box
                    sx={{
                      height: 8,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "70%",
                    }}
                  />
                  <Box
                    sx={{
                      height: 8,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "90%",
                    }}
                  />
                  <Box
                    sx={{
                      height: 8,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "60%",
                    }}
                  />
                  </Box>
                  <Box
                    sx={{
                      borderRadius: "12px",
                      border: "1px solid var(--color-border-muted)",
                      backgroundColor: "var(--color-surface-glass)",
                      p: 1.5,
                      display: "grid",
                      gap: 0.7,
                    }}
                  >
                  <Box
                    sx={{
                      height: 8,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "65%",
                    }}
                  />
                  <Box
                    sx={{
                      height: 8,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "85%",
                    }}
                  />
                  <Box
                    sx={{
                      height: 8,
                      borderRadius: "8px",
                      backgroundColor: "var(--color-border-muted)",
                      width: "55%",
                    }}
                  />
                  </Box>
                </Box>
              </Box>
            </Box>
          </Box>

          <Box
            sx={{
              borderRadius: "24px",
              border: "1px solid var(--color-border-muted)",
              backgroundColor: "var(--color-surface-glass)",
              p: { xs: 3, md: 4 },
              display: "flex",
              flexDirection: "column",
              gap: 2,
              justifyContent: "space-between",
            }}
          >
            <Box>
              <Box sx={{ display: "grid", gap: 1.25 }}>
                <Box
                  sx={{
                    borderRadius: "16px",
                    border: "1px solid var(--color-border-muted)",
                    backgroundColor: "var(--color-brand-card)",
                    p: 2,
                  }}
                >
                  <Typography
                    sx={{
                      color: "var(--color-brand-secondary)",
                      fontWeight: 900,
                      mb: 0.5,
                    }}
                  >
                    Вопросы к тебе
                  </Typography>
                  <Typography
                    sx={{
                      color: "var(--color-text-muted)",
                      fontSize: "0.95rem",
                      lineHeight: 1.5,
                    }}
                  >
                    Скопируй описание вакансии и получи 10-15 наиболее вероятных вопросов.
                  </Typography>
                </Box>

                <Box
                  sx={{
                    borderRadius: "16px",
                    border: "1px solid var(--color-border-muted)",
                    backgroundColor: "var(--color-brand-card)",
                    p: 2,
                  }}
                >
                  <Typography
                    sx={{
                      color: "var(--color-brand-secondary)",
                      fontWeight: 900,
                      mb: 0.5,
                    }}
                  >
                    И от тебя
                  </Typography>
                  <Typography
                    sx={{
                      color: "var(--color-text-muted)",
                      fontSize: "0.95rem",
                      lineHeight: 1.5,
                    }}
                  >
                    Готовые вопросы, которые стоит задать интервьюеру.
                  </Typography>
                </Box>
              </Box>
            </Box>

            <Stack direction="row" justifyContent="flex-start">
              <Button
                href="/register"
                component="a"
                endIcon={<ArrowForward />}
                sx={{
                  backgroundColor: "var(--color-brand-primary)",
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: { xs: "16px", md: "17px" },
                  px: 3.5,
                  py: 1.4,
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
            </Stack>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
