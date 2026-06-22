import React, { useState, useEffect } from "react";
import {
  type InterviewSession,
  type HistoryAnalysisResponse,
} from "../types/profile";
import { AppDialog } from "@/components/modals";
import { trackEvent } from "@/lib/analytics";
import MarkdownRenderer from "@/components/shared/MarkdownRenderer";

interface InterviewDetailViewProps {
  session: InterviewSession;
  historyData: HistoryAnalysisResponse | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
}

/**
 * Детальный просмотр интервью - контейнер для транскрипта и боковой панели с аналитикой/чатом
 */
const InterviewDetailView: React.FC<InterviewDetailViewProps> = ({
  session,
  historyData,
  isLoading,
  error,
  onClose,
}) => {
  // Трекинг: просмотр детальной страницы прошлого интервью
  useEffect(() => {
    if (session && !error) {
      trackEvent("dash_past_interview_detail_viewed", {
        session_id: session.id,
      });
    } else if (error) {
      trackEvent("dash_past_interview_detail_open_failed", {
        session_id: session?.id || "unknown",
      });
    }
  }, [session, error]);

  // Отладочный лог для проверки структуры данных
  useEffect(() => {
    if (historyData) {
      console.log("📊 Полученные данные истории:", {
        interview_history_count: historyData.interview_history?.length || 0,
        ai_assistant_history_count:
          historyData.ai_assistant_history?.length || 0,
        interview_sample: historyData.interview_history?.slice(0, 3),
        ai_sample: historyData.ai_assistant_history?.slice(0, 2),
      });
    }
  }, [historyData]);

  const [activeTab, setActiveTab] = useState<"analytics" | "improvements">(
    "analytics",
  );
  const [historyTab, setHistoryTab] = useState<"interview" | "ai">("interview");
  const [selectedAiMessage, setSelectedAiMessage] = useState<number | null>(
    null,
  );
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Флаги для предотвращения множественных отправок scroll событий
  const [scrollTracked, setScrollTracked] = useState({
    stats: false,
    improve: false,
    history: false,
    ai: false,
    aiDialog: false,
  });

  // Трекинг: скролл секций
  const handleScrollTracking = (
    sectionName: "stats" | "improve" | "history" | "ai" | "aiDialog",
  ) => {
    if (!scrollTracked[sectionName]) {
      // Отправляем соответствующее событие
      if (sectionName === "stats") {
        trackEvent("dash_past_interview_stats_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "improve") {
        trackEvent("dash_past_interview_improve_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "history") {
        trackEvent("dash_past_interview_history_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "ai") {
        trackEvent("dash_past_interview_ai_section_scrolled", {
          session_id: session.id,
        });
      } else if (sectionName === "aiDialog") {
        trackEvent("dash_past_interview_ai_dialog_scrolled", {
          session_id: session.id,
        });
      }

      setScrollTracked((prev) => ({ ...prev, [sectionName]: true }));
    }
  };

  // Трекинг: смена табов аналитики
  const handleTabChange = (tab: "analytics" | "improvements") => {
    if (tab === "analytics") {
      trackEvent("dash_past_interview_stats_section_opened", {
        session_id: session.id,
      });
    } else {
      trackEvent("dash_past_interview_improve_section_opened", {
        session_id: session.id,
      });
    }
    setActiveTab(tab);
  };

  // Трекинг: смена табов истории
  const handleHistoryTabChange = (tab: "interview" | "ai") => {
    if (tab === "interview") {
      trackEvent("dash_past_interview_history_section_opened", {
        session_id: session.id,
      });
    } else {
      trackEvent("dash_past_interview_ai_section_opened", {
        session_id: session.id,
      });
    }
    setHistoryTab(tab);
  };

  // Получаем AI сообщения с их контекстом
  const getAiMessages = () => {
    if (!historyData?.ai_assistant_history) return [];

    const aiMessages = [];
    let currentContext = [];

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

  // Инициализируем первое AI сообщение при переключении на AI вкладку
  const aiMessages = getAiMessages();
  useEffect(() => {
    if (
      historyTab === "ai" &&
      aiMessages.length > 0 &&
      selectedAiMessage === null
    ) {
      setSelectedAiMessage(0);
    }
  }, [historyTab, aiMessages.length, selectedAiMessage]);

  // Обработка клика по AI вопросу
  const handleAiQuestionClick = (index: number) => {
    // Трекинг: клик по AI вопросу в истории
    trackEvent("dash_past_interview_ai_question_clicked", {
      session_id: session.id,
    });
    setSelectedAiMessage(index);
  };

  // Обработка закрытия детального просмотра
  const handleClose = () => {
    // Трекинг: закрытие детального просмотра
    trackEvent("dash_past_interview_detail_closed", {
      session_id: session.id,
    });
    onClose();
  };

  // Обработка клика по изображению
  const handleImageClick = (imageUrl: string) => {
    setSelectedImage(imageUrl);
    setShowImageModal(true);
  };

  // Проверка, является ли контент изображением
  const isImageContent = (content: string) => {
    return (
      content.includes("data:image/") ||
      /\.(jpg|jpeg|png|gif|webp)$/i.test(content)
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-slate-800 rounded-xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-white">
            Загрузка данных...
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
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
        <div className="flex-1 flex items-center justify-center">
          <div className="custom-loader"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-full bg-slate-800 rounded-xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-white">Ошибка загрузки</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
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
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-red-500/20 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-red-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-slate-300 text-lg font-medium mb-2">
              Не удалось загрузить данные
            </h3>
            <p className="text-slate-500 text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(110vh-8rem)] bg-slate-800 rounded-xl">
      {/* Заголовок с информацией о сессии и кнопкой закрытия */}
      <div className="flex justify-between items-center p-4 border-b border-slate-700">
        <div>
          <h2 className="text-xl font-semibold text-white">
            {session.position}
          </h2>
          <p className="text-slate-400 text-sm">
            {session.createdAt.toLocaleDateString("ru-RU")}
            {session.duration && ` · ${session.duration} мин`}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {/* Кнопка закрытия */}
          <button
            onClick={handleClose}
            className="text-slate-400 hover:text-white transition-colors"
            aria-label="Закрыть детальный просмотр"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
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

      {/* Основной контент - разделен на две колонки: боковая панель и транскрипт */}
      <div className="flex flex-1 overflow-hidden h-[calc(100vh-12rem)]">
        {/* Боковая панель с вкладками */}
        <div className="w-1/3 border-r border-slate-700 flex flex-col">
          {/* Вкладки */}
          <div className="flex border-b border-slate-700">
            <button
              onClick={() => handleTabChange("analytics")}
              className={`flex-1 py-3 px-4 text-center transition-colors ${
                activeTab === "analytics"
                  ? "text-cyan-400 border-b-2 border-cyan-400"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Статистика
            </button>
            <button
              onClick={() => handleTabChange("improvements")}
              className={`flex-1 py-3 px-4 text-center transition-colors ${
                activeTab === "improvements"
                  ? "text-cyan-400 border-b-2 border-cyan-400"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Что улучшить
            </button>
          </div>

          {/* Контент активной вкладки */}
          <div
            className="flex-1 overflow-y-auto p-4 max-h-[calc(110vh-10rem)]"
            onScroll={(e) => {
              const target = e.target as HTMLDivElement;
              if (target.scrollTop > 50) {
                if (activeTab === "analytics") {
                  handleScrollTracking("stats");
                } else if (activeTab === "improvements") {
                  handleScrollTracking("improve");
                }
              }
            }}
          >
            {activeTab === "analytics" && historyData?.analysis ? (
              <div className="space-y-6">
                {/* Общие показатели */}
                <div className="bg-slate-700/50 rounded-lg p-4">
                  <h4 className="text-white font-medium mb-4">
                    Общие показатели
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-cyan-400">
                        {historyData.analysis.overall_score}%
                      </div>
                      <div className="text-slate-400 text-sm">Общий балл</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-400">
                        {historyData.analysis.correct_answers}/
                        {historyData.analysis.total_questions}
                      </div>
                      <div className="text-slate-400 text-sm">
                        Правильных ответов
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-400">
                        {historyData.analysis.technical_skills_score}%
                      </div>
                      <div className="text-slate-400 text-sm">
                        Технические навыки
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-400">
                        {historyData.analysis.personal_skills_score}%
                      </div>
                      <div className="text-slate-400 text-sm">
                        Личные качества
                      </div>
                    </div>
                  </div>
                </div>

                {/* Качество ответов */}
                <div className="bg-slate-700/50 rounded-lg p-4">
                  <h4 className="text-white font-medium mb-4">
                    Качество ответов
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-slate-300 text-sm">
                          Конкретность
                        </span>
                        <span className="text-cyan-400 font-medium">
                          {historyData.analysis.quality_concrete.score}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-600 rounded-full h-2">
                        <div
                          className="bg-cyan-400 h-2 rounded-full"
                          style={{
                            width: `${historyData.analysis.quality_concrete.score}%`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {historyData.analysis.quality_concrete.reason}
                      </p>
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-slate-300 text-sm">Полнота</span>
                        <span className="text-green-400 font-medium">
                          {historyData.analysis.quality_completeness.score}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-600 rounded-full h-2">
                        <div
                          className="bg-green-400 h-2 rounded-full"
                          style={{
                            width: `${historyData.analysis.quality_completeness.score}%`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {historyData.analysis.quality_completeness.reason}
                      </p>
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-slate-300 text-sm">
                          Релевантность
                        </span>
                        <span className="text-blue-400 font-medium">
                          {historyData.analysis.quality_relevance.score}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-600 rounded-full h-2">
                        <div
                          className="bg-blue-400 h-2 rounded-full"
                          style={{
                            width: `${historyData.analysis.quality_relevance.score}%`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {historyData.analysis.quality_relevance.reason}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === "improvements" && historyData?.analysis ? (
              <div className="space-y-6">
                {/* Ошибки */}
                {historyData.analysis.errors &&
                  historyData.analysis.errors.length > 0 && (
                    <div>
                      <h4 className="text-red-400 font-medium mb-3 flex items-center">
                        <svg
                          className="w-4 h-4 mr-2"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Основные ошибки
                      </h4>
                      <div className="space-y-2">
                        {historyData.analysis.errors.map((error, index) => (
                          <div
                            key={index}
                            className="bg-red-500/10 border border-red-500/20 rounded-lg p-3"
                          >
                            <p className="text-red-300 text-sm">{error.text}</p>
                            <p className="text-red-400/70 text-xs mt-1">
                              {error.reason}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Рекомендации */}
                {historyData.analysis.tips &&
                  historyData.analysis.tips.length > 0 && (
                    <div>
                      <h4 className="text-yellow-400 font-medium mb-3 flex items-center">
                        <svg
                          className="w-4 h-4 mr-2"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Рекомендации
                      </h4>
                      <div className="space-y-2">
                        {historyData.analysis.tips.map((tip, index) => (
                          <div
                            key={index}
                            className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3"
                          >
                            <p className="text-yellow-300 text-sm">
                              {tip.text}
                            </p>
                            <p className="text-yellow-400/70 text-xs mt-1">
                              {tip.reason}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Сильные стороны */}
                {historyData.analysis.strengths &&
                  historyData.analysis.strengths.length > 0 && (
                    <div>
                      <h4 className="text-green-400 font-medium mb-3 flex items-center">
                        <svg
                          className="w-4 h-4 mr-2"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Сильные стороны
                      </h4>
                      <div className="space-y-2">
                        {historyData.analysis.strengths.map(
                          (strength, index) => (
                            <div
                              key={index}
                              className="bg-green-500/10 border border-green-500/20 rounded-lg p-3"
                            >
                              <p className="text-green-300 text-sm">
                                {strength.text}
                              </p>
                              <p className="text-green-400/70 text-xs mt-1">
                                {strength.reason}
                              </p>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div className="text-center py-10 text-slate-400">
                Данные недоступны
              </div>
            )}
          </div>
        </div>

        {/* История переписки интервью */}
        <div className="flex-1 overflow-hidden h-[calc(100vh-8rem)]">
          {historyData?.interview_history ||
          historyData?.ai_assistant_history ? (
            <div className="h-full flex flex-col bg-slate-900 rounded-r-xl">
              {/* Вкладки истории */}
              <div className="border-b border-slate-700">
                <div className="flex">
                  <button
                    onClick={() => handleHistoryTabChange("interview")}
                    className={`flex-1 py-3 px-4 text-center transition-colors ${
                      historyTab === "interview"
                        ? "text-cyan-400 border-b-2 border-cyan-400 bg-slate-800/50"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    История интервью
                  </button>
                  <button
                    onClick={() => handleHistoryTabChange("ai")}
                    className={`flex-1 py-3 px-4 text-center transition-colors ${
                      historyTab === "ai"
                        ? "text-cyan-400 border-b-2 border-cyan-400 bg-slate-800/50"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    AI Ассистент
                  </button>
                </div>
              </div>

              {/* Контент вкладки История интервью */}
              {historyTab === "interview" && (
                <>
                  <div className="p-4 border-b border-slate-700/50">
                    <h3 className="text-white font-medium">История интервью</h3>
                    <p className="text-slate-400 text-sm">
                      Переписка между кандидатом и интервьюером
                    </p>
                  </div>
                  <div
                    className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[calc(110vh-10rem)]"
                    onScroll={(e) => {
                      const target = e.target as HTMLDivElement;
                      if (target.scrollTop > 50) {
                        handleScrollTracking("history");
                      }
                    }}
                  >
                    {historyData.interview_history.map((message, index) => {
                      // Backend возвращает 'candidate_trans' (сокращенное), а не 'candidate_transcription'
                      const isCandidate =
                        message.message_type === "candidate_trans" ||
                        message.message_type === "candidate_transcription";

                      // Отладочный лог для проверки типов сообщений
                      console.log("🔍 Сообщение:", {
                        index,
                        message_type: message.message_type,
                        isCandidate,
                        content_preview:
                          message.content.substring(0, 50) + "...",
                      });

                      return (
                        <div
                          key={index}
                          className={`flex ${
                            isCandidate ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[80%] rounded-lg p-3 ${
                              isCandidate
                                ? "bg-cyan-500/20 text-cyan-100 ml-4"
                                : "bg-slate-700 text-slate-200 mr-4"
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-medium text-slate-400">
                                {isCandidate ? "Кандидат" : "Интервьюер"}
                              </span>
                              <span className="text-xs text-slate-500">
                                {new Date(message.timestamp).toLocaleTimeString(
                                  "ru-RU",
                                  {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              </span>
                            </div>
                            <p className="text-sm leading-relaxed">
                              {message.content}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Контент вкладки AI Ассистент */}
              {historyTab === "ai" && (
                <div className="flex-1 flex overflow-hidden">
                  {/* Список AI сообщений */}
                  <div className="w-1/2 border-r border-slate-700 flex flex-col">
                    <div className="p-4 border-b border-slate-700/50">
                      <h3 className="text-white font-medium">Вопросы к AI</h3>
                      <p className="text-slate-400 text-sm">
                        Выберите сообщение для просмотра
                      </p>
                    </div>
                    <div
                      className="flex-1 overflow-y-auto"
                      onScroll={(e) => {
                        const target = e.target as HTMLDivElement;
                        if (target.scrollTop > 50) {
                          handleScrollTracking("ai");
                        }
                      }}
                    >
                      {aiMessages.length > 0 ? (
                        aiMessages.map(
                          ({ index, message, context }, aiIndex) => (
                            <div
                              key={index}
                              onClick={() => handleAiQuestionClick(aiIndex)}
                              className={`p-4 border-b border-slate-700/30 cursor-pointer transition-colors ${
                                selectedAiMessage === aiIndex
                                  ? "bg-cyan-500/10 border-l-2 border-l-cyan-400"
                                  : "hover:bg-slate-800/50"
                              }`}
                            >
                              <div className="flex items-center gap-2 mb-2">
                                <div className="w-2 h-2 bg-cyan-400 rounded-full"></div>
                                <span className="text-xs text-slate-400">
                                  {new Date(
                                    message.timestamp,
                                  ).toLocaleTimeString("ru-RU", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                              <p
                                className="text-sm text-slate-300 leading-relaxed overflow-hidden"
                                style={{
                                  display: "-webkit-box",
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: "vertical" as const,
                                }}
                              >
                                {context.length > 0
                                  ? context[context.length - 1]?.content
                                  : "Сообщение AI"}
                              </p>
                              {context.some((msg) =>
                                isImageContent(msg.content),
                              ) && (
                                <div className="flex items-center gap-1 mt-2 text-xs text-cyan-400">
                                  <svg
                                    className="w-3 h-3"
                                    fill="currentColor"
                                    viewBox="0 0 20 20"
                                  >
                                    <path
                                      fillRule="evenodd"
                                      d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
                                      clipRule="evenodd"
                                    />
                                  </svg>
                                  Содержит изображения
                                </div>
                              )}
                            </div>
                          ),
                        )
                      ) : (
                        <div className="p-8 text-center text-slate-400">
                          <div className="w-12 h-12 mx-auto mb-3 bg-slate-700 rounded-full flex items-center justify-center">
                            <svg
                              className="w-6 h-6"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                              />
                            </svg>
                          </div>
                          <p className="text-sm">Нет вопросов к AI</p>
                          <p className="text-xs text-slate-500 mt-1">
                            В этом интервью не задавались вопросы AI-ассистенту
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Детальный просмотр выбранного AI сообщения */}
                  <div className="flex-1 flex flex-col">
                    {selectedAiMessage !== null &&
                    aiMessages[selectedAiMessage] ? (
                      <>
                        <div className="p-4 border-b border-slate-700/50">
                          <h3 className="text-white font-medium">
                            Диалог с AI
                          </h3>
                          <p className="text-slate-400 text-sm">
                            {new Date(
                              aiMessages[selectedAiMessage].message.timestamp,
                            ).toLocaleString("ru-RU")}
                          </p>
                        </div>
                        <div
                          className="flex-1 overflow-y-auto p-4 space-y-4"
                          onScroll={(e) => {
                            const target = e.target as HTMLDivElement;
                            if (target.scrollTop > 50) {
                              handleScrollTracking("aiDialog");
                            }
                          }}
                        >
                          {/* Контекст (сообщения пользователя) */}
                          {aiMessages[selectedAiMessage].context.map(
                            (contextMsg, idx) => (
                              <div key={idx} className="flex justify-end">
                                <div className="max-w-[80%] bg-slate-700 text-slate-200 rounded-lg p-3 ml-4">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="text-xs font-medium text-slate-400">
                                      {contextMsg.message_type === "user"
                                        ? "Пользователь"
                                        : "Ассистент"}
                                    </span>
                                    <span className="text-xs text-slate-500">
                                      {new Date(
                                        contextMsg.timestamp,
                                      ).toLocaleTimeString("ru-RU", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                    </span>
                                  </div>
                                  {isImageContent(contextMsg.content) ? (
                                    <div className="space-y-2">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={contextMsg.content}
                                        alt="Отправленное изображение"
                                        className="max-w-full h-auto rounded cursor-pointer hover:opacity-80 transition-opacity"
                                        style={{ maxHeight: "200px" }}
                                        onClick={() =>
                                          handleImageClick(contextMsg.content)
                                        }
                                      />
                                    </div>
                                  ) : (
                                    <p className="text-sm leading-relaxed">
                                      {contextMsg.content}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ),
                          )}

                          {/* Ответ AI */}
                          <div className="flex justify-start">
                            <div className="max-w-[80%] bg-green-500/20 text-green-100 rounded-lg p-3 mr-4">
                              <div className="flex items-center gap-2 mb-1">
                                <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                                <span className="text-xs font-medium text-slate-400">
                                  AI Ассистент
                                </span>
                                <span className="text-xs text-slate-500">
                                  {new Date(
                                    aiMessages[selectedAiMessage].message
                                      .timestamp,
                                  ).toLocaleTimeString("ru-RU", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                              <div className="text-sm leading-relaxed">
                                <MarkdownRenderer
                                  content={
                                    aiMessages[selectedAiMessage].message
                                      .content
                                  }
                                  className="prose-sm max-w-none"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex items-center justify-center text-slate-400">
                        <div className="text-center">
                          <div className="w-16 h-16 mx-auto mb-4 bg-slate-700 rounded-full flex items-center justify-center">
                            <svg
                              className="w-8 h-8"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                              />
                            </svg>
                          </div>
                          <p className="text-sm">
                            Выберите сообщение для просмотра диалога
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-400">
              История переписки недоступна
            </div>
          )}
        </div>
      </div>

      {/* Модальное окно для полного просмотра изображения */}
      <AppDialog
        isOpen={showImageModal}
        onClose={() => setShowImageModal(false)}
        title="Просмотр изображения"
        maxWidth="lg"
        tone="neutral"
      >
        <div className="text-center">
          {selectedImage && (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedImage}
                alt="Полный просмотр изображения"
                className="max-w-full max-h-[70vh] mx-auto rounded-lg"
              />
              <button
                onClick={() => setShowImageModal(false)}
                className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 transition-colors"
              >
                <svg
                  className="w-5 h-5"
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
          )}
        </div>
      </AppDialog>
    </div>
  );
};

export default InterviewDetailView;
