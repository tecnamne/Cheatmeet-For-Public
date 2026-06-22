import React, { useState } from "react";

interface ResponseModeToggleProps {
  value: "conversational" | "analytical";
  onChange: (mode: "conversational" | "analytical") => void;
}

const ResponseModeToggle: React.FC<ResponseModeToggleProps> = ({
  value,
  onChange,
}) => {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="flex items-center gap-1.5">
      <div className="inline-flex rounded-md bg-blue-900/20 p-0.5 border border-blue-500/20">
        <button
          type="button"
          onClick={() => onChange("conversational")}
          className={`px-3 py-1 rounded text-xs font-medium transition-all ${
            value === "conversational"
              ? "bg-blue-600/40 text-blue-100 shadow-sm"
              : "text-blue-300/60 hover:text-blue-200/80"
          }`}
        >
          Разговорный
        </button>
        <button
          type="button"
          onClick={() => onChange("analytical")}
          className={`px-3 py-1 rounded text-xs font-medium transition-all ${
            value === "analytical"
              ? "bg-blue-600/40 text-blue-100 shadow-sm"
              : "text-blue-300/60 hover:text-blue-200/80"
          }`}
        >
          Аналитический
        </button>
      </div>

      {/* Иконка вопросика с тултипом */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowTooltip(!showTooltip)}
          onBlur={() => setTimeout(() => setShowTooltip(false), 150)}
          className="w-5 h-5 rounded-full bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 flex items-center justify-center text-blue-300/70 hover:text-blue-200 transition-all"
          aria-label="Информация о режимах ответа"
        >
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z"
              clipRule="evenodd"
            />
          </svg>
        </button>

        {/* Тултип */}
        {showTooltip && (
          <div className="absolute right-0 top-full mt-2 w-72 bg-slate-700 border border-blue-500/30 rounded-lg shadow-xl p-3 z-50">
            <div className="text-xs text-blue-100 space-y-2">
              <div>
                <span className="font-semibold text-cyan-400">
                  Разговорный:
                </span>
                <span className="text-gray-300 ml-1">
                  Ответы для чтения с экрана. Полные развернутые объяснения в
                  удобном для восприятия формате.
                </span>
              </div>
              <div>
                <span className="font-semibold text-cyan-400">
                  Аналитический:
                </span>
                <span className="text-gray-300 ml-1">
                  Структурированные тезисы для быстрого сканирования.
                  Пробежались по диагонали — сформировали свой ответ.
                </span>
              </div>
            </div>
            {/* Стрелка */}
            <div className="absolute -top-1 right-2 w-2 h-2 bg-slate-700 border-l border-t border-blue-500/30 transform rotate-45"></div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResponseModeToggle;
