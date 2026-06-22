"use client";

import { useEffect } from "react";

interface OnboardingModalProps {
  isOpen: boolean;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
}

export default function OnboardingModal({
  isOpen,
  currentStep,
  totalSteps,
  onNext,
}: OnboardingModalProps) {
  // Блокируем скролл страницы когда модальное окно открыто
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getStepContent = () => {
    switch (currentStep) {
      case 1:
        return {
          title: "Добро пожаловать в AI Interview Copilot!",
          content: (
            <div className="space-y-4">
              <p className="text-gray-300 text-base leading-relaxed">
                Сейчас мы познакомимся поближе с тем, как управляться с
                AI Interview Copilot, и пройдём тестовое собеседование.
              </p>
              <p className="text-gray-300 text-base leading-relaxed">
                Этот онбординг можно будет пройти сколько угодно раз — просто
                возвращайтесь сюда, когда захотите освежить знания!
              </p>
              <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-lg p-4 mt-4">
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <svg
                      className="w-5 h-5 text-cyan-400 mt-0.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-cyan-300 text-sm leading-relaxed">
                      Мы проведём вас через все основные функции: запись экрана,
                      AI-помощник, скриншоты и многое другое.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ),
        };
      default:
        return {
          title: "Шаг " + currentStep,
          content: (
            <p className="text-gray-300">Содержимое шага {currentStep}</p>
          ),
        };
    }
  };

  const stepContent = getStepContent();

  return (
    <>
      {/* Черная полупрозрачная подложка */}
      <div className="fixed inset-0 bg-black/50 z-40" />

      {/* Модальное окно */}
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-lg shadow-xl max-w-2xl w-full transform transition-all duration-300 scale-100 border border-cyan-500/20">
          {/* Заголовок с индикатором прогресса */}
          <div className="p-6 border-b border-cyan-500/20">
            <div className="mb-4">
              <h3 className="text-xl font-semibold text-white">
                {stepContent.title}
              </h3>
            </div>

            {/* Индикатор прогресса */}
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-400">
                Шаг {currentStep} из {totalSteps}
              </span>
              <div className="flex-1 bg-slate-700 rounded-full h-2 ml-3">
                <div
                  className="bg-cyan-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Содержимое */}
          <div className="p-6">{stepContent.content}</div>

          {/* Кнопки */}
          <div className="flex justify-end p-6 border-t border-cyan-500/20">
            <button
              onClick={onNext}
              className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 cursor-pointer"
            >
              Далее
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
