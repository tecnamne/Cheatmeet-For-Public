/**
 * Боковая панель с табами (Статистика / Что улучшить)
 */

import React, { useState } from "react";
import { Box, Tabs, Tab } from "@mui/material";
import { AnalyticsTabContent } from "./AnalyticsTabContent";
import { ImprovementsTabContent } from "./ImprovementsTabContent";
import { type HistoryAnalysisResponse } from "../../types/profile";
import { trackEvent } from "@/lib/analytics";

interface InterviewSidebarProps {
  analysis: HistoryAnalysisResponse["analysis"] | null;
  sessionId: string;
  onScrollTracking: (section: "stats" | "improve") => void;
}

export function InterviewSidebar({
  analysis,
  sessionId,
  onScrollTracking,
}: InterviewSidebarProps) {
  const [activeTab, setActiveTab] = useState<"analytics" | "improvements">(
    "analytics",
  );

  const handleTabChange = (
    _event: React.SyntheticEvent,
    newValue: "analytics" | "improvements",
  ) => {
    if (newValue === "analytics") {
      trackEvent("dash_past_interview_stats_section_opened", {
        session_id: sessionId,
      });
    } else {
      trackEvent("dash_past_interview_improve_section_opened", {
        session_id: sessionId,
      });
    }
    setActiveTab(newValue);
  };

  return (
    <Box
      sx={{
        width: { xs: "100%", md: "33%" },
        borderRight: { xs: "none", md: "1px solid var(--color-border-muted)" },
        borderBottom: { xs: "1px solid var(--color-border-muted)", md: "none" },
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--color-brand-card)",
      }}
    >
      {/* Табы */}
      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        sx={{
          borderBottom: "1px solid var(--color-border-muted)",
          minHeight: 48,
          "& .MuiTabs-indicator": {
            backgroundColor: "var(--color-brand-primary)",
            height: 2,
          },
        }}
      >
        <Tab
          label="Статистика"
          value="analytics"
          sx={{
            flex: 1,
            color: "var(--color-text-muted)",
            fontSize: "0.875rem",
            fontWeight: 500,
            textTransform: "none",
            minHeight: 48,
            "&.Mui-selected": {
              color: "var(--color-brand-primary)",
              fontWeight: 600,
            },
            "&:hover": {
              color: "var(--foreground)",
            },
          }}
        />
        <Tab
          label="Что улучшить"
          value="improvements"
          sx={{
            flex: 1,
            color: "var(--color-text-muted)",
            fontSize: "0.875rem",
            fontWeight: 500,
            textTransform: "none",
            minHeight: 48,
            "&.Mui-selected": {
              color: "var(--color-brand-primary)",
              fontWeight: 600,
            },
            "&:hover": {
              color: "var(--foreground)",
            },
          }}
        />
      </Tabs>

      {/* Контент таба */}
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          p: 3,
        }}
        onScroll={(e) => {
          const target = e.target as HTMLDivElement;
          if (target.scrollTop > 50) {
            onScrollTracking(activeTab === "analytics" ? "stats" : "improve");
          }
        }}
      >
        {activeTab === "analytics" && analysis && (
          <AnalyticsTabContent analysis={analysis} />
        )}
        {activeTab === "improvements" && analysis && (
          <ImprovementsTabContent analysis={analysis} />
        )}
      </Box>
    </Box>
  );
}
