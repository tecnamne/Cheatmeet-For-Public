import React, { useState } from "react";

interface InfoTooltipProps {
  content: string | React.ReactNode;
  position?: "right" | "left" | "top" | "bottom";
}

/**
 * Компонент всплывающей подсказки с иконкой вопроса
 */
const InfoTooltip: React.FC<InfoTooltipProps> = ({
  content,
  position = "right",
}) => {
  const [showTooltip, setShowTooltip] = useState(false);

  // Определяем позиционирование тултипа
  const positionClasses = {
    right: "left-full ml-2 top-1/2 -translate-y-1/2",
    left: "right-full mr-2 top-1/2 -translate-y-1/2",
    top: "bottom-full mb-2 left-1/2 -translate-x-1/2",
    bottom: "top-full mt-2 left-1/2 -translate-x-1/2",
  };

  // Определяем позицию стрелки
  const arrowClasses = {
    right: "-left-1 top-1/2 -translate-y-1/2 rotate-45",
    left: "-right-1 top-1/2 -translate-y-1/2 rotate-45",
    top: "-bottom-1 left-1/2 -translate-x-1/2 rotate-45",
    bottom: "-top-1 left-1/2 -translate-x-1/2 rotate-45",
  };

  // Определяем анимацию для каждой позиции
  const getAnimationName = () => {
    switch (position) {
      case "right":
        return "slideInFromLeft";
      case "left":
        return "slideInFromRight";
      case "top":
        return "slideInFromBottom";
      case "bottom":
        return "slideInFromTop";
      default:
        return "slideInFromLeft";
    }
  };

  return (
    <span className="relative inline-flex">
      {/* Backdrop затемнение */}
      {showTooltip && (
        <div
          className="fixed inset-0 bg-black/30 z-40 transition-opacity duration-200 ease-in-out opacity-0 animate-[fadeIn_0.2s_ease-in-out_forwards]"
          style={{
            animation: "fadeIn 0.2s ease-in-out forwards",
          }}
          onClick={() => setShowTooltip(false)}
        />
      )}

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setShowTooltip(!showTooltip);
        }}
        onBlur={() => setTimeout(() => setShowTooltip(false), 150)}
        className="w-4 h-4 rounded-full bg-slate-600/20 hover:bg-slate-600/40 flex items-center justify-center text-slate-400 hover:text-slate-300 transition-all flex-shrink-0"
        aria-label="Дополнительная информация"
      >
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {/* Тултип */}
      {showTooltip && (
        <div
          className={`absolute ${positionClasses[position]} w-72 bg-slate-700 border border-slate-500/50 rounded-lg shadow-xl p-3 z-50`}
          style={{
            animation: `${getAnimationName()} 0.2s ease-out forwards`,
          }}
        >
          <div className="text-xs text-gray-300 leading-relaxed">{content}</div>
          {/* Стрелка */}
          <div
            className={`absolute ${arrowClasses[position]} w-2 h-2 bg-slate-700 border-l border-t border-slate-500/50`}
          ></div>
        </div>
      )}

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes slideInFromLeft {
          from {
            opacity: 0;
            transform: translateX(-8px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInFromRight {
          from {
            opacity: 0;
            transform: translateX(8px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInFromTop {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slideInFromBottom {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </span>
  );
};

export default InfoTooltip;
