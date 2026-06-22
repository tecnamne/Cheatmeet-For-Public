"use client";

import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { processImageFile, getImageFromClipboard } from "@/utils/imageUtils";
import { createOptionalSecureTextSchema } from "@/lib/validations/auth";
import { trackEvent } from "@/lib/analytics";

// Простая валидация для GPT вопроса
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

interface GPTResponsePanelProps {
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

const GPTResponsePanel: React.FC<GPTResponsePanelProps> = ({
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
}) => {
  const [activeTab, setActiveTab] = useState<"latest" | "history">("latest");
  const [selectedResponseId, setSelectedResponseId] = useState<string>("");
  const [customQuestion, setCustomQuestion] = useState("");
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [allResponses, setAllResponses] = useState(responses);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Обрабатываем восстановленные сообщения чата при загрузке компонента
  useEffect(() => {
    if (restoredChatMessages.length > 0) {
      // Преобразуем восстановленные сообщения в формат GPTResponse
      // restoredChatMessages уже отсортированы от новых к старым в useSessionRestore
      const restoredResponses: GPTResponse[] = [];

      // Группируем сообщения в пары user→assistant
      const userMessages = restoredChatMessages.filter(
        (m) => m.message_type === "user",
      );
      const assistantMessages = restoredChatMessages.filter(
        (m) => m.message_type === "assistant",
      );

      // Создаем Map для быстрого поиска assistant ответа по временной близости
      userMessages.forEach((userMsg) => {
        // Ищем ближайший assistant ответ ПОСЛЕ этого user сообщения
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

      // Добавляем восстановленные ответы в начало списка (они уже в порядке от новых к старым)
      setAllResponses((prev) => {
        // Избегаем дублирования
        const existingIds = new Set(prev.map((r) => r.id));
        const newResponses = restoredResponses.filter(
          (response) => !existingIds.has(response.id),
        );
        return [...newResponses, ...prev];
      });
    }
  }, [restoredChatMessages]);

  // Обновляем allResponses при изменении текущих responses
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

  // Функция переключения между быстрым и детальным ответами
  const handleToggleResponseVersion = (responseId: string) => {
    // Локальное обновление для UI
    setAllResponses((prev) =>
      prev.map((response) => {
        if (
          response.id === responseId &&
          (response.detailedResponse || response.detailedStreamingText)
        ) {
          const newShowingDetailed = !response.showingDetailed;
          console.log("Response version toggled:", {
            responseId,
            showing_detailed: newShowingDetailed,
          });
          return {
            ...response,
            showingDetailed: newShowingDetailed,
          };
        }
        return response;
      }),
    );

    // Вызываем callback родительского компонента
    onToggleResponseVersion?.(responseId);
  };

  // Обработчик загрузки файла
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

    // Очищаем input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Обработчик вставки из буфера обмена в поле ввода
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

  // Функция для открытия диалога выбора файла
  const handleAttachClick = () => {
    // Трекаем клик по кнопке добавления медиа
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_ai_add_media_clicked", {
        session_id: "",
      });
    });

    fileInputRef.current?.click();
  };

  const getCurrentResponse = () => {
    if (allResponses.length === 0) return null;

    if (activeTab === "latest") {
      return allResponses[0];
    } else {
      return selectedResponseId
        ? allResponses.find((r) => r.id === selectedResponseId) ||
            allResponses[0]
        : allResponses[0];
    }
  };

  const handleSendCustomQuestion = () => {
    if ((!customQuestion.trim() && !pendingScreenshot) || loading) return;

    // Трекаем отправку сообщения AI
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_ai_send_clicked", {
        session_id: "", // sessionId недоступен в этом компоненте
        has_text: !!customQuestion.trim(),
        has_media: !!pendingScreenshot,
      });
    });

    onSendToGPT(
      customQuestion || "Получил эту задачу на интервью, помоги мне её решить",
    );
    setCustomQuestion("");
    if (onClearScreenshot) {
      onClearScreenshot();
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
    <div className="bg-slate-800/85 border border-slate-600/60 rounded-lg shadow-xl flex flex-col h-full">
      {/* Компактный заголовок */}
      <div className="bg-gradient-to-r from-blue-600/15 via-blue-900/8 to-blue-600/15 rounded-t-lg">
        <div className="flex items-center justify-between p-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-600/30 rounded flex items-center justify-center">
              <svg
                className="w-4 h-4 text-blue-200"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
              </svg>
            </div>
            <h3 className="text-blue-100 font-semibold text-base">
              AI Помощник
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-blue-300/70 text-sm">
              {allResponses.length} ответов
            </div>
          </div>
        </div>

        {/* Компактные вкладки */}
        <div className="flex">
          <button
            onClick={() => {
              // Трекаем переключение на вкладку "Последний"
              import("@/lib/analytics").then(({ trackEvent }) => {
                trackEvent("live_intrw_ai_tab_recent_clicked", {
                  session_id: "", // sessionId недоступен в этом компоненте
                  from_tab: activeTab,
                });
              });
              setActiveTab("latest");
            }}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "latest"
                ? "bg-gradient-to-r from-blue-600/15 via-blue-900/8 to-blue-600/15 text-blue-100 border-b-2 border-blue-300"
                : "text-blue-200/70 hover:text-blue-100 hover:bg-gradient-to-r hover:from-blue-600/10 hover:via-blue-900/5 hover:to-blue-600/10"
            }`}
          >
            Последний
          </button>
          <button
            onClick={() => {
              // Трекаем переключение на вкладку "История"
              import("@/lib/analytics").then(({ trackEvent }) => {
                trackEvent("live_intrw_ai_tab_history_clicked", {
                  session_id: "", // sessionId недоступен в этом компоненте
                  from_tab: activeTab,
                });
              });
              setActiveTab("history");
            }}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-all ${
              activeTab === "history"
                ? "bg-gradient-to-r from-blue-600/15 via-blue-900/8 to-blue-600/15 text-blue-100 border-b-2 border-blue-300"
                : "text-blue-200/70 hover:text-blue-100 hover:bg-gradient-to-r hover:from-blue-600/10 hover:via-blue-900/5 hover:to-blue-600/10"
            }`}
          >
            История
          </button>
        </div>
      </div>

      {/* Область контента */}
      <div className="flex-1 flex flex-col min-h-0">
        {allResponses.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="text-center">
              <div
                className={`w-12 h-12 ${isWebSocketConnected ? "bg-cyan-500/20" : isWebSocketConnecting ? "bg-cyan-500/10" : "bg-slate-600/20"} rounded-full flex items-center justify-center mx-auto mb-3`}
              >
                {isWebSocketConnected ? (
                  <svg
                    className="w-6 h-6 text-cyan-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                ) : isWebSocketConnecting ? (
                  <div className="w-5 h-5 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin"></div>
                ) : (
                  <svg
                    className="w-6 h-6 text-slate-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                )}
              </div>
              <p className="text-slate-400 text-sm">
                {isWebSocketConnected
                  ? "Отправьте вопрос AI помощнику"
                  : isWebSocketConnecting
                    ? "Подключение к AI помощнику..."
                    : "Начните запись, чтобы получить доступ к чату с ИИ помощником"}
              </p>
            </div>
          </div>
        ) : (
          <>
            {activeTab === "latest" ? (
              // Вкладка "Последний ответ"
              <div className="flex-1 flex flex-col min-h-0">
                {/* Компактная метаинформация */}
                <div className="px-3 py-2 bg-slate-700/50 border-b border-slate-600">
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>
                      {currentResponse?.timestamp.toLocaleTimeString("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="bg-cyan-500/20 text-cyan-400 px-2 py-1 rounded">
                      Последний
                    </span>
                  </div>
                </div>

                {/* Ответ */}
                <div className="flex-1 overflow-y-auto p-3">
                  <div className="space-y-3">
                    {/* Вопрос */}
                    <div className="bg-slate-700/50 rounded p-3 border border-slate-600">
                      <div className="text-sm text-cyan-400 font-medium mb-2">
                        ВОПРОС:
                      </div>
                      <div className="text-sm text-slate-300">
                        {currentResponse?.question}
                      </div>
                    </div>

                    {/* Ответ */}
                    <div className="bg-slate-700/30 rounded p-4 border border-slate-600">
                      <div className="text-sm text-cyan-400 font-medium mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <svg
                            className="w-4 h-4"
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                          </svg>
                          ОТВЕТ AI:
                          {/* Индикатор "думает" */}
                          {currentResponse?.hasDetailedPending && (
                            <div className="flex items-center gap-1 text-amber-400">
                              <div className="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></div>
                              <span className="text-xs">думает...</span>
                            </div>
                          )}
                        </div>

                        {/* Кнопка переключения версий */}
                        {hasDetailedContent && (
                          <button
                            onClick={() =>
                              currentResponse?.id &&
                              handleToggleResponseVersion(currentResponse.id)
                            }
                            className="px-3 py-1 text-xs bg-blue-600 hover:bg-blue-500 rounded transition-colors"
                          >
                            {(currentResponse?.showingDetailed ?? false)
                              ? "Быстрый ответ"
                              : "Детальный ответ"}
                          </button>
                        )}
                      </div>
                      <div className="prose prose-sm max-w-none text-sm text-slate-100 leading-relaxed [&>*]:text-slate-100 [&>h1]:text-slate-50 [&>h2]:text-slate-50 [&>h3]:text-slate-50 [&>strong]:text-slate-50 [&>em]:text-slate-200 [&>code]:text-cyan-300 [&>pre]:text-slate-100 [&>p]:leading-relaxed [&>li]:leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {shouldShowDetailed
                            ? detailedContent
                            : currentResponse?.response || ""}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              // Вкладка "История" - горизонтальные карточки как в оригинале
              <div className="flex-1 flex flex-col min-h-0">
                {/* Горизонтальный скролл с карточками истории */}
                <div className="border-b border-slate-600 bg-slate-700/30">
                  <div className="flex overflow-x-auto gap-2 p-2 max-h-24">
                    {allResponses.map((response, index) => (
                      <button
                        key={response.id}
                        onClick={() => {
                          // Трекинг: клик по элементу истории AI-ответов
                          trackEvent("live_intrw_ai_history_item_clicked");
                          setSelectedResponseId(response.id);
                        }}
                        className={`flex-shrink-0 p-3 rounded-lg border transition-all min-w-[200px] text-left ${
                          selectedResponseId === response.id ||
                          (!selectedResponseId && index === 0)
                            ? "bg-purple-500/20 border-purple-400 ring-1 ring-purple-300"
                            : "bg-slate-700/50 border-slate-600 hover:bg-purple-500/10 hover:border-purple-500"
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-1">
                          <div
                            className={`w-3 h-3 rounded-full ${
                              selectedResponseId === response.id ||
                              (!selectedResponseId && index === 0)
                                ? "bg-purple-400"
                                : "bg-slate-400"
                            }`}
                          ></div>
                          <span className="text-sm text-slate-300">
                            {response.timestamp.toLocaleTimeString("ru-RU", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <div className="text-sm text-slate-200 line-clamp-2 leading-tight">
                          {response.question.length > 60
                            ? response.question.substring(0, 60) + "..."
                            : response.question}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Просмотр выбранного ответа */}
                <div className="flex-1 overflow-y-auto p-3">
                  <div className="space-y-3">
                    {/* Вопрос */}
                    <div className="bg-slate-700/50 rounded p-3 border border-slate-600">
                      <div className="text-sm text-cyan-400 font-medium mb-2">
                        ВОПРОС:
                      </div>
                      <div className="text-sm text-slate-300">
                        {currentResponse?.question}
                      </div>
                    </div>

                    {/* Ответ */}
                    <div className="bg-slate-700/30 rounded p-4 border border-slate-600">
                      <div className="text-sm text-cyan-400 font-medium mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>ОТВЕТ AI:</span>
                          {currentResponse?.isStreaming && (
                            <div className="flex items-center gap-1 text-emerald-400">
                              <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></div>
                              <span className="text-xs">печатается...</span>
                            </div>
                          )}
                          {/* Индикатор "думает" */}
                          {currentResponse?.hasDetailedPending && (
                            <div className="flex items-center gap-1 text-amber-400">
                              <div className="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></div>
                              <span className="text-xs">думает...</span>
                            </div>
                          )}
                        </div>

                        {/* Кнопка переключения версий */}
                        {hasDetailedContent && (
                          <button
                            onClick={() =>
                              currentResponse?.id &&
                              handleToggleResponseVersion(currentResponse.id)
                            }
                            className="px-3 py-1 text-xs bg-blue-600 hover:bg-blue-500 rounded transition-colors"
                          >
                            {(currentResponse?.showingDetailed ?? false)
                              ? "Быстрый ответ"
                              : "Детальный ответ"}
                          </button>
                        )}
                      </div>
                      <div className="prose prose-sm max-w-none text-sm text-slate-100 leading-relaxed [&>*]:text-slate-100 [&>h1]:text-slate-50 [&>h2]:text-slate-50 [&>h3]:text-slate-50 [&>strong]:text-slate-50 [&>em]:text-slate-200 [&>code]:text-cyan-300 [&>pre]:text-slate-100 [&>p]:leading-relaxed [&>li]:leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {shouldShowDetailed
                            ? detailedContent
                            : currentResponse?.response || ""}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Компактное поле для нового вопроса */}
      <div className="border-t border-slate-600 p-3">
        {/* Статус AI */}
        {status && (
          <div className="mb-2 flex items-center gap-1 text-xs">
            <div className="w-1 h-1 bg-slate-500 rounded-full"></div>
            <span className="text-slate-500">{status.message}</span>
          </div>
        )}

        {/* Превью скриншота */}
        {pendingScreenshot && (
          <div className="mb-3 p-3 bg-slate-700/50 rounded-lg border border-slate-600">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:image/png;base64,${pendingScreenshot}`}
                  alt="Скриншот для отправки"
                  className="w-16 h-16 object-cover rounded border border-slate-500"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-cyan-400 font-medium mb-1">
                  Готов к отправке:
                </div>
                <div className="text-xs text-slate-300">
                  Скриншот будет отправлен вместе с сообщением
                </div>
              </div>
              <button
                onClick={onClearScreenshot}
                className="flex-shrink-0 p-1 hover:bg-slate-600 rounded transition-colors"
                title="Удалить скриншот"
              >
                <svg
                  className="w-4 h-4 text-slate-400 hover:text-red-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}

        {!isWebSocketConnected && !isWebSocketConnecting ? (
          // Блокирующий интерфейс когда WebSocket не подключен и не подключается
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                value=""
                onChange={() => {}} // Пустая функция для контролируемого инпута
                placeholder="Начните запись, чтобы получить доступ к чату с ИИ помощником"
                disabled={true}
                className="w-full px-3 py-2 pr-10 text-sm bg-slate-700/50 border border-slate-600/50 rounded text-slate-500 placeholder-slate-500 cursor-not-allowed"
              />

              {/* Заблокированная кнопка прикрепления изображения */}
              <button
                disabled={true}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-slate-500 cursor-not-allowed opacity-50"
                title="Недоступно - начните запись"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                  />
                </svg>
              </button>
            </div>

            <button
              disabled={true}
              className="px-4 py-2 rounded text-sm font-medium bg-slate-600/50 text-slate-500 cursor-not-allowed opacity-50"
              title="Недоступно - начните запись"
            >
              →
            </button>
          </div>
        ) : isWebSocketConnecting ? (
          // Интерфейс "подключается" когда WebSocket в процессе подключения
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                value=""
                onChange={() => {}} // Пустая функция для контролируемого инпута
                placeholder="Подключение к AI помощнику..."
                disabled={true}
                className="w-full px-3 py-2 pr-10 text-sm bg-slate-700/70 border border-cyan-500/30 rounded text-slate-400 placeholder-slate-400 cursor-wait"
              />

              {/* Лоадер в поле ввода */}
              <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin"></div>
              </div>
            </div>

            <button
              disabled={true}
              className="px-4 py-2 rounded text-sm font-medium bg-cyan-600/30 text-cyan-400 cursor-wait flex items-center gap-2"
              title="Подключается..."
            >
              <div className="w-3 h-3 border-2 border-cyan-400/50 border-t-cyan-400 rounded-full animate-spin"></div>
            </button>
          </div>
        ) : (
          // Обычный интерфейс когда WebSocket подключен
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => {
                  const value = e.target.value;
                  const error = validateGPTQuestion(value);
                  setQuestionError(error);
                  if (!error) {
                    setCustomQuestion(value);
                  }
                }}
                onFocus={() => {
                  // Трекаем фокус в поле ввода AI
                  import("@/lib/analytics").then(({ trackEvent }) => {
                    trackEvent("live_intrw_ai_message_field_clicked", {
                      session_id: "",
                      field_name: "ai_message",
                    });
                  });
                }}
                onKeyPress={(e) =>
                  e.key === "Enter" && handleSendCustomQuestion()
                }
                onPaste={handlePaste}
                placeholder={
                  pendingScreenshot
                    ? "Комментарий к скриншоту (необязательно)..."
                    : "Вопрос AI..."
                }
                disabled={loading}
                className={`w-full px-3 py-2 pr-10 text-sm bg-slate-700 border rounded text-white placeholder-slate-400 focus:outline-none focus:ring-1 ${
                  questionError
                    ? "border-red-500 focus:ring-red-500"
                    : "border-slate-600 focus:ring-cyan-500"
                }`}
              />
              {questionError && (
                <div className="absolute top-full left-0 mt-1 text-xs text-red-400">
                  {questionError}
                </div>
              )}

              {/* Кнопка прикрепления изображения */}
              <button
                onClick={handleAttachClick}
                disabled={loading}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-slate-400 hover:text-cyan-400 transition-colors disabled:opacity-50"
                title="Прикрепить изображение (PNG, JPG)"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                  />
                </svg>
              </button>
            </div>

            <button
              onClick={handleSendCustomQuestion}
              disabled={
                (!customQuestion.trim() && !pendingScreenshot) || loading
              }
              className={`px-4 py-2 rounded text-sm font-medium transition-all ${
                (!customQuestion.trim() && !pendingScreenshot) || loading
                  ? "bg-slate-600 text-slate-400 cursor-not-allowed"
                  : "bg-cyan-600 hover:bg-cyan-500 text-white"
              }`}
            >
              {loading ? "..." : "→"}
            </button>
          </div>
        )}

        {/* Скрытое поле для загрузки файлов */}
        <input
          type="file"
          accept="image/png,image/jpeg,image/jpg"
          onChange={handleFileUpload}
          ref={fileInputRef}
          className="hidden"
        />
      </div>
    </div>
  );
};

export default GPTResponsePanel;
