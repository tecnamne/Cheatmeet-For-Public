/**
 * Панель транскрипций (MUI7) - полная версия
 * Выбор транскрипций, отправка в GPT, выделение текста
 */

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Box, Typography, Stack, Button } from "@mui/material";
import {
  MicOutlined,
  SendOutlined,
  CheckCircleOutline,
  RadioButtonUncheckedOutlined,
} from "@mui/icons-material";

interface Transcription {
  id: string;
  text: string;
  timestamp: Date;
  isFinal: boolean;
  selected?: boolean;
  selectionOrder?: number;
}

interface TranscriptionPanelMUIProps {
  transcriptions: Transcription[];
  onSendToGPT: (text: string) => Promise<void>;
  restoredTranscriptions?: Transcription[];
}

export function TranscriptionPanelMUI({
  transcriptions: initialTranscriptions,
  onSendToGPT,
  restoredTranscriptions = [],
}: TranscriptionPanelMUIProps) {
  const [gptLoading, setGptLoading] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [showFloatingButton, setShowFloatingButton] = useState(false);
  const [floatingButtonPosition, setFloatingButtonPosition] = useState({
    top: 0,
    left: 0,
  });
  const [transcriptions, setTranscriptions] = useState<Transcription[]>([]);

  // Обновляем локальный state когда приходят новые транскрипции
  useEffect(() => {
    setTranscriptions((prev) => {
      // Сохраняем состояние выбора для существующих транскрипций
      const prevSelected = new Map(
        prev.map((t) => [
          t.id,
          { selected: t.selected, selectionOrder: t.selectionOrder },
        ]),
      );

      return initialTranscriptions.map((t) => ({
        ...t,
        selected: prevSelected.get(t.id)?.selected || false,
        selectionOrder: prevSelected.get(t.id)?.selectionOrder,
      }));
    });
  }, [initialTranscriptions]);

  // Объединяем восстановленные и текущие транскрипции
  const allTranscriptions = [...restoredTranscriptions, ...transcriptions];

  // Считаем количество выбранных
  const selectedMessages = allTranscriptions.filter((msg) => msg.selected);
  const selectionCounter = selectedMessages.length;

  // Получаем последнее выбранное сообщение
  const getLastSelectedMessage = () => {
    if (selectionCounter === 0) return null;
    return selectedMessages.reduce((latest, current) => {
      if (!latest || !current.selectionOrder || !latest.selectionOrder)
        return current;
      return current.selectionOrder > latest.selectionOrder ? current : latest;
    });
  };

  // Обработка клика по карточке
  const handleCardClick = (id: string, e: React.MouseEvent) => {
    // Если есть выделенный текст внутри карточки, не меняем состояние выбора
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      return;
    }

    e.stopPropagation();

    // Переключаем выбор транскрипции
    setTranscriptions((prevTranscriptions) => {
      const targetMessage = prevTranscriptions.find((msg) => msg.id === id);
      const currentSelectedCount = prevTranscriptions.filter(
        (m) => m.selected,
      ).length;

      if (targetMessage?.selected) {
        // Убираем выбор - обновляем порядковые номера
        return prevTranscriptions.map((msg) => {
          if (msg.id === id) {
            return { ...msg, selected: false, selectionOrder: undefined };
          }
          // Пересчитываем порядковые номера для оставшихся выбранных
          if (
            msg.selected &&
            msg.selectionOrder &&
            targetMessage.selectionOrder &&
            msg.selectionOrder > targetMessage.selectionOrder
          ) {
            return { ...msg, selectionOrder: msg.selectionOrder - 1 };
          }
          return msg;
        });
      } else {
        // Добавляем выбор
        const newCounter = currentSelectedCount + 1;

        // Трекаем клик только при выборе
        import("@/lib/analytics").then(({ trackEvent }) => {
          trackEvent("live_intrw_transcript_clicked", {
            session_id: "",
            transcript_id: id,
          });
        });

        return prevTranscriptions.map((msg) =>
          msg.id === id
            ? { ...msg, selected: true, selectionOrder: newCounter }
            : msg,
        );
      }
    });

    // Трекаем множественный выбор
    const newSelectedCount =
      selectedMessages.length +
      (transcriptions.find((t) => t.id === id)?.selected ? -1 : 1);
    if (newSelectedCount > 1) {
      import("@/lib/analytics").then(({ trackEvent }) => {
        trackEvent("live_intrw_transcripts_multi_selected", {
          session_id: "",
          count: newSelectedCount,
        });
      });
    }
  };

  // Отправка выбранных сообщений в GPT
  const sendSelectedToGPT = async () => {
    if (selectionCounter === 0) return;

    // Трекаем отправку нескольких транскрипций
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_transcript_send_to_ai_clicked", {
        session_id: "",
        count: selectionCounter,
      });
    });

    const sortedMessages = selectedMessages.sort((a, b) => {
      if (!a.selectionOrder || !b.selectionOrder) return 0;
      return a.selectionOrder - b.selectionOrder;
    });

    const combinedText = sortedMessages.map((msg) => msg.text).join("\n\n");

    setGptLoading(true);
    try {
      await onSendToGPT(combinedText);
    } catch (error) {
      console.error("Ошибка при отправке в GPT:", error);
    } finally {
      setGptLoading(false);
    }
  };

  // Отправка одного сообщения в GPT
  const sendSingleMessageToGPT = async (text: string) => {
    // Трекаем отправку одной транскрипции
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_transcript_send_to_ai_clicked", {
        session_id: "",
        transcript_id: "",
      });
    });

    setGptLoading(true);
    try {
      await onSendToGPT(text);
    } catch (error) {
      console.error("Ошибка при отправке в GPT:", error);
    } finally {
      setGptLoading(false);
    }
  };

  // Обработка выделения текста
  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      setShowFloatingButton(false);
      setSelectedText("");
      return;
    }

    const selectedStr = selection.toString().trim();
    if (selectedStr.length === 0) {
      setShowFloatingButton(false);
      setSelectedText("");
      return;
    }

    // Проверяем, что выделение находится внутри карточки
    const range = selection.getRangeAt(0);
    const container = range.commonAncestorContainer;
    const element =
      container.nodeType === Node.TEXT_NODE
        ? container.parentElement
        : (container as Element);
    const messageCard = element?.closest("[data-message-card]");

    if (messageCard) {
      setSelectedText(selectedStr);

      // Получаем координаты выделения для позиционирования кнопки
      const rect = range.getBoundingClientRect();
      const panelRect = document
        .querySelector("[data-transcription-panel]")
        ?.getBoundingClientRect();

      if (panelRect) {
        // Позиционируем кнопку над центром выделения относительно панели
        setFloatingButtonPosition({
          top: rect.top - panelRect.top - 45, // 45px выше выделения
          left: rect.left - panelRect.left + rect.width / 2 - 30, // центрируем по горизонтали
        });

        setShowFloatingButton(true);
      }
    }
  };

  // Обработчик клика вне карточек
  const handleDocumentClick = useCallback(
    (e: Event) => {
      const target = e.target as Element;
      if (!target) return;

      // Если клик внутри карточки - не скрываем плавающую кнопку
      if (target.closest("[data-message-card]")) {
        return;
      }

      // Клик вне карточек - скрываем плавающую кнопку
      if (showFloatingButton) {
        setShowFloatingButton(false);
        window.getSelection()?.removeAllRanges();
      }
    },
    [showFloatingButton],
  );

  // Отправить выделенный текст в GPT
  const handleSendSelectedText = async () => {
    if (!selectedText.trim()) return;

    // Трекаем отправку выделенного текста
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_text_selection_send_to_ai_clicked", {
        session_id: "",
        has_text: true,
      });
    });

    setShowFloatingButton(false);
    window.getSelection()?.removeAllRanges();

    await sendSingleMessageToGPT(selectedText);
  };

  // Добавляем обработчики событий для выделения текста
  useEffect(() => {
    const handleTextSelectionEvent = () => handleTextSelection();

    const messageCards = document.querySelectorAll("[data-message-card]");

    messageCards.forEach((card) => {
      card.addEventListener("mouseup", handleTextSelectionEvent);
    });

    document.addEventListener("click", handleDocumentClick);

    return () => {
      messageCards.forEach((card) => {
        card.removeEventListener("mouseup", handleTextSelectionEvent);
      });
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [transcriptions, handleDocumentClick]);

  return (
    <Box
      data-transcription-panel
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid var(--color-border-muted)",
        borderRadius: "12px",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* Хедер */}
      <Box
        sx={{
          backgroundColor: "var(--color-primary-08)",
          borderBottom: "1px solid var(--color-border-muted)",
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 2, py: 1 }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <Box
              sx={{
                width: 32,
                height: 32,
                backgroundColor: "var(--color-primary-15)",
                borderRadius: "6px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MicOutlined
                sx={{ fontSize: 18, color: "var(--color-brand-primary)" }}
              />
            </Box>
            <Typography sx={{ fontWeight: 600, color: "white" }}>
              Транскрипции
            </Typography>
          </Stack>

          {/* Кнопка отправки выбранных */}
          {selectionCounter > 0 && (
            <Button
              onClick={sendSelectedToGPT}
              disabled={gptLoading}
              size="small"
              startIcon={<SendOutlined sx={{ fontSize: 14 }} />}
              sx={{
                backgroundColor: "var(--color-muted-bg-40)",
                color: "var(--color-text-secondary)",
                fontSize: "0.875rem",
                textTransform: "none",
                px: 1.5,
                py: 0.75,
                "&:hover": {
                  backgroundColor: "var(--color-muted-text-60)",
                },
                "&:disabled": {
                  color: "var(--color-text-muted)",
                },
              }}
            >
              {gptLoading ? "..." : `AI (${selectionCounter})`}
            </Button>
          )}
        </Stack>
      </Box>

      {/* Список транскрипций */}
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          p: 2,
        }}
      >
        {allTranscriptions.length === 0 ? (
          <Stack
            alignItems="center"
            justifyContent="center"
            sx={{ height: "100%" }}
          >
            <Box
              sx={{
                width: 64,
                height: 64,
                backgroundColor: "var(--color-muted-bg-10)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                mb: 2,
              }}
            >
              <MicOutlined sx={{ fontSize: 32, color: "white" }} />
            </Box>
            <Typography
              sx={{
                color: "white",
                fontSize: "0.875rem",
                textAlign: "center",
              }}
            >
              Начните интервью чтобы увидеть
              <br />
              транскрипции речи собеседника
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            {allTranscriptions.map((msg) => (
              <Box key={msg.id} data-message-card sx={{ position: "relative" }}>
                {/* Вертикальная линия для выбранных элементов */}
                {msg.selected && (
                  <>
                    <Box
                      sx={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: 4,
                        backgroundColor: "var(--color-success-green)",
                        borderRadius: "0 4px 4px 0",
                        opacity: 0.8,
                      }}
                    />
                    <Box
                      sx={{
                        position: "absolute",
                        left: 4,
                        top: 0,
                        bottom: 0,
                        width: 2,
                        backgroundColor: "var(--color-success-green)",
                        borderRadius: "0 4px 4px 0",
                        opacity: 0.6,
                      }}
                    />
                    {/* Номер порядка */}
                    <Box
                      sx={{
                        position: "absolute",
                        left: -8,
                        top: "50%",
                        transform: "translateY(-50%)",
                        width: 24,
                        height: 24,
                        backgroundColor: "var(--color-success-green)",
                        color: "white",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "0.875rem",
                        fontWeight: 700,
                        boxShadow: "0 2px 8px var(--color-black-30)",
                        zIndex: 10,
                        opacity: 0.8,
                      }}
                    >
                      {msg.selectionOrder}
                    </Box>
                  </>
                )}

                {/* Карточка транскрипции */}
                <Box
                  onClick={(e) => handleCardClick(msg.id, e)}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    p: 1.5,
                    ml: 2,
                    minHeight: 50,
                    border: "1px solid",
                    borderColor: msg.selected
                      ? "var(--color-muted-text-60)"
                      : msg.isFinal
                        ? "var(--color-border-default)"
                        : "var(--color-yellow-border)",
                    backgroundColor: msg.selected
                      ? "var(--color-slate-15)"
                      : msg.isFinal
                        ? "var(--color-slate-50)"
                        : "var(--color-yellow-bg)",
                    borderRadius: "8px",
                    cursor: "pointer",
                    transition: "all 0.3s",
                    animation: !msg.isFinal
                      ? "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite"
                      : "none",
                    "&:hover": {
                      backgroundColor: msg.selected
                        ? "var(--color-slate-25)"
                        : msg.isFinal
                          ? "var(--color-slate-70)"
                          : "var(--color-yellow-bg-hover)",
                      borderColor: msg.selected
                        ? "var(--color-muted-bg-80)"
                        : msg.isFinal
                          ? "var(--color-muted-bg-50)"
                          : "var(--color-yellow-border-hover)",
                    },
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{ flex: 1 }}
                  >
                    {/* Индикатор выбора */}
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        border: "1px solid",
                        borderColor: msg.selected
                          ? "var(--color-success-green)"
                          : "var(--color-border-default)",
                        backgroundColor: msg.selected
                          ? "var(--color-success-green)"
                          : "var(--color-brand-input)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.2s",
                        "&:hover": {
                          borderColor: "var(--color-success-green)",
                        },
                      }}
                    >
                      {msg.selected ? (
                        <CheckCircleOutline
                          sx={{ fontSize: 10, color: "white" }}
                        />
                      ) : (
                        <RadioButtonUncheckedOutlined
                          sx={{ fontSize: 4, color: "var(--color-text-muted)" }}
                        />
                      )}
                    </Box>

                    <Box sx={{ flex: 1 }}>
                      {/* Временная метка и статус */}
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ mb: 0.5 }}
                      >
                        <Typography
                          sx={{
                            color: "var(--color-text-muted)",
                            fontSize: "0.875rem",
                            fontWeight: 500,
                          }}
                        >
                          {msg.timestamp.toLocaleTimeString("ru-RU", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </Typography>
                        {!msg.isFinal && (
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={0.5}
                          >
                            <Box
                              sx={{
                                width: 6,
                                height: 6,
                                backgroundColor: "var(--color-yellow-pulse)",
                                borderRadius: "50%",
                                animation:
                                  "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                              }}
                            />
                            <Typography
                              sx={{
                                color: "var(--color-yellow-pulse)",
                                fontSize: "0.75rem",
                              }}
                            >
                              распознается...
                            </Typography>
                          </Stack>
                        )}
                      </Stack>

                      {/* Текст транскрипции */}
                      <Typography
                        data-message-text
                        sx={{
                          color: msg.selected
                            ? "white"
                            : "var(--color-text-secondary)",
                          fontSize: "0.875rem",
                          lineHeight: 1.6,
                          userSelect: "text",
                          fontWeight: msg.selected ? 500 : 400,
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onMouseUp={(e) => e.stopPropagation()}
                      >
                        {msg.text}
                      </Typography>
                    </Box>
                  </Stack>

                  {/* Кнопка AI для одной транскрипции */}
                  {selectionCounter === 0 ? (
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        sendSingleMessageToGPT(msg.text);
                      }}
                      disabled={gptLoading}
                      size="small"
                      sx={{
                        ml: 1.5,
                        px: 2,
                        py: 0.5,
                        backgroundColor: "var(--color-slate-70)",
                        color: "white",
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        textTransform: "none",
                        borderRadius: "20px",
                        minWidth: "auto",
                        "&:hover": {
                          backgroundColor: "var(--color-slate-90)",
                        },
                      }}
                    >
                      {gptLoading ? "..." : "AI"}
                    </Button>
                  ) : (
                    <Box
                      sx={{
                        ml: 1.5,
                        px: 2,
                        py: 0.5,
                        opacity: 0,
                        pointerEvents: "none",
                      }}
                    >
                      <Typography sx={{ fontSize: "0.875rem" }}>AI</Typography>
                    </Box>
                  )}
                </Box>

                {/* Плавающая кнопка GPT рядом с последней выбранной карточкой */}
                {msg.selected && getLastSelectedMessage()?.id === msg.id && (
                  <Box
                    sx={{
                      position: "absolute",
                      right: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      zIndex: 20,
                    }}
                  >
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        sendSelectedToGPT();
                      }}
                      disabled={gptLoading}
                      sx={{
                        px: 2,
                        py: 1,
                        backgroundColor: "var(--color-slate-70)",
                        color: "white",
                        borderRadius: "20px",
                        boxShadow: 3,
                        border: "1px solid var(--color-muted-border-40)",
                        fontSize: "0.875rem",
                        textTransform: "none",
                        transition: "all 0.3s",
                        "&:hover": {
                          backgroundColor: "var(--color-slate-90)",
                          boxShadow: 4,
                          transform: "scale(1.1)",
                          border: "1px solid var(--color-muted-border-60)",
                        },
                        "&:disabled": {
                          opacity: 0.75,
                          cursor: "not-allowed",
                        },
                      }}
                    >
                      {gptLoading ? "Отправляю..." : `AI (${selectionCounter})`}
                    </Button>
                  </Box>
                )}
              </Box>
            ))}
          </Stack>
        )}
      </Box>

      {/* Плавающая кнопка для отправки выделенного текста */}
      {showFloatingButton && selectedText && (
        <Box
          sx={{
            position: "absolute",
            zIndex: 30,
            pointerEvents: "none",
            top: `${floatingButtonPosition.top}px`,
            left: `${floatingButtonPosition.left}px`,
            transform: "translate(-50%, 0)",
          }}
        >
          <Button
            onClick={handleSendSelectedText}
            startIcon={<SendOutlined sx={{ fontSize: 14 }} />}
            size="small"
            sx={{
              px: 1.5,
              py: 0.75,
              backgroundColor: "var(--color-slate-70)",
              color: "white",
              borderRadius: "20px",
              boxShadow: 3,
              border: "1px solid var(--color-muted-border-40)",
              fontSize: "0.875rem",
              fontWeight: 500,
              textTransform: "none",
              pointerEvents: "auto",
              transition: "all 0.3s",
              "&:hover": {
                backgroundColor: "var(--color-slate-90)",
                boxShadow: 4,
                transform: "scale(1.05)",
              },
            }}
          >
            AI
          </Button>
        </Box>
      )}

      {/* Инструкции внизу */}
      <Box
        sx={{
          borderTop: "1px solid var(--color-border-muted)",
          p: 2,
        }}
      >
        <Typography
          sx={{
            color: "var(--color-text-muted)",
            fontSize: "0.875rem",
            textAlign: "center",
          }}
        >
          Кликните для выбора • Выделите текст для быстрой отправки
        </Typography>
      </Box>
    </Box>
  );
}
