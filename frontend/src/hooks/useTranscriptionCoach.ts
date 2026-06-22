import { useEffect, useRef } from "react";

interface Transcription {
  id: string;
  text: string;
  timestamp: Date;
  isFinal: boolean;
}

interface UseTranscriptionCoachOptions {
  transcriptions: Transcription[];
  onTriggerCoachTip: (tipId: string) => void;
  wasTipShown: (tipId: string) => boolean;
}

export const useTranscriptionCoach = ({
  transcriptions,
  onTriggerCoachTip,
  wasTipShown,
}: UseTranscriptionCoachOptions) => {
  const hasTriggeredRef = useRef(false);
  const transcriptionCountRef = useRef(0);
  const lastCountRef = useRef(0);
  const callbacksRef = useRef({ onTriggerCoachTip, wasTipShown });

  // Обновляем callbacks без вызова эффекта
  callbacksRef.current = { onTriggerCoachTip, wasTipShown };

  useEffect(() => {
    // Считаем любые транскрипции (включая interim)
    const currentCount = transcriptions.length;

    console.log(
      `🏆 TranscriptionCoach: currentCount=${currentCount}, lastCount=${lastCountRef.current}, hasTriggered=${hasTriggeredRef.current}`,
    );

    // Обновляем счетчик
    transcriptionCountRef.current = currentCount;

    // Проверяем только при увеличении количества транскрипций
    if (currentCount > lastCountRef.current) {
      lastCountRef.current = currentCount;

      // Проверяем localStorage состояние
      const tipWasShown = callbacksRef.current.wasTipShown(
        "transcriptions_started",
      );

      console.log(`🏆 TranscriptionCoach: tipWasShown=${tipWasShown}`);

      // Если localStorage был очищен, сбрасываем флаг hasTriggered
      if (hasTriggeredRef.current && !tipWasShown) {
        hasTriggeredRef.current = false;
      }

      // Проверяем условие для показа подсказки - срабатываем на первой же транскрипции
      const shouldTrigger =
        currentCount >= 1 && !hasTriggeredRef.current && !tipWasShown;

      console.log(`🏆 TranscriptionCoach: shouldTrigger=${shouldTrigger}`);

      if (shouldTrigger) {
        hasTriggeredRef.current = true;
        console.log(`🏆 TranscriptionCoach: TRIGGERING COACH!`);
        callbacksRef.current.onTriggerCoachTip("transcriptions_started");
      }
    }
  }, [transcriptions]);

  // Сбрасываем состояние если транскрипции очистились
  useEffect(() => {
    if (transcriptions.length === 0) {
      hasTriggeredRef.current = false;
      transcriptionCountRef.current = 0;
      lastCountRef.current = 0;
    }
  }, [transcriptions.length]);

  return {
    transcriptionCount: transcriptionCountRef.current,
    hasTriggered: hasTriggeredRef.current,
  };
};
