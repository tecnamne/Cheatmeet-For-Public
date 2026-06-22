/**
 * PastInterviewsContentMUI - Обёртка для контента "Прошлые интервью" с MUI7
 *
 * Оборачивает существующий PastInterviewsContent в MUI контейнеры.
 *
 * @example
 * <PastInterviewsContentMUI sessions={sessions} error={error} />
 */

import React from "react";
import { Box } from "@mui/material";
import PastInterviewsContent from "./PastInterviewsContent";
import type { InterviewSession } from "../types/profile";

interface PastInterviewsContentMUIProps {
  sessions: InterviewSession[];
  isLoading?: boolean;
  error?: string | null;
  onLinkedProjectOpen?: (projectId: string) => void;
  onHistoryRefresh?: () => void;
}

const PastInterviewsContentMUI: React.FC<PastInterviewsContentMUIProps> = ({
  sessions,
  isLoading,
  error,
  onLinkedProjectOpen,
  onHistoryRefresh,
}) => {
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <PastInterviewsContent
        sessions={sessions}
        isLoading={isLoading}
        error={error}
        onLinkedProjectOpen={onLinkedProjectOpen}
        onHistoryRefresh={onHistoryRefresh}
      />
    </Box>
  );
};

export default PastInterviewsContentMUI;
