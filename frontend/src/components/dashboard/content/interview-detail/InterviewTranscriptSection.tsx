/**
 * Секция транскрипта с табами (История интервью / AI Ассистент)
 */

import React, { useState, useEffect } from "react";
import {
  Box,
  Tabs,
  Tab,
  Typography,
  Stack,
  Modal as MuiModal,
  IconButton,
} from "@mui/material";
import {
  CloseOutlined,
  ImageOutlined,
  ChatBubbleOutline,
} from "@mui/icons-material";
import {
  type HistoryAnalysisResponse,
  type AIAssistantHistoryMessage,
} from "../../types/profile";
import { trackEvent } from "@/lib/analytics";
import MarkdownRenderer from "@/components/shared/MarkdownRenderer";

interface InterviewTranscriptSectionProps {
  historyData: HistoryAnalysisResponse | null;
  sessionId: string;
  onScrollTracking: (section: "history" | "ai" | "aiDialog") => void;
}

interface AiMessageWithContext {
  index: number;
  message: AIAssistantHistoryMessage;
  context: AIAssistantHistoryMessage[];
}

export function InterviewTranscriptSection({
  historyData,
  sessionId,
  onScrollTracking,
}: InterviewTranscriptSectionProps) {
  const [historyTab, setHistoryTab] = useState<"interview" | "ai">("interview");
  const [selectedAiMessage, setSelectedAiMessage] = useState<number | null>(
    null,
  );
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Получаем AI сообщения с их контекстом
  const getAiMessages = (): AiMessageWithContext[] => {
    if (!historyData?.ai_assistant_history) return [];

    const aiMessages: AiMessageWithContext[] = [];
    let currentContext: AIAssistantHistoryMessage[] = [];

    for (let i = 0; i < historyData.ai_assistant_history.length; i++) {
      const message = historyData.ai_assistant_history[i];

      if (message.message_type === "assistant") {
        aiMessages.push({
          index: i,
          message,
          context: [...currentContext],
        });
        currentContext = [];
      } else {
        currentContext.push(message);
      }
    }

    return aiMessages;
  };

  const aiMessages = getAiMessages();

  // Инициализируем первое AI сообщение при переключении на AI вкладку
  useEffect(() => {
    if (
      historyTab === "ai" &&
      aiMessages.length > 0 &&
      selectedAiMessage === null
    ) {
      setSelectedAiMessage(0);
    }
  }, [historyTab, aiMessages.length, selectedAiMessage]);

  const handleHistoryTabChange = (
    _event: React.SyntheticEvent,
    newValue: "interview" | "ai",
  ) => {
    if (newValue === "interview") {
      trackEvent("dash_past_interview_history_section_opened", {
        session_id: sessionId,
      });
    } else {
      trackEvent("dash_past_interview_ai_section_opened", {
        session_id: sessionId,
      });
    }
    setHistoryTab(newValue);
  };

  const handleAiQuestionClick = (index: number) => {
    trackEvent("dash_past_interview_ai_question_clicked", {
      session_id: sessionId,
    });
    setSelectedAiMessage(index);
  };

  const handleImageClick = (imageUrl: string) => {
    setSelectedImage(imageUrl);
    setShowImageModal(true);
  };

  const isImageContent = (content: string) => {
    return (
      content.includes("data:image/") ||
      /\.(jpg|jpeg|png|gif|webp)$/i.test(content)
    );
  };

  if (!historyData?.interview_history && !historyData?.ai_assistant_history) {
    return (
      <Box
        sx={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--color-text-muted)",
          backgroundColor: "var(--color-brand-bg)",
        }}
      >
        История переписки недоступна
      </Box>
    );
  }

  return (
    <Box
      sx={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--color-brand-bg)",
        overflow: "hidden",
      }}
    >
      {/* Табы истории */}
      <Tabs
        value={historyTab}
        onChange={handleHistoryTabChange}
        sx={{
          borderBottom: "1px solid var(--color-border-muted)",
          minHeight: 48,
          backgroundColor: "rgba(148, 163, 184, 0.03)",
          "& .MuiTabs-indicator": {
            backgroundColor: "var(--color-brand-primary)",
            height: 2,
          },
        }}
      >
        <Tab
          label="История интервью"
          value="interview"
          sx={{
            color: "var(--color-text-muted)",
            fontSize: "0.875rem",
            fontWeight: 500,
            textTransform: "none",
            minHeight: 48,
            minWidth: 140,
            px: 3,
            "&.Mui-selected": {
              color: "var(--color-brand-primary)",
              fontWeight: 600,
              backgroundColor: "rgba(250, 54, 0, 0.05)",
            },
            "&:hover": {
              color: "var(--foreground)",
              backgroundColor: "rgba(148, 163, 184, 0.05)",
            },
          }}
        />
        <Tab
          label="AI Ассистент"
          value="ai"
          sx={{
            color: "var(--color-text-muted)",
            fontSize: "0.875rem",
            fontWeight: 500,
            textTransform: "none",
            minHeight: 48,
            minWidth: 140,
            px: 3,
            "&.Mui-selected": {
              color: "var(--color-brand-primary)",
              fontWeight: 600,
              backgroundColor: "rgba(250, 54, 0, 0.05)",
            },
            "&:hover": {
              color: "var(--foreground)",
              backgroundColor: "rgba(148, 163, 184, 0.05)",
            },
          }}
        />
      </Tabs>

      {/* Контент вкладки История интервью */}
      {historyTab === "interview" && (
        <>
          <Box
            sx={{ p: 2.5, borderBottom: "1px solid rgba(148, 163, 184, 0.1)" }}
          >
            <Typography
              sx={{
                color: "var(--foreground)",
                fontWeight: 600,
                fontSize: "1rem",
                mb: 0.5,
              }}
            >
              История интервью
            </Typography>
            <Typography
              sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
            >
              Переписка между кандидатом и интервьюером
            </Typography>
          </Box>
          <Box
            sx={{
              flex: 1,
              overflowY: "auto",
              p: 2.5,
            }}
            onScroll={(e) => {
              const target = e.target as HTMLDivElement;
              if (target.scrollTop > 50) {
                onScrollTracking("history");
              }
            }}
          >
            <Stack spacing={2.5}>
              {historyData.interview_history?.map((message, index) => {
                const isCandidate =
                  message.message_type === "candidate_trans" ||
                  message.message_type === "candidate_transcription";

                return (
                  <Box
                    key={index}
                    sx={{
                      display: "flex",
                      justifyContent: isCandidate ? "flex-end" : "flex-start",
                    }}
                  >
                    <Box
                      sx={{
                        maxWidth: "80%",
                        borderRadius: "12px",
                        p: 2,
                        backgroundColor: isCandidate
                          ? "rgba(34, 211, 238, 0.1)"
                          : "rgba(148, 163, 184, 0.08)",
                        border: `1px solid ${isCandidate ? "rgba(34, 211, 238, 0.2)" : "rgba(148, 163, 184, 0.15)"}`,
                      }}
                    >
                      <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                        <Typography
                          sx={{
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            color: "var(--color-text-muted)",
                          }}
                        >
                          {isCandidate ? "Кандидат" : "Интервьюер"}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: "0.75rem",
                            color: "rgba(148, 163, 184, 0.6)",
                          }}
                        >
                          {new Date(message.timestamp).toLocaleTimeString(
                            "ru-RU",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </Typography>
                      </Stack>
                      <Typography
                        sx={{
                          fontSize: "0.875rem",
                          lineHeight: 1.6,
                          color: isCandidate ? "#a5f3fc" : "var(--foreground)",
                        }}
                      >
                        {message.content}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Stack>
          </Box>
        </>
      )}

      {/* Контент вкладки AI Ассистент */}
      {historyTab === "ai" && (
        <Box sx={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {/* Список AI сообщений */}
          <Box
            sx={{
              width: "50%",
              borderRight: "1px solid var(--color-border-muted)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Box
              sx={{
                p: 2.5,
                borderBottom: "1px solid rgba(148, 163, 184, 0.1)",
              }}
            >
              <Typography
                sx={{
                  color: "var(--foreground)",
                  fontWeight: 600,
                  fontSize: "1rem",
                  mb: 0.5,
                }}
              >
                Вопросы к AI
              </Typography>
              <Typography
                sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
              >
                Выберите сообщение для просмотра
              </Typography>
            </Box>
            <Box
              sx={{ flex: 1, overflowY: "auto" }}
              onScroll={(e) => {
                const target = e.target as HTMLDivElement;
                if (target.scrollTop > 50) {
                  onScrollTracking("ai");
                }
              }}
            >
              {aiMessages.length > 0 ? (
                aiMessages.map(({ index, message, context }, aiIndex) => (
                  <Box
                    key={index}
                    onClick={() => handleAiQuestionClick(aiIndex)}
                    sx={{
                      p: 2.5,
                      borderBottom: "1px solid rgba(148, 163, 184, 0.08)",
                      cursor: "pointer",
                      transition: "all 0.2s",
                      backgroundColor:
                        selectedAiMessage === aiIndex
                          ? "rgba(34, 211, 238, 0.08)"
                          : "transparent",
                      borderLeft:
                        selectedAiMessage === aiIndex
                          ? "2px solid var(--color-brand-primary)"
                          : "2px solid transparent",
                      "&:hover": {
                        backgroundColor: "rgba(148, 163, 184, 0.05)",
                      },
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      sx={{ mb: 1.5 }}
                    >
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          backgroundColor: "var(--color-brand-primary)",
                        }}
                      />
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          color: "var(--color-text-muted)",
                        }}
                      >
                        {new Date(message.timestamp).toLocaleTimeString(
                          "ru-RU",
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}
                      </Typography>
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: "0.875rem",
                        color: "var(--foreground)",
                        lineHeight: 1.5,
                        overflow: "hidden",
                        display: "-webkit-box",
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: "vertical",
                      }}
                    >
                      {context.length > 0
                        ? context[context.length - 1]?.content
                        : "Сообщение AI"}
                    </Typography>
                    {context.some((msg) => isImageContent(msg.content)) && (
                      <Stack
                        direction="row"
                        spacing={0.5}
                        alignItems="center"
                        sx={{ mt: 1.5 }}
                      >
                        <ImageOutlined
                          sx={{
                            fontSize: 14,
                            color: "var(--color-brand-primary)",
                          }}
                        />
                        <Typography
                          sx={{
                            fontSize: "0.75rem",
                            color: "var(--color-brand-primary)",
                          }}
                        >
                          Содержит изображения
                        </Typography>
                      </Stack>
                    )}
                  </Box>
                ))
              ) : (
                <Box sx={{ p: 6, textAlign: "center" }}>
                  <Box
                    sx={{
                      width: 48,
                      height: 48,
                      mx: "auto",
                      mb: 2,
                      borderRadius: "50%",
                      backgroundColor: "rgba(148, 163, 184, 0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ChatBubbleOutline
                      sx={{ fontSize: 24, color: "var(--color-text-muted)" }}
                    />
                  </Box>
                  <Typography
                    sx={{
                      fontSize: "0.875rem",
                      color: "var(--color-text-muted)",
                      mb: 0.5,
                    }}
                  >
                    Нет вопросов к AI
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      color: "rgba(148, 163, 184, 0.6)",
                    }}
                  >
                    В этом интервью не задавались вопросы AI-ассистенту
                  </Typography>
                </Box>
              )}
            </Box>
          </Box>

          {/* Детальный просмотр выбранного AI сообщения */}
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {selectedAiMessage !== null && aiMessages[selectedAiMessage] ? (
              <>
                <Box
                  sx={{
                    p: 2.5,
                    borderBottom: "1px solid rgba(148, 163, 184, 0.1)",
                  }}
                >
                  <Typography
                    sx={{
                      color: "var(--foreground)",
                      fontWeight: 600,
                      fontSize: "1rem",
                      mb: 0.5,
                    }}
                  >
                    Диалог с AI
                  </Typography>
                  <Typography
                    sx={{
                      color: "var(--color-text-muted)",
                      fontSize: "0.875rem",
                    }}
                  >
                    {new Date(
                      aiMessages[selectedAiMessage].message.timestamp,
                    ).toLocaleString("ru-RU")}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    flex: 1,
                    overflowY: "auto",
                    p: 2.5,
                  }}
                  onScroll={(e) => {
                    const target = e.target as HTMLDivElement;
                    if (target.scrollTop > 50) {
                      onScrollTracking("aiDialog");
                    }
                  }}
                >
                  <Stack spacing={2.5}>
                    {/* Контекст (сообщения пользователя) */}
                    {aiMessages[selectedAiMessage].context.map(
                      (contextMsg, idx) => (
                        <Box
                          key={idx}
                          sx={{ display: "flex", justifyContent: "flex-end" }}
                        >
                          <Box
                            sx={{
                              maxWidth: "80%",
                              backgroundColor: "rgba(148, 163, 184, 0.08)",
                              border: "1px solid rgba(148, 163, 184, 0.15)",
                              borderRadius: "12px",
                              p: 2,
                            }}
                          >
                            <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                              <Typography
                                sx={{
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                  color: "var(--color-text-muted)",
                                }}
                              >
                                {contextMsg.message_type === "user"
                                  ? "Пользователь"
                                  : "Ассистент"}
                              </Typography>
                              <Typography
                                sx={{
                                  fontSize: "0.75rem",
                                  color: "rgba(148, 163, 184, 0.6)",
                                }}
                              >
                                {new Date(
                                  contextMsg.timestamp,
                                ).toLocaleTimeString("ru-RU", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </Typography>
                            </Stack>
                            {isImageContent(contextMsg.content) ? (
                              <Box
                                component="img"
                                src={contextMsg.content}
                                alt="Отправленное изображение"
                                onClick={() =>
                                  handleImageClick(contextMsg.content)
                                }
                                sx={{
                                  maxWidth: "100%",
                                  height: "auto",
                                  borderRadius: "8px",
                                  cursor: "pointer",
                                  maxHeight: 200,
                                  "&:hover": {
                                    opacity: 0.8,
                                  },
                                }}
                              />
                            ) : (
                              <Typography
                                sx={{
                                  fontSize: "0.875rem",
                                  lineHeight: 1.6,
                                  color: "var(--foreground)",
                                }}
                              >
                                {contextMsg.content}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      ),
                    )}

                    {/* Ответ AI */}
                    <Box sx={{ display: "flex", justifyContent: "flex-start" }}>
                      <Box
                        sx={{
                          maxWidth: "80%",
                          backgroundColor: "rgba(74, 222, 128, 0.1)",
                          border: "1px solid rgba(74, 222, 128, 0.2)",
                          borderRadius: "12px",
                          p: 2,
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={1}
                          alignItems="center"
                          sx={{ mb: 1 }}
                        >
                          <Box
                            sx={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              backgroundColor: "#4ade80",
                            }}
                          />
                          <Typography
                            sx={{
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              color: "var(--color-text-muted)",
                            }}
                          >
                            AI Ассистент
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: "0.75rem",
                              color: "rgba(148, 163, 184, 0.6)",
                            }}
                          >
                            {new Date(
                              aiMessages[selectedAiMessage].message.timestamp,
                            ).toLocaleTimeString("ru-RU", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </Typography>
                        </Stack>
                        <Box
                          sx={{
                            fontSize: "0.875rem",
                            lineHeight: 1.6,
                            color: "var(--color-text-secondary)",
                          }}
                        >
                          <MarkdownRenderer
                            content={
                              aiMessages[selectedAiMessage].message.content
                            }
                            className="prose-sm max-w-none"
                          />
                        </Box>
                      </Box>
                    </Box>
                  </Stack>
                </Box>
              </>
            ) : (
              <Box
                sx={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Box sx={{ textAlign: "center" }}>
                  <Box
                    sx={{
                      width: 64,
                      height: 64,
                      mx: "auto",
                      mb: 2,
                      borderRadius: "50%",
                      backgroundColor: "rgba(148, 163, 184, 0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ChatBubbleOutline
                      sx={{ fontSize: 32, color: "var(--color-text-muted)" }}
                    />
                  </Box>
                  <Typography
                    sx={{
                      fontSize: "0.875rem",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    Выберите сообщение для просмотра диалога
                  </Typography>
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      )}

      {/* Модальное окно для полного просмотра изображения */}
      <MuiModal
        open={showImageModal}
        onClose={() => setShowImageModal(false)}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Box
          sx={{
            position: "relative",
            maxWidth: "90vw",
            maxHeight: "90vh",
            backgroundColor: "var(--color-brand-card)",
            borderRadius: "16px",
            p: 2,
            outline: "none",
          }}
        >
          {selectedImage && (
            <>
              <IconButton
                onClick={() => setShowImageModal(false)}
                sx={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  backgroundColor: "rgba(0, 0, 0, 0.5)",
                  color: "white",
                  "&:hover": {
                    backgroundColor: "rgba(0, 0, 0, 0.7)",
                  },
                }}
              >
                <CloseOutlined />
              </IconButton>
              <Box
                component="img"
                src={selectedImage}
                alt="Полный просмотр изображения"
                sx={{
                  maxWidth: "100%",
                  maxHeight: "85vh",
                  borderRadius: "12px",
                }}
              />
            </>
          )}
        </Box>
      </MuiModal>
    </Box>
  );
}
