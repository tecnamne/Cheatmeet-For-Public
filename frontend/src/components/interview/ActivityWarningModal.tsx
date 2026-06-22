import React, { useEffect, useRef, useState } from "react";
import { AppDialog } from "@/components/modals";
import { keepSessionAlive } from "@/services/profileApi";

interface ActivityWarningModalProps {
  isOpen: boolean;
  message: string;
  countdownSeconds: number;
  sessionId: string;
  onContinue: () => void;
  onClose: () => void;
}

const ActivityWarningModal: React.FC<ActivityWarningModalProps> = ({
  isOpen,
  message,
  countdownSeconds,
  sessionId,
  onContinue,
  onClose,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(countdownSeconds);
  const hasAutoClosedRef = useRef(false);

  // Обратный отсчет
  useEffect(() => {
    if (!isOpen) return;

    hasAutoClosedRef.current = false;
    setTimeLeft(countdownSeconds);

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, countdownSeconds, onClose]);

  useEffect(() => {
    if (!isOpen || timeLeft > 0 || hasAutoClosedRef.current) return;
    hasAutoClosedRef.current = true;
    onClose();
  }, [isOpen, onClose, timeLeft]);

  const handleContinueSession = async () => {
    setIsLoading(true);

    try {
      console.log("🔄 Продлеваем активность сессии:", sessionId);

      const data = await keepSessionAlive(sessionId);
      console.log("✅ Активность сессии продлена:", data);

      // Закрываем модальное окно - сессия продолжается
      onContinue();
    } catch (error) {
      console.error("❌ Ошибка при продлении активности сессии:", error);
      // В случае ошибки продления также закрываем сессию
      handleCloseSession();
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseSession = () => {
    onClose();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <AppDialog
      isOpen={isOpen}
      onClose={handleCloseSession}
      title="Предупреждение об активности"
      subtitle="Требуется подтверждение продолжения сессии"
      tone="warning"
      maxWidth="sm"
      disableBackdropClick
      disableEscapeKeyDown
      hideCloseButton
    >
      <div className="space-y-6">
        {/* Сообщение от бэкенда */}
        <div className="rounded-lg border border-[color:var(--color-border-warning)] bg-[color:var(--color-surface-warning)] p-4">
          <p className="text-sm text-[color:var(--color-text-warning)]">
            {message}
          </p>
        </div>

        {/* Таймер обратного отсчета */}
        <div className="rounded-lg border border-[color:var(--color-border-muted)] bg-[color:var(--color-brand-input)] p-4 text-center">
          <div className="mb-2 text-2xl font-mono font-bold text-white">
            {formatTime(timeLeft)}
          </div>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            {timeLeft > 0
              ? "До автоматического закрытия сессии"
              : "Время истекло"}
          </p>
        </div>

        {/* Кнопки */}
        <div className="flex justify-end gap-3">
          <button
            onClick={handleCloseSession}
            disabled={isLoading}
            className="rounded-lg border border-[color:var(--color-border-muted)] bg-[color:var(--color-surface-ghost)] px-4 py-2 text-[color:var(--color-text-secondary)] transition-colors hover:bg-[color:var(--color-surface-ghost-strong)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Закрыть сессию
          </button>
          <button
            onClick={handleContinueSession}
            disabled={isLoading || timeLeft <= 0}
            className="flex items-center gap-2 rounded-lg bg-[color:var(--color-signal-success)] px-4 py-2 text-white transition-colors hover:bg-[color:var(--color-success-green-80)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Продлеваем...
              </>
            ) : (
              "Продолжить"
            )}
          </button>
        </div>
      </div>
    </AppDialog>
  );
};

export default ActivityWarningModal;
