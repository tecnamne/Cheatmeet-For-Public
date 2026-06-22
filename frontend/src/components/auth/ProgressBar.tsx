"use client";

interface ProgressBarProps {
  currentStep: number;
  totalSteps: number;
}

export default function ProgressBar({
  currentStep,
  totalSteps,
}: ProgressBarProps) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-center">
        {Array.from({ length: totalSteps }, (_, index) => {
          const step = index + 1;
          return (
            <div key={step} className="flex items-center">
              <div
                className={`w-3 h-3 rounded-full transition-all duration-200 flex items-center justify-center ${
                  step === currentStep
                    ? "bg-[var(--color-brand-primary)] shadow-lg shadow-[var(--color-brand-primary)]/50"
                    : step < currentStep
                      ? "bg-[var(--color-brand-primary)]/80"
                      : "bg-slate-600"
                }`}
              >
                {step < currentStep && (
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
                )}
              </div>
              {step < totalSteps && (
                <div
                  className={`w-8 h-px mx-2 transition-all duration-200 ${
                    step < currentStep
                      ? "bg-[var(--color-brand-primary)]/80"
                      : "bg-slate-600"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
