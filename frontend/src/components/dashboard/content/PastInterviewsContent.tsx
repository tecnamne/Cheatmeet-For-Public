import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Typography,
  Stack,
  Alert,
  AlertTitle,
  Skeleton,
  Chip,
} from "@mui/material";
import {
  DescriptionOutlined,
  CloseOutlined,
  LinkOutlined,
} from "@mui/icons-material";
import InterviewSessionCard from "../interview/InterviewSessionCard";
import LinkProjectModal from "../modals/LinkProjectModal";
import { type InterviewSession } from "../types/profile";
import { compareDatesDesc } from "../../../utils/dateUtils";
import { useToast } from "@/components/ToastProvider";
import { ConfirmDialog } from "@/components/modals";
import { unlinkSessionFromProject } from "@/services/profileApi";
import { trackEvent } from "@/lib/analytics";

interface PastInterviewsContentProps {
  sessions: InterviewSession[];
  isLoading?: boolean;
  error?: string | null;
  onLinkedProjectOpen?: (projectId: string) => void;
  onHistoryRefresh?: () => void;
}

/**
 * Контент таба "Прошлые интервью" - отображает завершенные сессии
 */
const PastInterviewsContent: React.FC<PastInterviewsContentProps> = ({
  sessions,
  isLoading = false,
  error,
  onLinkedProjectOpen,
  onHistoryRefresh,
}) => {
  const router = useRouter();
  const { showToast } = useToast();
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const [unlinkModal, setUnlinkModal] = useState<{
    isOpen: boolean;
    session: InterviewSession | null;
    isProcessing: boolean;
  }>({ isOpen: false, session: null, isProcessing: false });

  // Сортировка сессий по дате (новые первыми)
  const completedSessions = sessions
    .filter((session) => session.status === "completed")
    .sort((a, b) => compareDatesDesc(a.createdAt, b.createdAt));

  const handleSessionSelect = (session: InterviewSession) => {
    // Трекинг: клик по карточке прошлого интервью
    trackEvent("dash_past_interviews_item_clicked", {
      session_id: session.id,
    });
    // Переходим на отдельную страницу интервью с ID в URL
    router.push(`/dashboard/interview/${session.id}`);
  };

  const handleLinkProject = (sessionId: string) => {
    // Трекинг: клик по кнопке привязки к проекту
    trackEvent("dash_past_interview_link_project_clicked", {
      session_id: sessionId,
    });
    setSelectedSessionId(sessionId);
    setIsLinkModalOpen(true);
  };

  const handleUnlinkRequest = (session: InterviewSession) => {
    setUnlinkModal({ isOpen: true, session, isProcessing: false });
  };

  const handleLinkSuccess = (message: string) => {
    showToast(message, "success");
    onHistoryRefresh?.();
  };

  const handleLinkError = (message: string) => {
    showToast(message, "error");
  };

  const handleUnlinkConfirm = async () => {
    if (!unlinkModal.session) {
      return;
    }

    setUnlinkModal((prev) => ({ ...prev, isProcessing: true }));
    const targetSession = unlinkModal.session;
    try {
      const response = await unlinkSessionFromProject(Number(targetSession.id));
      const toastType = response.was_linked ? "success" : "info";
      showToast(response.message, toastType);
      onHistoryRefresh?.();
      setUnlinkModal({ isOpen: false, session: null, isProcessing: false });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Не удалось отвязать сессию";
      showToast(message, "error");
      setUnlinkModal((prev) => ({ ...prev, isProcessing: false }));
      throw error instanceof Error ? error : new Error(message);
    }
  };

  const handleUnlinkClose = () => {
    setUnlinkModal({ isOpen: false, session: null, isProcessing: false });
  };

  const unlinkConfirmationMessage = useMemo(() => {
    if (!unlinkModal.session || !unlinkModal.session.linkedProject) {
      return "Вы уверены, что хотите отвязать эту сессию от проекта подготовки?";
    }
    const { position } = unlinkModal.session;
    const { projectTitle, stageName } = unlinkModal.session.linkedProject;
    return `Вы уверены, что хотите отвязать сессию «${position}» от проекта «${projectTitle} — ${stageName}»?`;
  }, [unlinkModal.session]);

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            sx={{
              color: "rgba(232, 232, 234, 1)",
              fontWeight: 700,
              fontSize: "1.5rem",
              mb: 1,
            }}
          >
            Прошлые интервью
          </Typography>
          <Typography
            sx={{ color: "rgba(148, 163, 184, 1)", fontSize: "0.875rem" }}
          >
            Просмотрите результаты завершенных собеседований и получите
            детальную аналитику
          </Typography>
        </Box>
      </Box>

      {isLoading && (
        <Stack spacing={2} sx={{ flex: 1, overflow: "auto" }}>
          {Array.from({ length: 3 }).map((_, idx) => (
            <Box
              key={idx}
              sx={{
                backgroundColor: "var(--color-brand-card)",
                border: "1px solid rgba(148, 163, 184, 0.3)",
                borderRadius: "12px",
                p: 2.5,
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
                <Skeleton
                  variant="text"
                  width="40%"
                  height={28}
                  sx={{ bgcolor: "rgba(71, 85, 105, 0.5)" }}
                />
                <Skeleton
                  variant="rounded"
                  width={100}
                  height={24}
                  sx={{ bgcolor: "rgba(71, 85, 105, 0.5)" }}
                />
              </Stack>
              <Stack direction="row" spacing={2} mb={2}>
                <Skeleton
                  variant="text"
                  width={120}
                  height={20}
                  sx={{ bgcolor: "rgba(71, 85, 105, 0.5)" }}
                />
                <Skeleton
                  variant="text"
                  width={150}
                  height={20}
                  sx={{ bgcolor: "rgba(71, 85, 105, 0.5)" }}
                />
              </Stack>
              <Skeleton
                variant="rounded"
                width={200}
                height={32}
                sx={{ bgcolor: "rgba(71, 85, 105, 0.5)" }}
              />
            </Box>
          ))}
        </Stack>
      )}

      {error && !isLoading && (
        <Alert
          severity="error"
          sx={{
            mb: 3,
            borderRadius: "12px",
            border: "1px solid rgba(239, 68, 68, 0.4)",
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            color: "rgb(248, 113, 113)",
            "& .MuiAlert-icon": {
              color: "rgb(248, 113, 113)",
            },
          }}
        >
          <AlertTitle
            sx={{
              color: "rgb(252, 165, 165)",
              fontWeight: 600,
              fontSize: "0.875rem",
            }}
          >
            Не удалось обновить историю
          </AlertTitle>
          <Typography
            sx={{ fontSize: "0.875rem", color: "rgb(254, 202, 202)" }}
          >
            {error}
          </Typography>
        </Alert>
      )}

      {!isLoading && (
        <Box sx={{ flex: 1, overflowY: "auto", maxHeight: "85vh" }}>
          {completedSessions.length === 0 ? (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "100%",
              }}
            >
              <Stack alignItems="center" spacing={2} sx={{ py: 6 }}>
                <Box
                  sx={{
                    width: 96,
                    height: 96,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "var(--color-brand-card)",
                    borderRadius: "50%",
                  }}
                >
                  <DescriptionOutlined
                    sx={{ fontSize: 40, color: "rgba(71, 85, 105, 1)" }}
                  />
                </Box>
                <Typography
                  variant="h6"
                  sx={{
                    color: "rgba(148, 163, 184, 1)",
                    fontWeight: 500,
                    fontSize: "1.125rem",
                  }}
                >
                  Пока нет завершенных интервью
                </Typography>
                <Typography
                  sx={{ color: "rgba(100, 116, 139, 1)", fontSize: "0.875rem" }}
                >
                  Здесь будет отображаться история ваших прошлых интервью
                </Typography>
              </Stack>
            </Box>
          ) : (
            <Stack spacing={2} sx={{ pt: 2 }}>
              {completedSessions.map((session, index) => {
                const linkedProject = session.linkedProject;
                // Назначаем фиксированные показатели для каждой карточки
                let overallScore = 64; // значение по умолчанию
                if (index === 0)
                  overallScore = 81; // первая карточка - 81%
                else if (index === 1)
                  overallScore = 72; // вторая карточка - 72%
                else if (index === 2) overallScore = 21; // третья карточка - 21%

                const sessionAnalytics = {
                  overallScore,
                  responseQuality: {
                    clarity: Math.floor(65 + Math.random() * 25),
                    completeness: Math.floor(70 + Math.random() * 20),
                    relevance: Math.floor(75 + Math.random() * 20),
                  },
                };

                return (
                  <Box key={session.id} sx={{ position: "relative" }}>
                    <InterviewSessionCard
                      session={session}
                      isSelected={false}
                      onClick={() => handleSessionSelect(session)}
                      onLinkedProjectClick={
                        linkedProject
                          ? () => onLinkedProjectOpen?.(linkedProject.projectId)
                          : undefined
                      }
                      analytics={sessionAnalytics}
                    />
                    {/* Кнопка связывания/отвязки от проекта */}
                    {linkedProject ? (
                      <Chip
                        icon={<LinkOutlined sx={{ fontSize: 16 }} />}
                        label="Связано"
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUnlinkRequest(session);
                        }}
                        onDelete={(e) => {
                          e.stopPropagation();
                          handleUnlinkRequest(session);
                        }}
                        deleteIcon={
                          <CloseOutlined
                            sx={{ fontSize: 16, color: "rgb(248, 113, 113)" }}
                          />
                        }
                        sx={{
                          position: "absolute",
                          top: 20,
                          right: 20,
                          backgroundColor: "var(--color-surface-ghost)",
                          color: "var(--color-text-muted)",
                          border: "1px solid var(--color-border-muted)",
                          fontWeight: 600,
                          height: 28,
                          "& .MuiChip-icon": {
                            color: "inherit",
                          },
                          "& .MuiChip-deleteIcon": {
                            color: "rgb(248, 113, 113)",
                            "&:hover": {
                              color: "rgb(220, 38, 38)",
                            },
                          },
                          "&:hover": {
                            backgroundColor: "rgba(71, 85, 105, 0.8)",
                          },
                        }}
                      />
                    ) : (
                      <Box
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLinkProject(session.id);
                        }}
                        sx={{
                          position: "absolute",
                          top: 20,
                          right: 20,
                          p: 1,
                          borderRadius: "8px",
                          backgroundColor: "rgba(71, 85, 105, 1)",
                          border: "1px solid rgba(71, 85, 105, 1)",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          "&:hover": {
                            backgroundColor: "rgba(100, 116, 139, 1)",
                            borderColor: "rgba(250, 54, 0, 0.5)",
                          },
                        }}
                        title="Связать с проектом подготовки"
                      >
                        <LinkOutlined
                          sx={{ fontSize: 20, color: "rgba(148, 163, 184, 1)" }}
                        />
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      )}

      {/* Модальное окно связывания с проектом */}
      {selectedSessionId && (
        <LinkProjectModal
          isOpen={isLinkModalOpen}
          onClose={() => setIsLinkModalOpen(false)}
          sessionId={selectedSessionId}
          onSuccess={handleLinkSuccess}
          onError={handleLinkError}
        />
      )}

      <ConfirmDialog
        isOpen={unlinkModal.isOpen}
        onClose={handleUnlinkClose}
        onConfirm={handleUnlinkConfirm}
        title="Отвязать проект"
        message={unlinkConfirmationMessage}
        confirmText="Отвязать"
        cancelText="Отмена"
        tone="error"
        confirmDisabled={unlinkModal.isProcessing}
        isLoading={unlinkModal.isProcessing}
      />
    </Box>
  );
};

export default PastInterviewsContent;
