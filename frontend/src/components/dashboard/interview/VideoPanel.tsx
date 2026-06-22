"use client";

import React, { useEffect, useRef, useState } from "react";
import VideoAreaSelector from "./VideoAreaSelector";

interface SelectionArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface VideoPanelProps {
  onClose?: () => void;
  mediaStream?: MediaStream | null;
  onTakeScreenshot?: (area?: SelectionArea) => void;
  screenshotLoading?: boolean;
}

const VideoPanel: React.FC<VideoPanelProps> = ({
  onClose,
  mediaStream,
  onTakeScreenshot,
  screenshotLoading = false,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isSelectingArea, setIsSelectingArea] = useState(false);

  // Подключаем медиапоток к видео элементу
  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
      videoRef.current.play().catch(console.error);
    }
  }, [mediaStream]);

  const handleAreaSelected = (area: SelectionArea) => {
    setIsSelectingArea(false);
    // Автоматически делаем скриншот выделенной области
    onTakeScreenshot?.(area);
  };

  const handleCancelSelection = () => {
    setIsSelectingArea(false);
    // Трекаем отмену выбора области
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_screenshot_area_cancel_clicked", {
        session_id: "", // sessionId недоступен в этом компоненте
      });
    });
  };

  const handleFullScreenshot = () => {
    // Трекаем клик по полному скриншоту
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_screenshot_full_clicked", {
        session_id: "", // sessionId недоступен в этом компоненте
      });
    });
    onTakeScreenshot?.();
  };

  const handleSelectArea = () => {
    // Трекаем клик по выбору области
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_screenshot_area_clicked", {
        session_id: "", // sessionId недоступен в этом компоненте
      });
    });
    setIsSelectingArea(true);
  };

  return (
    <div
      className="bg-slate-800/85 border border-slate-600/60 rounded-lg shadow-xl flex flex-col h-full"
      data-testid="video-panel"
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
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-blue-100 font-semibold text-base">Видео</h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Кнопки скриншота */}
            {mediaStream && onTakeScreenshot && (
              <>
                {/* Кнопка полного скриншота */}
                <button
                  onClick={handleFullScreenshot}
                  disabled={screenshotLoading}
                  className="w-8 h-8 text-slate-400/70 hover:text-slate-200 hover:bg-slate-600/15 rounded transition-all flex items-center justify-center"
                  title="Скриншот всего видео"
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
                      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                    />
                  </svg>
                </button>

                {/* Кнопка выделения области */}
                <button
                  onClick={handleSelectArea}
                  disabled={screenshotLoading}
                  className="w-8 h-8 text-slate-400/70 hover:text-slate-200 hover:bg-slate-600/15 rounded transition-all flex items-center justify-center"
                  title="Выделить область для скриншота"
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
                      d="M3 7v4a1 1 0 001 1h4m0-6L3 1m18 6v4a1 1 0 01-1 1h-4m0-6l5-5M3 17v-4a1 1 0 011-1h4m0 6l-5 5m18-6v-4a1 1 0 00-1-1h-4m0 6l5 5"
                    />
                  </svg>
                </button>
              </>
            )}

            {/* Кнопка закрытия */}
            {onClose && (
              <button
                onClick={() => {
                  // Трекинг: закрытие видео панели
                  import("@/lib/analytics").then(({ trackEvent }) => {
                    trackEvent("live_intrw_video_closed");
                  });
                  onClose();
                }}
                className="w-6 h-6 text-slate-400/70 hover:text-slate-200 hover:bg-slate-600/15 rounded transition-all flex items-center justify-center"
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
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Основная область */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center p-4 relative"
      >
        {mediaStream ? (
          <>
            <video
              ref={videoRef}
              className="w-full h-full rounded-lg bg-slate-700 object-contain"
              muted
              playsInline
            />

            {/* Оверлей для выделения области */}
            <VideoAreaSelector
              videoElement={videoRef.current}
              containerRef={containerRef}
              isActive={isSelectingArea}
              onAreaSelected={handleAreaSelected}
              onCancel={handleCancelSelection}
            />
          </>
        ) : (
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
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <p className="text-slate-300 text-base">
              Видео появится после начала записи
            </p>
            <p className="text-slate-500 text-sm mt-2">
              Начните запись, чтобы увидеть захваченное видео
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoPanel;
