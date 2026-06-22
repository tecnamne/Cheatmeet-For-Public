"use client";

import { useMemo, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Tabs,
  Tab,
} from "@mui/material";
import {
  ArrowForward,
  AutoAwesome,
  PaletteOutlined,
  RocketLaunch,
  Balance,
  ToggleOn,
  Forum,
  GTranslate,
  MenuBook,
} from "@mui/icons-material";

type LiveTabId = "mui" | "themes" | "speed" | "scale";

function a11yProps(id: LiveTabId) {
  return {
    id: `live-tab-${id}`,
    "aria-controls": `live-tabpanel-${id}`,
  };
}

function TabPanel({
  active,
  id,
  children,
}: {
  active: LiveTabId;
  id: LiveTabId;
  children: React.ReactNode;
}) {
  return (
    <Box
      role="tabpanel"
      id={`live-tabpanel-${id}`}
      aria-labelledby={`live-tab-${id}`}
      hidden={active !== id}
      sx={{ pt: 1.5 }}
    >
      {active === id ? children : null}
    </Box>
  );
}

export default function LiveAssistantMUI() {
  const [activeTab, setActiveTab] = useState<LiveTabId>("mui");

  const tabs = useMemo(
    () =>
      [
        {
          id: "mui" as const,
          label: "Режимы подсказок",
          icon: <AutoAwesome sx={{ fontSize: 16 }} />,
          heading: "Два режима",
          description: "Выбирай формат подсказок: для чтения с экрана или для формирования своего ответа",
        },
        {
          id: "themes" as const,
          label: "В контексте",
          icon: <PaletteOutlined sx={{ fontSize: 16 }} />,
          heading: "Всегда в контексте",
          description:
            "Модель знает, что происходило в диалоге минуту или десять назад, поэтому ответ всегда учитывает контекст.",
        },
        {
          id: "speed" as const,
          label: "Языки",
          icon: <RocketLaunch sx={{ fontSize: 16 }} />,
          heading: "На двух языках",
          description:
            "Выбирай язык собеседования и язык подсказок. Даже если интервью на английском, можешь получать подсказки на русском.",
        },
        {
          id: "scale" as const,
          label: "Памятки",
          icon: <Balance sx={{ fontSize: 16 }} />,
          heading: "Возьми с собой",
          description: "Возьми с собой памятки по самым важным темам — они всегда под рукой.",
        },
      ],
    [],
  );

  return (
    <Box
      component="section"
      id="live"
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
            "radial-gradient(circle at 20% 20%, var(--color-primary-05) 0%, transparent 52%), radial-gradient(circle at 80% 65%, var(--color-glow-light) 0%, transparent 58%)",
          opacity: 1,
        }}
      />
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          opacity: 0.45,
          backgroundImage:
            "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
          backgroundSize: { xs: "52px 52px", md: "62px 62px" },
          maskImage:
            "radial-gradient(circle at 50% 0%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0) 78%)",
        }}
      />
      <Box sx={{ maxWidth: "1152px", mx: "auto" }}>
        <Box sx={{ maxWidth: "980px", mx: "auto" }}>
          <Box sx={{ textAlign: "center", mb: { xs: 4, md: 6 } }}>
            <Typography
              variant="h2"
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
              Да, здесь можно{" "}
              <Box component="span" sx={{ color: "var(--color-brand-primary)" }}>
                читерить
              </Box>
            </Typography>

            <Typography
              sx={{
                color: "var(--color-text-muted)",
                fontSize: { xs: "1rem", md: "1.1rem" },
                lineHeight: 1.6,
                maxWidth: "760px",
                mx: "auto",
              }}
            >
            Наша цель — помочь тебе пройти собеседование и получить максимальный оффер. Как именно это сделать — выбор за тобой            </Typography>
          </Box>

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: { xs: 2.5, md: 3 },
            }}
          >
            <Tabs
              value={activeTab}
              onChange={(_event, next) => setActiveTab(next)}
              variant="scrollable"
              allowScrollButtonsMobile
              sx={{
                mx: "auto",
                borderRadius: 999,
                backgroundColor: "var(--color-brand-card)",
                px: 1,
                py: 0.5,
                minHeight: 0,
                "& .MuiTabs-indicator": { display: "none" },
                "& .MuiTabs-scroller": {
                  display: "flex",
                  justifyContent: "center",
                },
                "& .MuiTabs-scrollButtons": {
                  color: "var(--color-text-muted)",
                },
                "& .MuiTabs-flexContainer": {
                  gap: 0.5,
                  justifyContent: "center",
                },
              }}
            >
              {tabs.map((tab) => (
                <Tab
                  key={tab.id}
                  value={tab.id}
                  icon={
                    <Box
                      aria-hidden
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: 999,
                        display: "grid",
                        placeItems: "center",
                        backgroundColor: "var(--color-brand-input)",
                      }}
                    >
                      {tab.icon}
                    </Box>
                  }
                  iconPosition="start"
                  label={tab.label}
                  {...a11yProps(tab.id)}
                  sx={{
                    minHeight: 0,
                    py: 1.1,
                    px: 2,
                    borderRadius: 999,
                    textTransform: "none",
                    fontWeight: 800,
                    color: "var(--color-text-muted)",
                    "&.Mui-selected": {
                      color: "var(--color-brand-secondary)",
                      backgroundColor: "var(--color-surface-glass)",
                    },
                    "&:hover": {
                      backgroundColor: "var(--color-surface-glass)",
                      color: "var(--color-brand-secondary)",
                    },
                  }}
                />
              ))}
            </Tabs>

            {tabs.map((tab) => (
              <TabPanel key={tab.id} id={tab.id} active={activeTab}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "5fr 7fr" },
                    gap: 2,
                    alignItems: "stretch",
                  }}
                >
                  <Box
                    sx={{
                      borderRadius: "28px",
                      backgroundColor: "var(--color-brand-card)",
                      overflow: "hidden",
                      p: 1.25,
                      display: "flex",
                    }}
                  >
                    <Box sx={{ flex: 1 }}>
                      {tab.id === "mui" ? (
                        <Box
                          sx={{
                            position: "relative",
                            width: "100%",
                            aspectRatio: "16 / 9",
                            borderRadius: "20px",
                            overflow: "hidden",
                            border: "1px solid var(--color-border-muted)",
                            backgroundColor: "var(--color-brand-input)",
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          <ToggleOn
                            sx={{
                              fontSize: { xs: 80, md: 120 },
                              color: "var(--color-brand-primary)",
                            }}
                          />
                        </Box>
                      ) : tab.id === "themes" ? (
                        <Box
                          sx={{
                            position: "relative",
                            width: "100%",
                            aspectRatio: "16 / 9",
                            borderRadius: "20px",
                            overflow: "hidden",
                            border: "1px solid var(--color-border-muted)",
                            backgroundColor: "var(--color-brand-input)",
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          <Forum
                            sx={{
                              fontSize: { xs: 70, md: 105 },
                              color: "var(--color-brand-primary)",
                            }}
                          />
                        </Box>
                      ) : tab.id === "speed" ? (
                        <Box
                          sx={{
                            position: "relative",
                            width: "100%",
                            aspectRatio: "16 / 9",
                            borderRadius: "20px",
                            overflow: "hidden",
                            border: "1px solid var(--color-border-muted)",
                            backgroundColor: "var(--color-brand-input)",
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          <GTranslate
                            sx={{
                              fontSize: { xs: 80, md: 120 },
                              color: "var(--color-brand-primary)",
                            }}
                          />
                        </Box>
                      ) : tab.id === "scale" ? (
                        <Box
                          sx={{
                            position: "relative",
                            width: "100%",
                            aspectRatio: "16 / 9",
                            borderRadius: "20px",
                            overflow: "hidden",
                            border: "1px solid var(--color-border-muted)",
                            backgroundColor: "var(--color-brand-input)",
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          <MenuBook
                            sx={{
                              fontSize: { xs: 80, md: 120 },
                              color: "var(--color-brand-primary)",
                            }}
                            titleAccess="Скрин: памятки"
                          />
                        </Box>
                      ) : null}
                    </Box>
                  </Box>

                  <Box
                    sx={{
                      borderRadius: "28px",
                      backgroundColor: "var(--color-brand-card)",
                      p: { xs: 2.5, md: 3.5 },
                      display: "flex",
                      flexDirection: "column",
                      gap: 2.25,
                    }}
                  >
                    <Box>
                      <Typography
                        variant="h4"
                        sx={{
                          color: "var(--color-brand-secondary)",
                          fontWeight: 900,
                          letterSpacing: "-0.02em",
                          fontSize: { xs: "1.15rem", md: "1.25rem" },
                          mb: 0.75,
                        }}
                      >
                        {tab.heading}
                      </Typography>
                      <Typography sx={{ color: "var(--color-text-muted)", lineHeight: 1.6 }}>
                        {tab.description}
                      </Typography>
                    </Box>

                    <Button
                      href="/register"
                      component="a"
                      startIcon={<ArrowForward />}
                      sx={{
                        mt: "auto",
                        alignSelf: "flex-start",
                        borderRadius: "14px",
                        textTransform: "none",
                        fontWeight: 900,
                        px: 2.25,
                        py: 1.1,
                        backgroundColor: "var(--color-brand-primary)",
                        color: "var(--color-brand-secondary)",
                        "&:hover": {
                          backgroundColor: "var(--color-primary-90)",
                        },
                      }}
                    >
                      Начать бесплатно
                    </Button>
                  </Box>
                </Box>
              </TabPanel>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
