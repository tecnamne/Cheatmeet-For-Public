import { useState, useEffect, useCallback } from "react";

interface CoachTip {
  id: string;
  content: string;
  priority: "low" | "medium" | "high";
  duration: number; // ms
  showOnce: boolean;
  delay?: number; // задержка перед показом в ms
}

interface FloatingCoachState {
  isVisible: boolean;
  currentTip: CoachTip | null;
  autoHideTimer: NodeJS.Timeout | null;
  delayTimer: NodeJS.Timeout | null;
}

// Предопределенные советы
export const COACH_TIPS: Record<string, CoachTip> = {
  transcriptions_started: {
    id: "transcriptions_started",
    content:
      "🎙️ Отлично! Транскрипции работают. Выделяйте нужные фразы кликом и отправляйте в AI для подсказок",
    priority: "medium",
    duration: 8000,
    showOnce: true,
    delay: 3000, // 3 секунды после первой транскрипции
  },
};

// Ключи для localStorage с привязкой к сессии (сбрасывается при каждом заходе на страницу интервью)
const STORAGE_KEY_PREFIX = "coach_tip_shown_";
const getStorageKey = (tipId: string) => {
  // Используем timestamp начала сессии страницы
  const sessionStart =
    sessionStorage.getItem("interview_session_start") || Date.now().toString();
  if (!sessionStorage.getItem("interview_session_start")) {
    sessionStorage.setItem("interview_session_start", sessionStart);
  }
  return `${STORAGE_KEY_PREFIX}${tipId}_${sessionStart}`;
};

export const useFloatingCoach = () => {
  const [state, setState] = useState<FloatingCoachState>({
    isVisible: false,
    currentTip: null,
    autoHideTimer: null,
    delayTimer: null,
  });

  // Проверка, был ли совет показан
  const wasTipShown = useCallback((tipId: string): boolean => {
    try {
      return localStorage.getItem(getStorageKey(tipId)) === "true";
    } catch {
      return false;
    }
  }, []);

  // Отметка совета как показанного
  const markTipAsShown = useCallback((tipId: string): void => {
    try {
      localStorage.setItem(getStorageKey(tipId), "true");
    } catch {
      // Игнорируем ошибки localStorage
    }
  }, []);

  // Скрытие совета
  const hideTip = useCallback(() => {
    setState((prev) => {
      // Очищаем таймеры
      if (prev.autoHideTimer) {
        clearTimeout(prev.autoHideTimer);
      }
      if (prev.delayTimer) {
        clearTimeout(prev.delayTimer);
      }

      return {
        ...prev,
        isVisible: false,
        currentTip: null,
        autoHideTimer: null,
        delayTimer: null,
      };
    });
  }, []);

  // Очистка таймеров при размонтировании
  useEffect(() => {
    return () => {
      if (state.autoHideTimer) {
        clearTimeout(state.autoHideTimer);
      }
      if (state.delayTimer) {
        clearTimeout(state.delayTimer);
      }
    };
  }, [state.autoHideTimer, state.delayTimer]);

  // Минимизация совета
  const minimizeTip = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isVisible: false,
    }));
  }, []);

  // Показ совета
  const showTip = useCallback(
    (tipId: string) => {
      const tip = COACH_TIPS[tipId];
      if (!tip) {
        console.warn(`FloatingCoach: Совет с ID "${tipId}" не найден`);
        return;
      }

      console.log(
        `🎯 FloatingCoach: Получен запрос на показ совета "${tipId}"`,
      );

      // Проверяем, нужно ли показывать совет
      if (tip.showOnce && wasTipShown(tipId)) {
        console.log(
          `🎯 FloatingCoach: Совет "${tipId}" уже был показан, пропускаем`,
        );
        return;
      }

      console.log(
        `🎯 FloatingCoach: Показываем совет "${tipId}" с задержкой ${tip.delay}ms`,
      );

      setState((prev) => {
        // Очищаем предыдущие таймеры
        if (prev.autoHideTimer) {
          clearTimeout(prev.autoHideTimer);
        }
        if (prev.delayTimer) {
          clearTimeout(prev.delayTimer);
        }

        const showTipNow = () => {
          setState((current) => ({
            ...current,
            isVisible: true,
            currentTip: tip,
            delayTimer: null,
          }));

          // Отмечаем как показанный
          if (tip.showOnce) {
            markTipAsShown(tipId);
          }

          // Автоскрытие
          const hideTimer = setTimeout(() => {
            hideTip();
          }, tip.duration);

          setState((latest) => ({
            ...latest,
            autoHideTimer: hideTimer,
          }));
        };

        // Если есть задержка, ставим таймер
        if (tip.delay && tip.delay > 0) {
          const delayTimer = setTimeout(showTipNow, tip.delay);
          return {
            ...prev,
            delayTimer,
          };
        } else {
          // Показываем сразу
          showTipNow();
          return prev;
        }
      });
    },
    [wasTipShown, markTipAsShown, hideTip],
  );

  return {
    isVisible: state.isVisible,
    currentTip: state.currentTip,
    showTip,
    hideTip,
    minimizeTip,
    wasTipShown,
  };
};
