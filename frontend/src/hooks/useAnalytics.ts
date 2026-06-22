import { useCallback } from "react";
import {
  trackEvent,
  type AnalyticsEventType,
  type AnalyticsEventProperties,
} from "@/lib/analytics";

/**
 * Хук для работы с аналитикой событий
 * Предоставляет типизированный интерфейс для отправки событий
 */
export function useAnalytics() {
  const track = useCallback(
    (eventName: AnalyticsEventType, properties?: AnalyticsEventProperties) => {
      trackEvent(eventName, properties);
    },
    [],
  );

  return { track };
}
