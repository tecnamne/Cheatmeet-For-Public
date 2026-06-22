"use client";

import React from "react";

interface RegisterStepTransitionProps {
  stepKey: string | number;
  children: React.ReactNode;
  direction?: "forward" | "backward";
}

/**
 * Компонент для плавной анимации переходов между шагами регистрации
 * Использует чистый CSS без внешних библиотек
 */
const RegisterStepTransition: React.FC<RegisterStepTransitionProps> = ({
  stepKey,
  children,
  direction = "forward",
}) => {
  return (
    <div className="w-full overflow-hidden">
      <div
        key={stepKey}
        className={`w-full ${
          direction === "forward"
            ? "animate-slide-in-right"
            : "animate-slide-in-left"
        }`}
      >
        {children}
      </div>

      <style jsx>{`
        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(40px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInLeft {
          from {
            opacity: 0;
            transform: translateX(-40px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .animate-slide-in-right {
          opacity: 0;
          animation: slideInRight 0.35s ease-in-out forwards;
        }

        .animate-slide-in-left {
          opacity: 0;
          animation: slideInLeft 0.35s ease-in-out forwards;
        }
      `}</style>
    </div>
  );
};

export default RegisterStepTransition;
