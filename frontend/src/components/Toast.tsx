"use client";

import { useEffect, useState, useCallback } from "react";

export interface ToastProps {
  message: string;
  type: "success" | "error" | "info" | "warning";
  isVisible: boolean;
  onClose: () => void;
  duration?: number;
  position?:
    | "top-right"
    | "top-left"
    | "bottom-right"
    | "bottom-left"
    | "top-center"
    | "bottom-center";
}

export default function Toast({
  message,
  type,
  isVisible,
  onClose,
  duration = 4000,
  position = "top-right",
}: ToastProps) {
  const [isAnimating, setIsAnimating] = useState(false);

  const handleClose = useCallback(() => {
    setIsAnimating(false);
    setTimeout(() => {
      onClose();
    }, 300); // Время анимации исчезновения
  }, [onClose]);

  useEffect(() => {
    if (isVisible) {
      setIsAnimating(true);
      const timer = setTimeout(() => {
        handleClose();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [isVisible, duration, handleClose]);

  if (!isVisible) return null;

  const typeStyles = {
    success: {
      bg: "bg-green-500",
      icon: "✓",
      border: "border-green-400",
    },
    error: {
      bg: "bg-red-500",
      icon: "✕",
      border: "border-red-400",
    },
    warning: {
      bg: "bg-slate-600/80",
      icon: "ℹ",
      border: "border-slate-500/50",
    },
    info: {
      bg: "bg-blue-500",
      icon: "ℹ",
      border: "border-blue-400",
    },
  };

  const positionStyles = {
    "top-right": "top-4 right-4",
    "top-left": "top-4 left-4",
    "bottom-right": "bottom-4 right-4",
    "bottom-left": "bottom-4 left-4",
    "top-center": "top-4 left-1/2 transform -translate-x-1/2",
    "bottom-center": "bottom-4 left-1/2 transform -translate-x-1/2",
  };

  const currentStyle = typeStyles[type];

  return (
    <div
      className={`
        fixed z-50 ${positionStyles[position]}
        transition-all duration-300 ease-in-out
        ${isAnimating ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"}
      `}
    >
      <div
        className={`
        ${
          type === "warning"
            ? "bg-slate-600/60 border-slate-500/30 text-slate-300"
            : `${currentStyle.bg} ${currentStyle.border} text-white`
        }
        rounded-lg shadow-lg border
        px-4 py-3 pr-10 max-w-sm
        flex items-center gap-3
        ${type === "warning" ? "backdrop-blur-sm" : ""}
      `}
      >
        <div
          className={`flex-shrink-0 text-lg font-bold ${type === "warning" ? "text-slate-400" : ""}`}
        >
          {currentStyle.icon}
        </div>
        <div
          className={`flex-1 text-sm font-medium leading-5 ${type === "warning" ? "text-slate-300" : ""}`}
        >
          {message}
        </div>
        <button
          onClick={handleClose}
          className={`absolute top-2 right-2 transition-colors ${
            type === "warning"
              ? "text-slate-400 hover:text-slate-200"
              : "text-white/80 hover:text-white"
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
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

// Хук для управления тостами
export function useToast() {
  const [toasts, setToasts] = useState<
    Array<{
      id: string;
      message: string;
      type: "success" | "error" | "info" | "warning";
      isVisible: boolean;
    }>
  >([]);

  const showToast = (
    message: string,
    type: "success" | "error" | "info" | "warning" = "info",
  ) => {
    const id = Math.random().toString(36).substr(2, 9);
    const newToast = { id, message, type, isVisible: true };

    setToasts((prev) => [...prev, newToast]);
  };

  const hideToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const ToastContainer = () => (
    <div className="fixed top-4 right-4 z-50 space-y-2">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          isVisible={toast.isVisible}
          onClose={() => hideToast(toast.id)}
        />
      ))}
    </div>
  );

  return {
    showToast,
    ToastContainer,
  };
}
