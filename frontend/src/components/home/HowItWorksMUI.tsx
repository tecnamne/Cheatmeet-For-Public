"use client";

import { Box, Stack, Typography } from "@mui/material";
import {
  Hearing,
  Visibility,
  TouchApp,
  Chat,
} from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";

export default function HowItWorksMUI() {
  const theme = useTheme();
  const downSm = useMediaQuery(theme.breakpoints.down("sm"));
  const downMd = useMediaQuery(theme.breakpoints.down("md"));

  const steps = [
    {
      icon: <Hearing sx={{ fontSize: 22 }} />,
      title: "Слушает",
      description: "Даёшь доступ ко вкладке браузера, где идёт интервью",
    },
    {
      icon: <Visibility sx={{ fontSize: 22 }} />,
      title: "Показывает",
      description: "Видео и текст выводятся внутри AI Interview Copilot",
    },
    {
      icon: <TouchApp sx={{ fontSize: 22 }} />,
      title: "Выбираешь",
      description: "Кликаешь на момент, где тебе нужна помощь",
    },
    {
      icon: <Chat sx={{ fontSize: 22 }} />,
      title: "Отвечаешь",
      description: "Получаешь ответ",
    },
  ];

  const columns = downSm ? 1 : downMd ? 2 : 3;
  const elementsInLastRow = steps.length % columns || columns;
  const indexOfFirstElementInLastRow = steps.length - elementsInLastRow;

  const indicesOfLastElements = (() => {
    const indices: number[] = [];
    const rows = Math.ceil(steps.length / columns);

    for (let rowIndex = 1; rowIndex <= rows; rowIndex += 1) {
      const lastIndexInRow = rowIndex * columns - 1;
      indices.push(lastIndexInRow < steps.length ? lastIndexInRow : steps.length - 1);
    }

    return indices;
  })();

  return (
    <Box
      component="section"
      id="how"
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
          opacity: 0.55,
          backgroundImage:
            "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
          backgroundSize: { xs: "44px 44px", md: "52px 52px" },
          maskImage:
            "radial-gradient(circle at 50% 10%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.9) 35%, rgba(0,0,0,0) 75%)",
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
              fontSize: { xs: "1.75rem", md: "2.25rem" },
              lineHeight: 1.15,
              mb: 1.5,
            }}
          >
            Интервью идёт. Помощь рядом
          </Typography>

          <Typography
            sx={{
              color: "var(--color-text-muted)",
              fontSize: { xs: "1rem", md: "1.1rem" },
              maxWidth: "780px",
              mx: "auto",
              lineHeight: 1.6,
            }}
          >
            В то время как другие AI помощники дают ответы автоматически и заваливают тебя визуальным
            спамом, то здесь ты выбираешь когда тебе нужна помощь
          </Typography>
        </Box>

        <Box
          sx={{
            border: "1px solid var(--color-border-muted)",
            borderRadius: 3,
            backgroundColor: "var(--color-surface-glass)",
            overflow: "hidden",
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                md: "repeat(3, 1fr)",
              },
            }}
          >
            {steps.map((step, index) => {
              const hasBottomBorder = index < indexOfFirstElementInLastRow;
              const hasRightBorder = !indicesOfLastElements.includes(index);
              const hasIntersectionDivider = hasBottomBorder && hasRightBorder;

              return (
                <Box
                  key={step.title}
                  sx={{
                    position: "relative",
                    ...(hasBottomBorder && {
                      borderBottom: "1px solid var(--color-border-muted)",
                    }),
                    ...(hasRightBorder && {
                      borderRight: "1px solid var(--color-border-muted)",
                    }),
                    zIndex: hasIntersectionDivider ? 2 : 1,
                  }}
                >
                  <Stack
                    sx={{
                      height: 1,
                      gap: 2,
                      py: { xs: 2.5, sm: 3 },
                      px: { xs: 2.5, sm: 3 },
                    }}
                  >
                    <Box
                      sx={{
                        width: 52,
                        height: 52,
                        borderRadius: 999,
                        display: "grid",
                        placeItems: "center",
                        backgroundColor: "var(--color-brand-input)",
                        border: "1px solid var(--color-border-muted)",
                        color: "var(--color-brand-secondary)",
                      }}
                      aria-hidden
                    >
                      {step.icon}
                    </Box>

                    <Stack sx={{ gap: 0.75 }}>
                      <Typography
                        variant="h6"
                        sx={{
                          color: "var(--color-brand-secondary)",
                          fontWeight: 800,
                          letterSpacing: "-0.01em",
                        }}
                      >
                        {step.title}
                      </Typography>
                      <Typography
                        sx={{
                          color: "var(--color-text-muted)",
                          lineHeight: 1.6,
                          maxWidth: 420,
                        }}
                      >
                        {step.description}
                      </Typography>
                    </Stack>
                  </Stack>

                  {hasIntersectionDivider && (
                    <Box
                      aria-hidden
                      sx={{
                        position: "absolute",
                        right: -10,
                        bottom: -10,
                        zIndex: 10,
                        pointerEvents: "none",
                        width: 20,
                        height: 20,
                        borderRadius: 1,
                        transform: "rotate(45deg)",
                        backgroundColor: "rgba(var(--color-brand-card-rgb), 0.78)",
                        border: "1px solid var(--color-border-muted)",
                        boxShadow:
                          "0 0 0 1px rgba(var(--color-brand-card-rgb), 0.35), 0 0 18px var(--color-primary-08)",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      <Box
                        sx={{
                          width: 6,
                          height: 6,
                          borderRadius: 999,
                          backgroundColor: "var(--color-glow-light)",
                          boxShadow: "0 0 10px var(--color-glow-light)",
                          transform: "rotate(-45deg)",
                        }}
                      />
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
