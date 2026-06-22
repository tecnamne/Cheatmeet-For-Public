import React, { useRef, useState } from "react";
import { FaStickyNote } from "react-icons/fa";
import NotesPopover from "../../interview/NotesPopover";

interface InterviewHeaderProps {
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
  // Параметры таймера
  remainingTime?: string;
  isTimerExpired?: boolean;
  // Параметры WebSocket для состояния кнопки завершения сессии
  isWebSocketConnected?: boolean;
  isWebSocketConnecting?: boolean;
  // Параметры для заметок
  isSessionInitialized?: boolean;
}

const InterviewHeader: React.FC<InterviewHeaderProps> = ({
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
}) => {
  // Состояние для popover заметок
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const notesButtonRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="border-b border-slate-700/50 bg-slate-800/50 backdrop-blur-sm">
      <div className="px-6 py-3">
        <div className="flex items-center justify-between">
          {/* Левая часть - заголовок и кнопки записи */}
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-white">Собеседование</h1>
              {position ? (
                <p className="text-slate-400 text-sm">
                  {position}
                  {jobUrl && (
                    <span className="text-cyan-400 ml-2">
                      •{" "}
                      <a
                        href={jobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        Вакансия
                      </a>
                    </span>
                  )}
                  {sessionId && (
                    <span className="text-slate-500 ml-2">
                      • ID: {String(sessionId).slice(0, 8)}...
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-slate-400 text-sm">
                  Интерактивная система помощи
                </p>
              )}
            </div>

            {/* Кнопки управления записью */}
            <div className="flex items-center gap-2">
              {!isRecording ? (
                <button
                  onClick={onStartRecording}
                  disabled={loading}
                  className={`
                    flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all text-base
                    ${
                      loading
                        ? "bg-slate-600 text-slate-400 cursor-not-allowed"
                        : "bg-gradient-to-r from-blue-500/25 via-blue-600/15 to-blue-500/25 hover:from-blue-500/35 hover:via-blue-600/25 hover:to-blue-500/35 text-blue-50 hover:text-white border border-blue-300/50 shadow-lg"
                    }
                  `}
                >
                  {loading ? (
                    <>
                      <div className="w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                      Подключение...
                    </>
                  ) : (
                    <>
                      <div className="w-2 h-2 bg-white rounded-full"></div>
                      Начать
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={onStopRecording}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-red-600/15 via-red-900/8 to-red-600/15 hover:from-red-600/25 hover:via-red-900/12 hover:to-red-600/25 text-red-200 hover:text-red-100 rounded-lg font-medium transition-all text-base shadow-lg border border-red-500/30"
                >
                  <div className="w-2 h-2 bg-red-400 rounded-sm"></div>
                  Остановить запись
                </button>
              )}

              {/* Кнопка завершения сессии с таймером */}
              {sessionId && onEndSession && (
                <div className="flex items-center gap-2">
                  {/* Кнопка заметок */}
                  <button
                    ref={notesButtonRef}
                    onClick={() => {
                      // Трекаем клик по заметкам
                      import("@/lib/analytics").then(
                        ({ trackEvent }) => {
                          trackEvent("live_intrw_notes_clicked", {
                            session_id: sessionId?.toString() || "",
                          });
                        },
                      );
                      setIsNotesOpen(!isNotesOpen);
                    }}
                    disabled={!isSessionInitialized}
                    className={`flex items-center justify-center w-10 h-10 rounded-lg transition-all border shadow-lg ${
                      !isSessionInitialized
                        ? "bg-slate-700/30 text-slate-500 border-slate-600/30 cursor-not-allowed opacity-50"
                        : isNotesOpen
                          ? "bg-yellow-500/25 text-yellow-300 border-yellow-500/40 hover:bg-yellow-500/35 hover:border-yellow-500/50"
                          : "bg-gradient-to-r from-slate-600/15 via-slate-900/8 to-slate-600/15 hover:from-slate-600/25 hover:via-slate-900/12 hover:to-slate-600/25 text-slate-300 hover:text-slate-100 border-slate-500/30 hover:border-slate-400/50"
                    }`}
                    title={
                      !isSessionInitialized
                        ? "Недоступно - сессия не инициализирована"
                        : "Просмотр заметок"
                    }
                  >
                    <FaStickyNote className="w-4 h-4" />
                  </button>

                  <button
                    onClick={onEndSession}
                    disabled={!isWebSocketConnected && !isWebSocketConnecting}
                    className={`flex items-center justify-center w-10 h-10 rounded-lg transition-all border shadow-lg ${
                      !isWebSocketConnected && !isWebSocketConnecting
                        ? "bg-slate-700/30 text-slate-500 border-slate-600/30 cursor-not-allowed opacity-50"
                        : "bg-gradient-to-r from-slate-600/15 via-slate-900/8 to-slate-600/15 hover:from-slate-600/25 hover:via-slate-900/12 hover:to-slate-600/25 text-slate-300 hover:text-slate-100 border-slate-500/30 hover:border-slate-400/50"
                    }`}
                    title={
                      !isWebSocketConnected && !isWebSocketConnecting
                        ? "Недоступно - нет активных соединений"
                        : "Завершить сессию"
                    }
                  >
                    <svg
                      className="w-4 h-4"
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

                  {/* Таймер оставшегося времени */}
                  {remainingTime && (
                    <div
                      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium ${
                        isTimerExpired
                          ? "bg-red-500/20 text-red-400 border border-red-500/30"
                          : "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                      }`}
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
                          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span>осталось {remainingTime}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Правая часть - индикатор записи и профиль */}
          <div className="flex items-center gap-3">
            {/* Индикатор записи убран */}

            {/* Кнопка добавления видео */}
            {showVideoButton && onShowVideo && (
              <button
                onClick={() => {
                  // Трекаем клик по кнопке "Добавить видео"
                  import("@/lib/analytics").then(({ trackEvent }) => {
                    trackEvent("live_intrw_video_add_clicked", {
                      session_id: sessionId?.toString() || "",
                    });
                  });
                  onShowVideo();
                }}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-slate-700/15 via-slate-900/8 to-slate-700/15 hover:from-slate-700/25 hover:via-slate-900/12 hover:to-slate-700/25 text-slate-200 hover:text-white rounded-lg font-medium transition-all text-base shadow-lg border border-slate-600/30"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
                Добавить видео
              </button>
            )}

            {/* Кнопки переключения layout'а */}
            {onLayoutChange && (
              <div className="flex items-center bg-slate-700 rounded-lg p-1">
                <button
                  onClick={() => {
                    // Трекаем переключение на sidebar layout
                    import("@/lib/analytics").then(
                      ({ trackEvent }) => {
                        trackEvent("live_intrw_layout_sidebar_clicked", {
                          session_id: sessionId?.toString() || "",
                        });
                      },
                    );
                    onLayoutChange("sidebar");
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    layoutType === "sidebar"
                      ? "bg-gradient-to-r from-blue-600/15 via-blue-900/8 to-blue-600/15 text-blue-100 border border-blue-300/30"
                      : "text-slate-400 hover:text-blue-200 hover:bg-gradient-to-r hover:from-blue-600/10 hover:via-blue-900/5 hover:to-blue-600/10"
                  }`}
                  title="Боковая панель"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 6h16M4 12h16M4 18h16"
                    />
                  </svg>
                  Сайдбар
                </button>
                <button
                  onClick={() => {
                    // Трекаем переключение на split layout
                    import("@/lib/analytics").then(
                      ({ trackEvent }) => {
                        trackEvent("live_intrw_layout_split_clicked", {
                          session_id: sessionId?.toString() || "",
                        });
                      },
                    );
                    onLayoutChange("split");
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    layoutType === "split"
                      ? "bg-gradient-to-r from-slate-700/15 via-slate-900/8 to-slate-700/15 text-slate-200 border border-slate-400/30"
                      : "text-slate-400 hover:text-slate-200 hover:bg-gradient-to-r hover:from-slate-700/10 hover:via-slate-900/5 hover:to-slate-700/10"
                  }`}
                  title="Разделённый вид"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 4.5v15m6-15v15m-10.875 0h15.75c.621 0 1.125-.504 1.125-1.125V5.625c0-.621-.504-1.125-1.125-1.125H4.125C3.504 4.5 3 5.004 3 5.625v12.75c0 .621.504 1.125 1.125 1.125z"
                    />
                  </svg>
                  Разделить
                </button>
              </div>
            )}

            {/* Кнопка "Назад" */}
            <button
              onClick={onNavigateToProfile}
              className="flex items-center gap-2 px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg font-medium transition-all text-base shadow-lg hover:shadow-slate-500/25"
            >
              Назад
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Popover заметок */}
      {sessionId && isSessionInitialized && (
        <NotesPopover
          sessionId={String(sessionId)}
          isOpen={isNotesOpen}
          onClose={() => setIsNotesOpen(false)}
          buttonRef={notesButtonRef}
        />
      )}
    </div>
  );
};

export default InterviewHeader;
