"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import {
  CloseOutlined,
  LinkOutlined,
  AccessTimeOutlined,
  CalendarToday,
  CheckCircleOutline,
  ClearOutlined,
} from "@mui/icons-material";
import type { LinkedSession } from "@/hooks/useProjects";
import { ConfirmDialog } from "@/components/modals";
import { unlinkSessionFromProject } from "@/services/profileApi";
import { useToast } from "@/components/ToastProvider";
import { trackEvent } from "@/lib/analytics";

interface LinkedSessionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkedSessions: LinkedSession[];
  projectTitle: string;
  projectStageName: string;
  onUnlinkSuccess?: () => void;
}

const LinkedSessionsModal: React.FC<LinkedSessionsModalProps> = ({
  isOpen,
  onClose,
  linkedSessions,
  projectTitle,
  projectStageName,
  onUnlinkSuccess,
}) => {
  const router = useRouter();
  const { showToast } = useToast();

  const [unlinkModal, setUnlinkModal] = useState<{
    isOpen: boolean;
    session: LinkedSession | null;
    isProcessing: boolean;
  }>({ isOpen: false, session: null, isProcessing: false });

  useEffect(() => {
    if (isOpen) {
      trackEvent("dash_my_interview_linked_modal_opened");
    }
  }, [isOpen]);

  const sortedSessions = useMemo(() => {
    return [...linkedSessions].sort((a, b) => {
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [linkedSessions]);

  const handleSessionClick = (sessionId: number) => {
    trackEvent("dash_my_interview_linked_session_clicked", {
      session_id: sessionId.toString(),
    });
    router.push(`/dashboard/interview/${sessionId}`);
    onClose();
  };

  const handleUnlinkRequest = (session: LinkedSession) => {
    trackEvent("dash_my_interview_unlink_modal_opened");
    setUnlinkModal({ isOpen: true, session, isProcessing: false });
  };

  const handleUnlinkConfirm = async () => {
    if (!unlinkModal.session) {
      return;
    }

    trackEvent("dash_my_interview_unlink_confirm_clicked");

    setUnlinkModal((prev) => ({ ...prev, isProcessing: true }));
    const targetSession = unlinkModal.session;

    try {
      const response = await unlinkSessionFromProject(targetSession.session_id);
      const toastType = response.was_linked ? "success" : "info";
      showToast(response.message, toastType);

      trackEvent("dash_my_interview_unlink_completed", {
        session_id: targetSession.session_id.toString(),
      });

      setUnlinkModal({ isOpen: false, session: null, isProcessing: false });

      onUnlinkSuccess?.();

      if (linkedSessions.length <= 1) {
        onClose();
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Не удалось отвязать сессию";
      showToast(message, "error");
      setUnlinkModal((prev) => ({ ...prev, isProcessing: false }));

      trackEvent("dash_my_interview_unlink_failed");

      throw error instanceof Error ? error : new Error(message);
    }
  };

  const handleUnlinkClose = () => {
    trackEvent("dash_my_interview_unlink_cancel_clicked");
    setUnlinkModal({ isOpen: false, session: null, isProcessing: false });
  };

  const unlinkConfirmationMessage = useMemo(() => {
    if (!unlinkModal.session) {
      return "Вы уверены, что хотите отвязать эту сессию от проекта подготовки?";
    }
    const { position } = unlinkModal.session;
    return `Вы уверены, что хотите отвязать сессию «${position}» от проекта «${projectTitle} — ${projectStageName}»?`;
  }, [unlinkModal.session, projectTitle, projectStageName]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes} мин`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0
      ? `${hours} ч ${remainingMinutes} мин`
      : `${hours} ч`;
  };

  if (!isOpen) return null;

  return (
    <>
      <Dialog
        open={isOpen}
        onClose={onClose}
        fullWidth
        maxWidth="md"
        PaperProps={{
          sx: {
            backgroundColor: "var(--color-brand-card)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "16px",
            maxHeight: "80vh",
          },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            pr: 1,
            pb: 2,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 40,
                height: 40,
                backgroundColor: "rgba(34, 197, 94, 0.1)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LinkOutlined sx={{ fontSize: 20, color: "#22d3ee" }} />
            </Box>
            <Box>
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontWeight: 600,
                  fontSize: "1.125rem",
                }}
              >
                Связанные интервью
              </Typography>
              <Typography
                sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
              >
                {linkedSessions.length}{" "}
                {linkedSessions.length === 1 ? "сессия" : "сессий"}
              </Typography>
            </Box>
          </Stack>
          <IconButton
            onClick={onClose}
            sx={{ color: "rgba(148, 163, 184, 0.8)" }}
          >
            <CloseOutlined />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 3, pt: 0 }}>
          {sortedSessions.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 6 }}>
              <Box
                sx={{
                  width: 96,
                  height: 96,
                  mx: "auto",
                  mb: 3,
                  backgroundColor: "var(--color-surface-ghost)",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <LinkOutlined
                  sx={{ fontSize: 40, color: "var(--color-text-muted)" }}
                />
              </Box>
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontSize: "1.125rem",
                  fontWeight: 500,
                  mb: 1,
                }}
              >
                Нет связанных интервью
              </Typography>
              <Typography
                sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
              >
                К этому проекту ещё не привязаны прошлые сессии интервью
              </Typography>
            </Box>
          ) : (
            <Stack spacing={2}>
              {sortedSessions.map((session) => (
                <Box
                  key={session.session_id}
                  sx={{
                    position: "relative",
                    backgroundColor: "var(--color-surface-ghost)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "12px",
                    p: 2,
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    "&:hover": {
                      borderColor: "rgba(148, 163, 184, 0.5)",
                      backgroundColor: "rgba(148, 163, 184, 0.05)",
                    },
                  }}
                  onClick={() => handleSessionClick(session.session_id)}
                >
                  <Box sx={{ pr: 6 }}>
                    <Typography
                      sx={{
                        color: "var(--foreground)",
                        fontWeight: 600,
                        fontSize: "1rem",
                        mb: 1,
                      }}
                    >
                      {session.position}
                    </Typography>

                    {session.goal && (
                      <Typography
                        sx={{
                          color: "var(--color-text-muted)",
                          fontSize: "0.875rem",
                          mb: 1.5,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                        }}
                      >
                        {session.goal}
                      </Typography>
                    )}

                    <Stack
                      direction="row"
                      spacing={2}
                      flexWrap="wrap"
                      sx={{
                        fontSize: "0.75rem",
                        color: "var(--color-text-muted)",
                      }}
                    >
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <CalendarToday sx={{ fontSize: 14 }} />
                        <span>{formatDate(session.created_at)}</span>
                      </Stack>

                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <AccessTimeOutlined sx={{ fontSize: 14 }} />
                        <span>{formatDuration(session.duration_minutes)}</span>
                      </Stack>

                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <CheckCircleOutline
                          sx={{
                            fontSize: 14,
                            color: "var(--color-text-muted)",
                          }}
                        />
                        <span>Завершено</span>
                      </Stack>
                    </Stack>
                  </Box>

                  <IconButton
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUnlinkRequest(session);
                    }}
                    sx={{
                      position: "absolute",
                      top: 16,
                      right: 16,
                      backgroundColor: "rgba(239, 68, 68, 0.1)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      color: "#ef4444",
                      "&:hover": {
                        backgroundColor: "rgba(239, 68, 68, 0.2)",
                        borderColor: "#ef4444",
                      },
                    }}
                    size="small"
                    title="Отвязать от проекта подготовки"
                  >
                    <ClearOutlined sx={{ fontSize: 18 }} />
                  </IconButton>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
      </Dialog>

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
    </>
  );
};

export default LinkedSessionsModal;
