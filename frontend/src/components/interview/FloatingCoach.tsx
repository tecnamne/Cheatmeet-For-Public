"use client";

import React from "react";

interface CoachTip {
  id: string;
  content: string;
  priority: "low" | "medium" | "high";
  duration: number;
  showOnce: boolean;
  delay?: number;
}

interface FloatingCoachProps {
  className?: string;
  isVisible: boolean;
  currentTip: CoachTip | null;
  onHide: () => void;
  onMinimize: () => void;
}

const FloatingCoach: React.FC<FloatingCoachProps> = ({
  className = "",
  isVisible,
  currentTip,
  onHide,
  onMinimize,
}) => {
  if (!isVisible || !currentTip) {
    return null;
  }

  return (
    <div className={`fixed top-4 right-4 z-50 max-w-xs ${className}`}>
      <div className="bg-slate-800 border border-slate-600 rounded-lg shadow-xl p-4 transform transition-all duration-300 ease-out animate-in slide-in-from-right-2">
        {/* Заголовок с минимизацией */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-cyan-400 text-sm font-medium">💡 Совет</span>
            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse"></div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onMinimize}
              className="text-slate-400 hover:text-white transition-colors p-1 rounded hover:bg-slate-700"
              title="Свернуть"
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
                  d="M20 12H4"
                />
              </svg>
            </button>
            <button
              onClick={onHide}
              className="text-slate-400 hover:text-white transition-colors p-1 rounded hover:bg-slate-700"
              title="Закрыть"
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Основной контент */}
        <p className="text-slate-200 text-sm leading-relaxed">
          {currentTip.content}
        </p>

        {/* Прогресс автоскрытия */}
        <div className="mt-3">
          <div className="h-1 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-500 transition-all ease-linear animate-shrink"
              style={{
                animationDuration: `${currentTip.duration}ms`,
                animationFillMode: "forwards",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FloatingCoach;
