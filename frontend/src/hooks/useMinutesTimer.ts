import { useState, useEffect, useCallback, useRef } from "react";
import { safeJsonParse, warningDataSchema } from "../utils/safeJson";

interface MinutesTimerState {
  remainingSeconds: number;
  isActive: boolean;
  isExpired: boolean;
}

/**
 * Хук для управления таймером оставшихся минут
 * Запускается только после успешной инициализации хотя бы одного WebSocket
 * Останавливается только при закрытии ВСЕХ WebSocket соединений
 */
export const useMinutesTimer = (
  isTranscriptionConnected: boolean,
  isChatConnected: boolean,
) => {
  const [timerState, setTimerState] = useState<MinutesTimerState>({
    remainingSeconds: 0,
    isActive: false,
    isExpired: false,
  });

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const hasStarted = useRef(false);

  // Инициализация таймера из localStorage
  useEffect(() => {
    const checkLowMinutesWarning = () => {
      try {
        const warningData = localStorage.getItem("lowMinutesWarning");
        if (warningData) {
          const warning = safeJsonParse(warningData, warningDataSchema, {
            shown: false,
            timestamp: 0,
            remainingMinutes: 0,
          });
          const remainingSeconds = (warning.remainingMinutes || 0) * 60;

          setTimerState((prev) => ({
            ...prev,
            remainingSeconds,
            isExpired: remainingSeconds <= 0,
          }));
        }
      } catch (error) {
        console.error("Ошибка при инициализации таймера минут:", error);
        localStorage.removeItem("lowMinutesWarning");
      }
    };

    checkLowMinutesWarning();
  }, []);

  // Управление состоянием таймера на основе WebSocket соединений
  useEffect(() => {
    const anySocketConnected = isTranscriptionConnected || isChatConnected;
    const bothSocketsDisconnected =
      !isTranscriptionConnected && !isChatConnected;

    // Запускаем таймер при подключении первого сокета
    if (
      anySocketConnected &&
      !hasStarted.current &&
      timerState.remainingSeconds > 0
    ) {
      hasStarted.current = true;
      setTimerState((prev) => ({ ...prev, isActive: true }));
    }

    // Останавливаем таймер только при отключении ВСЕХ сокетов
    if (bothSocketsDisconnected && hasStarted.current) {
      setTimerState((prev) => ({ ...prev, isActive: false }));
    }

    // Возобновляем таймер при повторном подключении любого сокета
    if (
      anySocketConnected &&
      hasStarted.current &&
      !timerState.isActive &&
      timerState.remainingSeconds > 0
    ) {
      setTimerState((prev) => ({ ...prev, isActive: true }));
    }
  }, [
    isTranscriptionConnected,
    isChatConnected,
    timerState.isActive,
    timerState.remainingSeconds,
  ]);

  // Основной цикл таймера
  useEffect(() => {
    if (
      timerState.isActive &&
      timerState.remainingSeconds > 0 &&
      !timerState.isExpired
    ) {
      intervalRef.current = setInterval(() => {
        setTimerState((prev) => {
          const newSeconds = prev.remainingSeconds - 1;

          if (newSeconds <= 0) {
            return {
              ...prev,
              remainingSeconds: 0,
              isActive: false,
              isExpired: true,
            };
          }

          return {
            ...prev,
            remainingSeconds: newSeconds,
          };
        });
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    // Cleanup function
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [timerState.isActive, timerState.remainingSeconds, timerState.isExpired]);

  // Форматирование времени в MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  }, []);

  // Очистка данных таймера (вызывается при завершении сессии)
  const clearTimer = useCallback(() => {
    localStorage.removeItem("lowMinutesWarning");
    setTimerState({
      remainingSeconds: 0,
      isActive: false,
      isExpired: false,
    });
    hasStarted.current = false;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Установка таймера из WebSocket сообщения
  const setTimer = useCallback(
    (remainingMinutes: number, message: string) => {
      // Если таймер уже активен, игнорируем сообщение
      if (timerState.isActive && timerState.remainingSeconds > 0) {
        return;
      }

      const remainingSeconds = remainingMinutes * 60;

      // Сохраняем в localStorage для восстановления при перезагрузке
      localStorage.setItem(
        "lowMinutesWarning",
        JSON.stringify({
          remaining_minutes: remainingMinutes,
          message,
          timestamp: Date.now(),
        }),
      );

      setTimerState({
        remainingSeconds,
        isActive: true,
        isExpired: remainingSeconds <= 0,
      });
    },
    [timerState.isActive, timerState.remainingSeconds],
  );

  return {
    remainingSeconds: timerState.remainingSeconds,
    formattedTime: formatTime(timerState.remainingSeconds),
    isActive: timerState.isActive,
    isExpired: timerState.isExpired,
    hasTimer: timerState.remainingSeconds > 0,
    clearTimer,
    setTimer,
  };
};
