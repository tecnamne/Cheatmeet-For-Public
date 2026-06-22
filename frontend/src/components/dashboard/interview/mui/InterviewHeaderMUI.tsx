/**
 * Шапка страницы интервью (MUI7)
 * Содержит: кнопки записи, таймер, заметки, завершение сессии
 */

import React, { useRef, useState } from "react";
import {
  Box,
  Button,
  IconButton,
  Stack,
  Typography,
  Tooltip,
} from "@mui/material";
import {
  FiberManualRecordOutlined,
  StopOutlined,
  NoteOutlined,
  CloseOutlined,
  AccessTimeOutlined,
  ViewSidebarOutlined,
  ViewColumnOutlined,
  VideocamOutlined,
  ArrowForwardOutlined,
} from "@mui/icons-material";
import NotesPopover from "../../../interview/NotesPopover";

interface InterviewHeaderMUIProps {
  isRecording: boolean;
  loading: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onNavigateToProfile: () => void;
  showVideoButton?: boolean;
  onShowVideo?: () => void;
  layoutType?: "sidebar" | "split";
  onLayoutChange?: (type: "sidebar" | "split") => void;
  sessionId?: string | number;
  position?: string;
  jobUrl?: string;
  onEndSession?: () => void;
  remainingTime?: string;
  isTimerExpired?: boolean;
  isWebSocketConnected?: boolean;
  isWebSocketConnecting?: boolean;
  isSessionInitialized?: boolean;
}

export function InterviewHeaderMUI({
  isRecording,
  loading,
  onStartRecording,
  onStopRecording,
  onNavigateToProfile,
  showVideoButton,
  onShowVideo,
  layoutType = "sidebar",
  onLayoutChange,
  sessionId,
  position,
  jobUrl,
  onEndSession,
  remainingTime,
  isTimerExpired,
  isWebSocketConnected = false,
  isWebSocketConnecting = false,
  isSessionInitialized = false,
}: InterviewHeaderMUIProps) {
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const notesButtonRef = useRef<HTMLButtonElement>(null);

  const handleNotesClick = () => {
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_notes_clicked", {
        session_id: sessionId?.toString() || "",
      });
    });
    setIsNotesOpen(!isNotesOpen);
  };

  const handleVideoClick = () => {
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_video_add_clicked", {
        session_id: sessionId?.toString() || "",
      });
    });
    onShowVideo?.();
  };

  const handleLayoutChange = (type: "sidebar" | "split") => {
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent(`live_intrw_layout_${type}_clicked`, {
        session_id: sessionId?.toString() || "",
      });
    });
    onLayoutChange?.(type);
  };

  return (
    <Box
      sx={{
        borderBottom: "1px solid var(--color-border-muted)",
        backgroundColor: "var(--color-brand-card)",
        backdropFilter: "blur(8px)",
      }}
    >
      <Box sx={{ px: 3, py: 2 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
        >
          {/* Левая часть */}
          <Stack direction="row" alignItems="center" spacing={2}>
            {/* Заголовок */}
            <Box>
              <Typography
                sx={{
                  fontSize: "1.5rem",
                  fontWeight: 700,
                  color: "white",
                }}
              >
                Собеседование
              </Typography>
              {position ? (
                <Typography
                  sx={{
                    fontSize: "0.875rem",
                    color: "var(--color-text-muted)",
                  }}
                >
                  {position}
                  {jobUrl && (
                    <>
                      {" • "}
                      <Typography
                        component="a"
                        href={jobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{
                          color: "var(--color-brand-primary)",
                          textDecoration: "none",
                          "&:hover": {
                            textDecoration: "underline",
                          },
                        }}
                      >
                        Вакансия
                      </Typography>
                    </>
                  )}
                  {sessionId && (
                    <Typography
                      component="span"
                      sx={{
                        color: "var(--color-muted-text-60)",
                        ml: 1,
                      }}
                    >
                      • ID: {String(sessionId).slice(0, 8)}...
                    </Typography>
                  )}
                </Typography>
              ) : (
                <Typography
                  sx={{
                    fontSize: "0.875rem",
                    color: "var(--color-text-muted)",
                  }}
                >
                  Интерактивная система помощи
                </Typography>
              )}
            </Box>

            {/* Кнопки записи */}
            <Stack direction="row" spacing={1}>
              {!isRecording ? (
                <Button
                  onClick={onStartRecording}
                  disabled={loading}
                  startIcon={
                    loading ? (
                      <Box
                        sx={{
                          width: 16,
                          height: 16,
                          border: "2px solid var(--color-muted-text-60)",
                          borderTopColor: "transparent",
                          borderRadius: "50%",
                          animation: "spin 1s linear infinite",
                          "@keyframes spin": {
                            "0%": { transform: "rotate(0deg)" },
                            "100%": { transform: "rotate(360deg)" },
                          },
                        }}
                      />
                    ) : (
                      <FiberManualRecordOutlined sx={{ fontSize: 16 }} />
                    )
                  }
                  sx={{
                    backgroundColor: loading
                      ? "var(--color-slate-50)"
                      : "var(--color-primary-15)",
                    color: loading ? "var(--color-text-muted)" : "white",
                    border: loading
                      ? "1px solid var(--color-slate-30)"
                      : "1px solid var(--color-border-warning)",
                    px: 2,
                    py: 1,
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    textTransform: "none",
                    "&:hover": {
                      backgroundColor: loading
                        ? "var(--color-slate-50)"
                        : "var(--color-primary-25)",
                    },
                    "&:disabled": {
                      color: "var(--color-text-muted)",
                      cursor: "not-allowed",
                    },
                  }}
                >
                  {loading ? "Подключение..." : "Начать"}
                </Button>
              ) : (
                <Button
                  onClick={onStopRecording}
                  startIcon={<StopOutlined sx={{ fontSize: 16 }} />}
                  sx={{
                    backgroundColor: "var(--color-surface-error)",
                    color: "var(--color-text-error)",
                    border: "1px solid var(--color-border-error)",
                    px: 2,
                    py: 1,
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    textTransform: "none",
                    "&:hover": {
                      backgroundColor: "var(--color-surface-error)",
                      color: "var(--color-text-error-hover)",
                    },
                  }}
                >
                  Остановить запись
                </Button>
              )}

              {/* Кнопки управления сессией */}
              {sessionId && onEndSession && (
                <Stack direction="row" spacing={1}>
                  {/* Заметки */}
                  <Tooltip
                    title={
                      !isSessionInitialized
                        ? "Недоступно - сессия не инициализирована"
                        : "Просмотр заметок"
                    }
                  >
                    <span>
                      <IconButton
                        ref={notesButtonRef}
                        onClick={handleNotesClick}
                        disabled={!isSessionInitialized}
                        sx={{
                          width: 40,
                          height: 40,
                          backgroundColor: isNotesOpen
                            ? "var(--color-surface-warning)"
                            : "var(--color-muted-bg-10)",
                          color: isNotesOpen
                            ? "var(--color-text-warning)"
                            : "var(--color-text-muted)",
                          border: isNotesOpen
                            ? "1px solid var(--color-border-warning)"
                            : "1px solid var(--color-border-muted)",
                          "&:hover": {
                            backgroundColor: isNotesOpen
                              ? "var(--color-surface-warning)"
                              : "var(--color-muted-bg-15)",
                          },
                          "&:disabled": {
                            opacity: 0.5,
                            cursor: "not-allowed",
                          },
                        }}
                      >
                        <NoteOutlined sx={{ fontSize: 18 }} />
                      </IconButton>
                    </span>
                  </Tooltip>

                  {/* Завершить сессию */}
                  <Tooltip
                    title={
                      !isWebSocketConnected && !isWebSocketConnecting
                        ? "Недоступно - нет активных соединений"
                        : "Завершить сессию"
                    }
                  >
                    <span>
                      <IconButton
                        onClick={onEndSession}
                        disabled={
                          !isWebSocketConnected && !isWebSocketConnecting
                        }
                        sx={{
                          width: 40,
                          height: 40,
                          backgroundColor: "var(--color-muted-bg-10)",
                          color: "white",
                          border: "1px solid var(--color-border-muted)",
                          "&:hover": {
                            backgroundColor: "var(--color-muted-bg-15)",
                            color: "var(--color-brand-primary)",
                          },
                          "&.Mui-disabled": {
                            color: "white",
                            opacity: 0.5,
                          },
                          "&:disabled": {
                            opacity: 0.5,
                            cursor: "not-allowed",
                          },
                        }}
                      >
                        <CloseOutlined sx={{ fontSize: 18 }} />
                      </IconButton>
                    </span>
                  </Tooltip>

                  {/* Таймер */}
                  {remainingTime && (
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 0.5,
                        px: 1.5,
                        py: 0.75,
                        borderRadius: "8px",
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        backgroundColor: isTimerExpired
                          ? "var(--color-surface-error)"
                          : "var(--color-surface-warning)",
                        color: isTimerExpired
                          ? "var(--color-text-error)"
                          : "var(--color-text-warning)",
                        border: isTimerExpired
                          ? "1px solid var(--color-border-error)"
                          : "1px solid var(--color-border-warning)",
                      }}
                    >
                      <AccessTimeOutlined sx={{ fontSize: 16 }} />
                      <Typography
                        component="span"
                        sx={{ fontSize: "0.875rem" }}
                      >
                        осталось {remainingTime}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              )}
            </Stack>
          </Stack>

          {/* Правая часть */}
          <Stack direction="row" spacing={1.5}>
            {/* Добавить видео */}
            {showVideoButton && onShowVideo && (
              <Button
                onClick={handleVideoClick}
                startIcon={<VideocamOutlined />}
                sx={{
                  backgroundColor: "var(--color-muted-bg-10)",
                  color: "var(--color-text-secondary)",
                  border: "1px solid var(--color-border-muted)",
                  px: 2,
                  py: 1,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  textTransform: "none",
                  "&:hover": {
                    backgroundColor: "var(--color-muted-bg-15)",
                    color: "white",
                  },
                }}
              >
                Добавить видео
              </Button>
            )}

            {/* Переключение layout */}
            {onLayoutChange && (
              <Box
                sx={{
                  display: "flex",
                  backgroundColor: "var(--color-slate-30)",
                  borderRadius: "8px",
                  p: 0.5,
                }}
              >
                <Button
                  onClick={() => handleLayoutChange("sidebar")}
                  startIcon={<ViewSidebarOutlined sx={{ fontSize: 16 }} />}
                  sx={{
                    minWidth: "auto",
                    px: 1.5,
                    py: 0.75,
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    textTransform: "none",
                    borderRadius: "6px",
                    backgroundColor:
                      layoutType === "sidebar"
                        ? "var(--color-primary-15)"
                        : "transparent",
                    color:
                      layoutType === "sidebar"
                        ? "var(--color-brand-primary)"
                        : "var(--color-text-muted)",
                    border:
                      layoutType === "sidebar"
                        ? "1px solid var(--color-border-warning)"
                        : "1px solid transparent",
                    "&:hover": {
                      backgroundColor:
                        layoutType === "sidebar"
                          ? "var(--color-primary-25)"
                          : "var(--color-muted-bg-10)",
                    },
                  }}
                >
                  Сайдбар
                </Button>
                <Button
                  onClick={() => handleLayoutChange("split")}
                  startIcon={<ViewColumnOutlined sx={{ fontSize: 16 }} />}
                  sx={{
                    minWidth: "auto",
                    px: 1.5,
                    py: 0.75,
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    textTransform: "none",
                    borderRadius: "6px",
                    backgroundColor:
                      layoutType === "split"
                        ? "var(--color-muted-bg-20)"
                        : "transparent",
                    color:
                      layoutType === "split"
                        ? "white"
                        : "var(--color-text-muted)",
                    border:
                      layoutType === "split"
                        ? "1px solid var(--color-muted-border-30)"
                        : "1px solid transparent",
                    "&:hover": {
                      backgroundColor:
                        layoutType === "split"
                          ? "var(--color-muted-bg-25)"
                          : "var(--color-muted-bg-10)",
                    },
                  }}
                >
                  Разделить
                </Button>
              </Box>
            )}

            {/* Назад */}
            <Button
              onClick={onNavigateToProfile}
              endIcon={<ArrowForwardOutlined />}
              sx={{
                backgroundColor: "var(--color-muted-bg-10)",
                color: "white",
                border: "1px solid var(--color-border-muted)",
                px: 2,
                py: 1,
                fontSize: "0.875rem",
                fontWeight: 500,
                textTransform: "none",
                "&:hover": {
                  backgroundColor: "var(--color-primary-08)",
                  borderColor: "var(--color-brand-primary)",
                  color: "var(--color-brand-primary)",
                },
              }}
            >
              Назад
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* Popover заметок */}
      {sessionId && isSessionInitialized && (
        <NotesPopover
          sessionId={String(sessionId)}
          isOpen={isNotesOpen}
          onClose={() => setIsNotesOpen(false)}
          buttonRef={notesButtonRef}
        />
      )}
    </Box>
  );
}
