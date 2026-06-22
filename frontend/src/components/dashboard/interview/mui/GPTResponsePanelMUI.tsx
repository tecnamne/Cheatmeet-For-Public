/**
 * AI чат панель (MUI7) - полная версия
 * Табы, markdown, стриминг, изображения, восстановленная история
 */

"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Box,
  Tabs,
  Tab,
  TextField,
  Button,
  IconButton,
  Typography,
  Stack,
  Chip,
} from "@mui/material";
import {
  SendOutlined,
  AttachFileOutlined,
  CloseOutlined,
  HistoryOutlined,
  ChatBubbleOutline,
} from "@mui/icons-material";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { processImageFile, getImageFromClipboard } from "@/utils/imageUtils";
import { createOptionalSecureTextSchema } from "@/lib/validations/auth";
import { trackEvent } from "@/lib/analytics";

const validateGPTQuestion = (text: string): string | null => {
  try {
    createOptionalSecureTextSchema(1000).parse(text);
    return null;
  } catch {
    return "Введен недопустимый текст";
  }
};

interface GPTResponse {
  id: string;
  question: string;
  response: string;
  timestamp: Date;
  hasImage?: boolean;
  isStreaming?: boolean;
  isCompleted?: boolean;
  responseType?: "quick" | "detailed" | "final";
  thinkingBudget?: number;
  hasDetailedPending?: boolean;
  detailedResponse?: string;
  showingDetailed?: boolean;
  detailedStreamingText?: string;
  detailedTempMessageId?: string;
}

interface GPTResponsePanelMUIProps {
  responses: GPTResponse[];
  loading: boolean;
  onSendToGPT: (text: string) => void;
  pendingScreenshot?: string | null;
  onClearScreenshot?: () => void;
  onAddImage?: (base64Data: string) => void;
  onToggleResponseVersion?: (responseId: string) => void;
  status?: { status: string; message: string } | null;
  restoredChatMessages?: Array<{
    id: string;
    message_type: "user" | "assistant";
    content: string;
    created_at: string;
  }>;
  isWebSocketConnected?: boolean;
  isWebSocketConnecting?: boolean;
}

export function GPTResponsePanelMUI({
  responses,
  loading,
  onSendToGPT,
  pendingScreenshot,
  onClearScreenshot,
  onAddImage,
  onToggleResponseVersion,
  status,
  restoredChatMessages = [],
  isWebSocketConnected = false,
  isWebSocketConnecting = false,
}: GPTResponsePanelMUIProps) {
  const [activeTab, setActiveTab] = useState<0 | 1>(0);
  const [selectedResponseId, setSelectedResponseId] = useState<string>("");
  const [customQuestion, setCustomQuestion] = useState("");
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [allResponses, setAllResponses] = useState(responses);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Восстановленные сообщения
  useEffect(() => {
    if (restoredChatMessages.length > 0) {
      const restoredResponses: GPTResponse[] = [];
      const userMessages = restoredChatMessages.filter(
        (m) => m.message_type === "user",
      );
      const assistantMessages = restoredChatMessages.filter(
        (m) => m.message_type === "assistant",
      );

      userMessages.forEach((userMsg) => {
        const correspondingAssistant = assistantMessages.find(
          (assistantMsg) =>
            new Date(assistantMsg.created_at).getTime() >
            new Date(userMsg.created_at).getTime(),
        );

        if (correspondingAssistant) {
          restoredResponses.push({
            id: `restored-${userMsg.id}`,
            question: userMsg.content,
            response: correspondingAssistant.content,
            timestamp: new Date(correspondingAssistant.created_at),
          });
        }
      });

      setAllResponses((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const newResponses = restoredResponses.filter(
          (response) => !existingIds.has(response.id),
        );
        return [...newResponses, ...prev];
      });
    }
  }, [restoredChatMessages]);

  useEffect(() => {
    setAllResponses((prev) => {
      const restoredResponses = prev.filter((r) =>
        r.id.startsWith("restored-"),
      );
      const prevCurrentResponses = prev.filter(
        (r) => !r.id.startsWith("restored-"),
      );
      const prevCurrentMap = new Map(
        prevCurrentResponses.map((r) => [r.id, r]),
      );

      const mergedCurrentResponses = responses
        .filter((r) => !r.id.startsWith("restored-"))
        .map((response) => {
          const prevResponse = prevCurrentMap.get(response.id);
          return {
            ...response,
            showingDetailed:
              prevResponse?.showingDetailed ??
              response.showingDetailed ??
              false,
            detailedStreamingText:
              prevResponse?.detailedStreamingText ??
              response.detailedStreamingText,
            detailedTempMessageId:
              prevResponse?.detailedTempMessageId ??
              response.detailedTempMessageId,
          };
        });

      const restoredWithoutDuplicates = restoredResponses.filter(
        (restored) =>
          !mergedCurrentResponses.some(
            (response) => response.id === restored.id,
          ),
      );

      return [...mergedCurrentResponses, ...restoredWithoutDuplicates];
    });
  }, [responses]);

  const handleToggleResponseVersion = (responseId: string) => {
    setAllResponses((prev) =>
      prev.map((response) => {
        if (
          response.id === responseId &&
          (response.detailedResponse || response.detailedStreamingText)
        ) {
          return { ...response, showingDetailed: !response.showingDetailed };
        }
        return response;
      }),
    );
    onToggleResponseVersion?.(responseId);
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const base64Data = await processImageFile(file);
      if (onAddImage) {
        onAddImage(base64Data);
      }
    } catch (error) {
      console.error("Ошибка при обработке файла:", error);
      alert(
        error instanceof Error ? error.message : "Ошибка при обработке файла",
      );
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    try {
      const base64Data = await getImageFromClipboard();
      if (base64Data) {
        e.preventDefault();
        if (onAddImage) {
          onAddImage(base64Data);
        }
      }
    } catch (error) {
      console.error("Ошибка при вставке из буфера обмена:", error);
    }
  };

  const handleAttachClick = () => {
    trackEvent("live_intrw_ai_add_media_clicked", { session_id: "" });
    fileInputRef.current?.click();
  };

  const handleSendCustomQuestion = () => {
    if ((!customQuestion.trim() && !pendingScreenshot) || loading) return;

    trackEvent("live_intrw_ai_send_clicked", {
      session_id: "",
      has_text: !!customQuestion.trim(),
      has_media: !!pendingScreenshot,
    });

    onSendToGPT(
      customQuestion || "Получил эту задачу на интервью, помоги мне её решить",
    );
    setCustomQuestion("");
    if (onClearScreenshot) {
      onClearScreenshot();
    }
  };

  const getCurrentResponse = () => {
    if (allResponses.length === 0) return null;

    if (activeTab === 0) {
      return allResponses[0];
    } else {
      return selectedResponseId
        ? allResponses.find((r) => r.id === selectedResponseId) ||
            allResponses[0]
        : allResponses[0];
    }
  };

  const currentResponse = getCurrentResponse();
  const hasDetailedContent = Boolean(
    currentResponse?.detailedResponse || currentResponse?.detailedStreamingText,
  );
  const detailedContent =
    currentResponse?.detailedResponse ??
    currentResponse?.detailedStreamingText ??
    "";
  const shouldShowDetailed = Boolean(
    currentResponse?.showingDetailed && hasDetailedContent,
  );

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid var(--color-border-muted)",
        borderRadius: "12px",
        overflow: "hidden",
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
              <ChatBubbleOutline
                sx={{ fontSize: 18, color: "var(--color-brand-primary)" }}
              />
            </Box>
            <Typography sx={{ fontWeight: 600, color: "white" }}>
              AI Помощник
            </Typography>
          </Stack>
        </Stack>

        <Tabs
          value={activeTab}
          onChange={(_, newValue) => {
            trackEvent(
              `live_intrw_ai_tab_${newValue === 0 ? "recent" : "history"}_clicked`,
              {
                session_id: "",
                from_tab: activeTab === 0 ? "latest" : "history",
              },
            );
            setActiveTab(newValue);
          }}
          variant="fullWidth"
          sx={{
            minHeight: 40,
            "& .MuiTabs-indicator": {
              backgroundColor: "var(--color-brand-primary)",
              height: 2,
            },
          }}
        >
          <Tab
            label="Последний"
            sx={{
              flex: 1,
              minHeight: 40,
              fontSize: "0.875rem",
              fontWeight: 500,
              textTransform: "none",
              color: "var(--color-text-muted)",
              "&.Mui-selected": {
                color: "var(--color-brand-primary)",
                backgroundColor: "var(--color-primary-05)",
              },
            }}
          />
          <Tab
            label="История"
            icon={<HistoryOutlined sx={{ fontSize: 16 }} />}
            iconPosition="start"
            sx={{
              flex: 1,
              minHeight: 40,
              fontSize: "0.875rem",
              fontWeight: 500,
              textTransform: "none",
              color: "var(--color-text-muted)",
              "&.Mui-selected": {
                color: "var(--color-brand-primary)",
                backgroundColor: "var(--color-primary-05)",
              },
            }}
          />
        </Tabs>
      </Box>

      {/* Контент */}
      <Box
        sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}
      >
        {allResponses.length === 0 ? (
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              p: 3,
            }}
          >
            <Stack alignItems="center" spacing={2}>
              <Box
                sx={{
                  width: 56,
                  height: 56,
                  backgroundColor: isWebSocketConnected
                    ? "var(--color-primary-15)"
                    : "var(--color-muted-bg-10)",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {isWebSocketConnecting ? (
                  <Box
                    sx={{
                      width: 24,
                      height: 24,
                      border: "2px solid var(--color-border-warning)",
                      borderTopColor: "var(--color-brand-primary)",
                      borderRadius: "50%",
                      animation: "spin 1s linear infinite",
                      "@keyframes spin": {
                        "0%": { transform: "rotate(0deg)" },
                        "100%": { transform: "rotate(360deg)" },
                      },
                    }}
                  />
                ) : (
                  <ChatBubbleOutline
                    sx={{
                      fontSize: 28,
                      color: isWebSocketConnected
                        ? "var(--color-brand-primary)"
                        : "white",
                    }}
                  />
                )}
              </Box>
              <Typography
                sx={{
                  color: "white",
                  fontSize: "0.875rem",
                  textAlign: "center",
                }}
              >
                {isWebSocketConnected
                  ? "Отправьте вопрос AI помощнику"
                  : isWebSocketConnecting
                    ? "Подключение к AI помощнику..."
                    : "Начните запись, чтобы получить доступ к чату с ИИ помощником"}
              </Typography>
            </Stack>
          </Box>
        ) : activeTab === 0 ? (
          /* Последний ответ */
          <Box
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
            }}
          >
            <Box
              sx={{
                px: 2,
                py: 1.5,
                backgroundColor: "var(--color-surface-ghost)",
                borderBottom: "1px solid var(--color-border-muted)",
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography
                  sx={{
                    fontSize: "0.875rem",
                    color: "var(--color-text-muted)",
                  }}
                >
                  {currentResponse?.timestamp.toLocaleTimeString("ru-RU", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Typography>
                <Chip
                  label="Последний"
                  size="small"
                  sx={{
                    backgroundColor: "var(--color-primary-15)",
                    color: "var(--color-brand-primary)",
                    fontSize: "0.75rem",
                    height: 24,
                  }}
                />
              </Stack>
            </Box>

            <Box sx={{ flex: 1, overflow: "auto", p: 2 }}>
              <Stack spacing={2}>
                {/* Вопрос */}
                <Box
                  sx={{
                    p: 2,
                    backgroundColor: "var(--color-muted-bg-10)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "8px",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--color-brand-primary)",
                      mb: 1,
                    }}
                  >
                    ВОПРОС:
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.875rem",
                      color: "var(--color-text-secondary)",
                    }}
                  >
                    {currentResponse?.question}
                  </Typography>
                </Box>

                {/* Ответ */}
                <Box
                  sx={{
                    p: 2,
                    backgroundColor: "var(--color-surface-ghost)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "8px",
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ mb: 2 }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: "var(--color-brand-primary)",
                        }}
                      >
                        ОТВЕТ AI:
                      </Typography>
                      {currentResponse?.hasDetailedPending && (
                        <Chip
                          label="думает..."
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.625rem",
                            backgroundColor: "var(--color-surface-warning)",
                            color: "var(--color-yellow-pulse)",
                          }}
                        />
                      )}
                    </Stack>

                    {hasDetailedContent && (
                      <Button
                        size="small"
                        onClick={() =>
                          currentResponse?.id &&
                          handleToggleResponseVersion(currentResponse.id)
                        }
                        sx={{
                          fontSize: "0.75rem",
                          textTransform: "none",
                          backgroundColor: "var(--color-brand-primary)",
                          color: "white",
                          "&:hover": {
                            backgroundColor: "var(--color-primary-80)",
                          },
                        }}
                      >
                        {currentResponse?.showingDetailed
                          ? "Быстрый ответ"
                          : "Детальный ответ"}
                      </Button>
                    )}
                  </Stack>

                  <Box
                    sx={{
                      fontSize: "0.875rem",
                      color: "var(--color-text-secondary)",
                      lineHeight: 1.6,
                      "& p": { my: 1 },
                      "& code": {
                        color: "var(--color-brand-primary)",
                        fontSize: "0.85em",
                      },
                      "& pre": {
                        p: 1.5,
                        backgroundColor: "var(--color-black-20)",
                        borderRadius: "6px",
                        overflow: "auto",
                      },
                      "& h1, & h2, & h3": { color: "white", mt: 2, mb: 1 },
                      "& ul, & ol": { pl: 3 },
                    }}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {shouldShowDetailed
                        ? detailedContent
                        : currentResponse?.response || ""}
                    </ReactMarkdown>
                  </Box>
                </Box>
              </Stack>
            </Box>
          </Box>
        ) : (
          /* История */
          <Box
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
            }}
          >
            <Box
              sx={{
                borderBottom: "1px solid var(--color-border-muted)",
                backgroundColor: "var(--color-surface-ghost)",
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                sx={{ p: 1, overflow: "auto", maxHeight: 96 }}
              >
                {allResponses.map((response, index) => (
                  <Button
                    key={response.id}
                    onClick={() => {
                      trackEvent("live_intrw_ai_history_item_clicked");
                      setSelectedResponseId(response.id);
                    }}
                    sx={{
                      flexShrink: 0,
                      minWidth: 200,
                      p: 1.5,
                      textAlign: "left",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      textTransform: "none",
                      backgroundColor:
                        selectedResponseId === response.id ||
                        (!selectedResponseId && index === 0)
                          ? "var(--color-purple-surface)"
                          : "var(--color-muted-bg-10)",
                      border:
                        selectedResponseId === response.id ||
                        (!selectedResponseId && index === 0)
                          ? "1px solid var(--color-purple-glow)"
                          : "1px solid var(--color-border-muted)",
                      "&:hover": {
                        backgroundColor: "var(--color-purple-surface-10)",
                      },
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: "0.75rem",
                        color: "var(--color-text-muted)",
                        mb: 0.5,
                      }}
                    >
                      {response.timestamp.toLocaleTimeString("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.875rem",
                        color: "var(--color-text-secondary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        lineHeight: 1.3,
                      }}
                    >
                      {response.question.length > 60
                        ? response.question.substring(0, 60) + "..."
                        : response.question}
                    </Typography>
                  </Button>
                ))}
              </Stack>
            </Box>

            <Box sx={{ flex: 1, overflow: "auto", p: 2 }}>
              <Stack spacing={2}>
                <Box
                  sx={{
                    p: 2,
                    backgroundColor: "var(--color-muted-bg-10)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "8px",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--color-brand-primary)",
                      mb: 1,
                    }}
                  >
                    ВОПРОС:
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.875rem",
                      color: "var(--color-text-secondary)",
                    }}
                  >
                    {currentResponse?.question}
                  </Typography>
                </Box>

                <Box
                  sx={{
                    p: 2,
                    backgroundColor: "var(--color-surface-ghost)",
                    border: "1px solid var(--color-border-muted)",
                    borderRadius: "8px",
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ mb: 2 }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: "var(--color-brand-primary)",
                        }}
                      >
                        ОТВЕТ AI:
                      </Typography>
                      {currentResponse?.isStreaming && (
                        <Chip
                          label="печатается..."
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.625rem",
                            backgroundColor: "var(--color-surface-success)",
                            color: "var(--color-success-green)",
                          }}
                        />
                      )}
                      {currentResponse?.hasDetailedPending && (
                        <Chip
                          label="думает..."
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.625rem",
                            backgroundColor: "var(--color-surface-warning)",
                            color: "var(--color-yellow-pulse)",
                          }}
                        />
                      )}
                    </Stack>

                    {hasDetailedContent && (
                      <Button
                        size="small"
                        onClick={() =>
                          currentResponse?.id &&
                          handleToggleResponseVersion(currentResponse.id)
                        }
                        sx={{
                          fontSize: "0.75rem",
                          textTransform: "none",
                          backgroundColor: "var(--color-brand-primary)",
                          color: "white",
                          "&:hover": {
                            backgroundColor: "var(--color-primary-80)",
                          },
                        }}
                      >
                        {currentResponse?.showingDetailed
                          ? "Быстрый ответ"
                          : "Детальный ответ"}
                      </Button>
                    )}
                  </Stack>

                  <Box
                    sx={{
                      fontSize: "0.875rem",
                      color: "var(--color-text-secondary)",
                      lineHeight: 1.6,
                      "& p": { my: 1 },
                      "& code": {
                        color: "var(--color-brand-primary)",
                        fontSize: "0.85em",
                      },
                      "& pre": {
                        p: 1.5,
                        backgroundColor: "var(--color-black-20)",
                        borderRadius: "6px",
                        overflow: "auto",
                      },
                      "& h1, & h2, & h3": { color: "white", mt: 2, mb: 1 },
                      "& ul, & ol": { pl: 3 },
                    }}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {shouldShowDetailed
                        ? detailedContent
                        : currentResponse?.response || ""}
                    </ReactMarkdown>
                  </Box>
                </Box>
              </Stack>
            </Box>
          </Box>
        )}
      </Box>

      {/* Поле ввода */}
      <Box sx={{ borderTop: "1px solid var(--color-border-muted)", p: 2 }}>
        {status && (
          <Typography
            sx={{
              fontSize: "0.75rem",
              color: "var(--color-text-muted)",
              mb: 1,
            }}
          >
            {status.message}
          </Typography>
        )}

        {pendingScreenshot && (
          <Box
            sx={{
              mb: 2,
              p: 1.5,
              backgroundColor: "var(--color-muted-bg-10)",
              border: "1px solid var(--color-border-muted)",
              borderRadius: "8px",
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="flex-start">
              <Box
                component="img"
                src={`data:image/png;base64,${pendingScreenshot}`}
                alt="Скриншот"
                sx={{
                  width: 64,
                  height: 64,
                  objectFit: "cover",
                  borderRadius: "6px",
                  border: "1px solid var(--color-border-muted)",
                }}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  sx={{
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    color: "var(--color-brand-primary)",
                  }}
                >
                  Готов к отправке:
                </Typography>
                <Typography
                  sx={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}
                >
                  Скриншот будет отправлен вместе с сообщением
                </Typography>
              </Box>
              <IconButton
                onClick={onClearScreenshot}
                size="small"
                sx={{ color: "var(--color-text-muted)" }}
              >
                <CloseOutlined sx={{ fontSize: 18 }} />
              </IconButton>
            </Stack>
          </Box>
        )}

        {!isWebSocketConnected && !isWebSocketConnecting ? (
          <TextField
            disabled
            fullWidth
            placeholder="Начните запись, чтобы получить доступ к чату с ИИ помощником"
            size="small"
            sx={{
              "& .MuiOutlinedInput-root": {
                backgroundColor: "var(--color-surface-ghost)",
                color: "white",
              },
              "& .MuiInputBase-input.Mui-disabled": {
                color: "white",
                WebkitTextFillColor: "white",
              },
            }}
          />
        ) : isWebSocketConnecting ? (
          <Stack direction="row" spacing={1}>
            <TextField
              disabled
              fullWidth
              placeholder="Подключение к AI помощнику..."
              size="small"
              sx={{
                "& .MuiOutlinedInput-root": {
                  backgroundColor: "var(--color-primary-05)",
                  borderColor: "var(--color-border-warning)",
                },
              }}
            />
            <Button disabled variant="contained" sx={{ minWidth: 48 }}>
              <Box
                sx={{
                  width: 16,
                  height: 16,
                  border: "2px solid var(--color-border-warning)",
                  borderTopColor: "var(--color-brand-primary)",
                  borderRadius: "50%",
                  animation: "spin 1s linear infinite",
                }}
              />
            </Button>
          </Stack>
        ) : (
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              value={customQuestion}
              onChange={(e) => {
                const value = e.target.value;
                const error = validateGPTQuestion(value);
                setQuestionError(error);
                if (!error) {
                  setCustomQuestion(value);
                }
              }}
              onPaste={handlePaste}
              onFocus={() => {
                trackEvent("live_intrw_ai_message_field_clicked", {
                  session_id: "",
                  field_name: "ai_message",
                });
              }}
              onKeyPress={(e) =>
                e.key === "Enter" && !e.shiftKey && handleSendCustomQuestion()
              }
              placeholder={
                pendingScreenshot
                  ? "Комментарий к скриншоту (необязательно)..."
                  : "Вопрос AI..."
              }
              disabled={loading}
              error={!!questionError}
              helperText={questionError}
              size="small"
              sx={{
                "& .MuiOutlinedInput-root": {
                  backgroundColor: "var(--color-brand-input)",
                  color: "white",
                  "&:hover": {
                    borderColor: "var(--color-brand-primary)",
                  },
                  "&.Mui-focused": {
                    borderColor: "var(--color-brand-primary)",
                  },
                },
              }}
              InputProps={{
                endAdornment: (
                  <IconButton
                    onClick={handleAttachClick}
                    disabled={loading}
                    size="small"
                  >
                    <AttachFileOutlined
                      sx={{ fontSize: 18, color: "var(--color-text-muted)" }}
                    />
                  </IconButton>
                ),
              }}
            />
            <Button
              onClick={handleSendCustomQuestion}
              disabled={
                (!customQuestion.trim() && !pendingScreenshot) || loading
              }
              variant="contained"
              sx={{
                minWidth: 48,
                backgroundColor: "var(--color-brand-primary)",
                "&:hover": {
                  backgroundColor: "var(--color-primary-80)",
                },
                "&:disabled": {
                  backgroundColor: "var(--color-slate-50)",
                  color: "var(--color-text-muted)",
                },
              }}
            >
              <SendOutlined sx={{ fontSize: 18 }} />
            </Button>
          </Stack>
        )}

        <input
          type="file"
          accept="image/png,image/jpeg,image/jpg"
          onChange={handleFileUpload}
          ref={fileInputRef}
          style={{ display: "none" }}
        />
      </Box>
    </Box>
  );
}
