"use client";

import React, { useState, useEffect, useCallback } from "react";

interface Transcription {
  id: string;
  text: string;
  timestamp: Date;
  isFinal: boolean;
  selected?: boolean;
  selectionOrder?: number;
}

interface TranscriptionPanelProps {
  transcriptions: Transcription[];
  onSendToGPT: (text: string) => void;
  restoredTranscriptions?: Array<{
    id: string;
    content: string;
    created_at: string;
  }>;
}

const TranscriptionPanel: React.FC<TranscriptionPanelProps> = ({
  transcriptions: initialTranscriptions,
  onSendToGPT,
  restoredTranscriptions = [],
}) => {
  const [transcriptions, setTranscriptions] = useState(initialTranscriptions);
  const [selectionCounter, setSelectionCounter] = useState(0);
  const [selectedText, setSelectedText] = useState("");
  const [showFloatingButton, setShowFloatingButton] = useState(false);
  const [gptLoading, setGptLoading] = useState(false);

  // Обрабатываем восстановленные транскрипции при загрузке компонента
  useEffect(() => {
    if (restoredTranscriptions.length > 0) {
      // Преобразуем восстановленные транскрипции в формат компонента
      const restoredItems: Transcription[] = restoredTranscriptions.map(
        (restored) => ({
          id: `restored-${restored.id}`,
          text: restored.content,
          timestamp: new Date(restored.created_at),
          isFinal: true, // Восстановленные транскрипции всегда финальные
          selected: false,
        }),
      );

      // Добавляем восстановленные транскрипции в начало списка
      // Сортировка уже выполнена в useSessionRestore (от новых к старым)
      setTranscriptions((prev) => {
        // Избегаем дублирования
        const existingIds = new Set(prev.map((t) => t.id));
        const newItems = restoredItems.filter(
          (item) => !existingIds.has(item.id),
        );

        // НЕ пересортируем - порядок уже правильный из useSessionRestore
        const newTranscriptions = [...newItems, ...prev];

        return newTranscriptions;
      });
    }
  }, [restoredTranscriptions]);

  // Обновляем локальное состояние при изменении пропсов, сохраняя выбор
  useEffect(() => {
    if (initialTranscriptions.length === 0) {
      return;
    }

    setTranscriptions((prevTranscriptions) => {
      const prevStateMap = new Map(prevTranscriptions.map((t) => [t.id, t]));
      const mergedMap = new Map<string, Transcription>();

      initialTranscriptions.forEach((newItem) => {
        const prevItem = prevStateMap.get(newItem.id);
        mergedMap.set(newItem.id, {
          ...newItem,
          selected: prevItem?.selected || false,
          selectionOrder: prevItem?.selectionOrder,
        });
      });

      prevTranscriptions.forEach((item) => {
        if (!mergedMap.has(item.id)) {
          mergedMap.set(item.id, item);
        }
      });

      return Array.from(mergedMap.values()).sort(
        (a, b) => b.timestamp.getTime() - a.timestamp.getTime(),
      );
    });
  }, [initialTranscriptions]);

  // Функция для переключения выбора транскрипции (точно как в оригинале)
  const toggleTranscriptionSelection = (messageId: string) => {
    setTranscriptions((prevTranscriptions) => {
      const targetMessage = prevTranscriptions.find(
        (msg) => msg.id === messageId,
      );

      let newCounter = selectionCounter;

      if (targetMessage?.selected) {
        // Убираем выбор - обновляем порядковые номера
        newCounter = selectionCounter - 1;
        setSelectionCounter(newCounter);

        return prevTranscriptions.map((msg) => {
          if (msg.id === messageId) {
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
        newCounter = selectionCounter + 1;
        setSelectionCounter(newCounter);

        return prevTranscriptions.map((msg) =>
          msg.id === messageId
            ? { ...msg, selected: true, selectionOrder: newCounter }
            : msg,
        );
      }
    });
  };

  // Функция обработки клика по карточке с проверкой выделения (точно как в оригинале)
  const handleCardClick = (messageId: string, e: React.MouseEvent) => {
    // Проверяем, есть ли выделенный текст
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      e.preventDefault();
      return; // Не активируем карточку, если есть выделенный текст
    }

    // Трекаем клик по транскрипции
    import("@/lib/analytics").then(({ trackEvent }) => {
      const msg = transcriptions.find((t) => t.id === messageId);
      if (msg && !msg.selected) {
        // Трекаем клик только при выборе (не при отмене)
        trackEvent("live_intrw_transcript_clicked", {
          session_id: "",
          transcript_id: messageId,
        });
      }
    });

    toggleTranscriptionSelection(messageId);

    // Трекаем множественный выбор
    const newSelectedCount =
      getSelectedMessages().length +
      (transcriptions.find((t) => t.id === messageId)?.selected ? -1 : 1);
    if (newSelectedCount > 1) {
      import("@/lib/analytics").then(({ trackEvent }) => {
        trackEvent("live_intrw_transcripts_multi_selected", {
          session_id: "",
          count: newSelectedCount,
        });
      });
    }
  };

  // Получить выбранные сообщения в порядке выбора
  const getSelectedMessages = () => {
    return transcriptions
      .filter((msg) => msg.selected && msg.selectionOrder)
      .sort((a, b) => (a.selectionOrder || 0) - (b.selectionOrder || 0));
  };

  // Получить последнее выбранное сообщение
  const getLastSelectedMessage = () => {
    const selectedMessages = getSelectedMessages();
    return selectedMessages.length > 0
      ? selectedMessages[selectedMessages.length - 1]
      : null;
  };

  // Отправка выбранных в GPT (множественная отправка)
  const sendSelectedToGPT = async () => {
    const selectedMessages = getSelectedMessages();
    if (selectedMessages.length === 0) return;

    // Трекаем отправку нескольких транскрипций
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_transcripts_send_to_ai_clicked", {
        session_id: "",
        count: selectedMessages.length,
      });
    });

    setGptLoading(true);
    try {
      const messageText = selectedMessages.map((msg) => msg.text).join("\n\n");
      await onSendToGPT(messageText);

      // Сбрасываем выбор после отправки
      setTranscriptions((prev) =>
        prev.map((msg) => ({
          ...msg,
          selected: false,
          selectionOrder: undefined,
        })),
      );
      setSelectionCounter(0);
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
        transcript_id: "", // ID недоступен в этом контексте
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

  // Функции для работы с выделением текста (точно как в оригинале)
  const [floatingButtonPosition, setFloatingButtonPosition] = useState({
    top: 0,
    left: 0,
  });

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
    <div
      className="bg-slate-800/85 border border-slate-600/60 rounded-lg shadow-xl flex flex-col h-full relative"
      data-transcription-panel
    >
      {/* Компактный заголовок с цветом AI помощника */}
      <div className="bg-gradient-to-r from-blue-600/15 via-blue-900/8 to-blue-600/15 rounded-t-lg">
        <div className="flex items-center justify-between p-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-600/30 rounded flex items-center justify-center">
              <svg
                className="w-4 h-4 text-blue-200"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-blue-100 font-semibold text-base">
                Транскрипции
              </h3>
            </div>
          </div>

          {/* Кнопка отправки выбранных */}
          {selectionCounter > 0 && (
            <button
              onClick={sendSelectedToGPT}
              disabled={gptLoading}
              className="flex items-center gap-2 px-3 py-2 bg-slate-600/40 hover:bg-slate-600/60 text-slate-200 rounded text-sm font-medium transition-all"
            >
              <svg
                className="w-3 h-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
              {gptLoading ? "..." : `AI (${selectionCounter})`}
            </button>
          )}
        </div>
      </div>

      {/* Список транскрипций - точно как карточки в оригинале */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col">
        {transcriptions.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg
                  className="w-8 h-8 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                  />
                </svg>
              </div>
              <p className="text-slate-300 text-base">
                Начните интервью чтобы увидеть
                <br />
                транскрипции речи собеседника
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {transcriptions.map((msg) => (
              <div key={msg.id} className="relative" data-message-card>
                {/* Расширенная вертикальная линия для выбранных элементов */}
                {msg.selected && (
                  <>
                    {/* Основная вертикальная линия */}
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500/80 rounded-r"></div>

                    {/* Дополнительная тонкая линия с эффектом */}
                    <div className="absolute left-1 top-0 bottom-0 w-0.5 bg-emerald-400/60 opacity-50 rounded-r"></div>

                    {/* Номер порядка в кружке слева */}
                    <div className="absolute -left-2 top-1/2 transform -translate-y-1/2 w-6 h-6 bg-emerald-500/80 text-white rounded-full flex items-center justify-center text-sm font-bold shadow-lg z-10">
                      {msg.selectionOrder}
                    </div>

                    {/* Соединительная линия к номеру */}
                    <div className="absolute left-1 top-1/2 w-1 h-0.5 bg-emerald-400/70 transform -translate-y-0.5"></div>
                  </>
                )}

                <div
                  onClick={(e) => handleCardClick(msg.id, e)}
                  className={`flex justify-between items-center rounded p-2 border cursor-pointer transition-all duration-300 ml-4 min-h-[50px] ${
                    msg.selected
                      ? "bg-slate-600/15 border-slate-500/60 shadow-lg ring-1 ring-slate-400/30"
                      : msg.isFinal
                        ? "bg-slate-700/50 border-slate-600 hover:bg-slate-700 hover:border-slate-500"
                        : "bg-yellow-900/20 border-yellow-700/50 hover:bg-yellow-900/30 hover:border-yellow-600/70"
                  } ${!msg.isFinal ? "animate-pulse" : ""}`}
                >
                  <div className="flex items-center flex-1">
                    {/* Индикатор выбора внутри карточки */}
                    <div
                      className={`w-4 h-4 rounded-full mr-2 border flex items-center justify-center transition-all ${
                        msg.selected
                          ? "bg-emerald-500/80 border-emerald-500/80"
                          : "border-slate-500 bg-slate-700 hover:border-emerald-400"
                      }`}
                    >
                      {msg.selected ? (
                        <svg
                          className="w-2 h-2 text-white"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      ) : (
                        <div className="w-1 h-1 rounded-full bg-slate-400"></div>
                      )}
                    </div>

                    <div className="flex-1">
                      {/* Временная метка с индикатором статуса */}
                      <div className="flex items-center justify-between text-sm text-slate-400 mb-2 font-medium">
                        <span>
                          {msg.timestamp.toLocaleTimeString("ru-RU", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </span>
                        {!msg.isFinal && (
                          <div className="flex items-center gap-1 text-yellow-400">
                            <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse"></div>
                            <span className="text-xs">распознается...</span>
                          </div>
                        )}
                      </div>

                      {/* Текст транскрипции с увеличенным шрифтом */}
                      <p
                        className={`text-base leading-relaxed select-text ${
                          msg.selected
                            ? "text-slate-50 font-medium"
                            : "text-slate-100"
                        }`}
                        data-message-text
                        onMouseDown={(e) => e.stopPropagation()}
                        onMouseUp={(e) => e.stopPropagation()}
                      >
                        {msg.text}
                      </p>
                    </div>
                  </div>

                  {/* Кнопка для отправки одного сообщения - показывается только когда нет выбранных карточек */}
                  {selectionCounter === 0 ? (
                    <button
                      className="ml-3 px-4 py-1.5 bg-slate-600/70 text-white text-sm font-medium rounded-full hover:bg-slate-500/80 transition-all shadow-sm hover:shadow-md"
                      onClick={(e) => {
                        e.stopPropagation();
                        sendSingleMessageToGPT(msg.text);
                      }}
                      disabled={gptLoading}
                    >
                      {gptLoading ? "..." : "AI"}
                    </button>
                  ) : (
                    /* Невидимая кнопка-заглушка для сохранения высоты карточки */
                    <div className="ml-3 px-4 py-1.5 text-sm rounded-full opacity-0 pointer-events-none">
                      AI
                    </div>
                  )}
                </div>

                {/* Плавающая кнопка GPT рядом с последней выбранной карточкой */}
                {msg.selected && getLastSelectedMessage()?.id === msg.id && (
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2 z-20">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        sendSelectedToGPT();
                      }}
                      disabled={gptLoading}
                      className={`
                      px-4 py-2 bg-slate-600/70 text-white rounded-full 
                      shadow-lg hover:shadow-xl transform transition-all duration-300 
                      hover:scale-110 cursor-pointer ring-1 ring-slate-400/40 text-sm
                      ${gptLoading ? "opacity-75 cursor-not-allowed" : "hover:bg-slate-500/80 hover:ring-slate-300/50"}
                    `}
                    >
                      {gptLoading ? "Отправляю..." : `AI (${selectionCounter})`}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Плавающая кнопка для отправки выделенного текста */}
      {showFloatingButton && selectedText && (
        <div
          className="absolute z-30 pointer-events-none"
          style={{
            top: `${floatingButtonPosition.top}px`,
            left: `${floatingButtonPosition.left}px`,
            transform: "translate(-50%, 0)", // центрируем по горизонтали
          }}
        >
          <button
            onClick={handleSendSelectedText}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-600/70 hover:bg-slate-500/80 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 text-sm font-medium pointer-events-auto border border-slate-400/40"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
            AI
          </button>
        </div>
      )}

      {/* Инструкции внизу */}
      <div className="border-t border-slate-600 p-3">
        <div className="text-sm text-slate-400 text-center">
          Кликните для выбора • Выделите текст для быстрой отправки
        </div>
      </div>
    </div>
  );
};

export default TranscriptionPanel;
