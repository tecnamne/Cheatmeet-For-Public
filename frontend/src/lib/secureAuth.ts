/**
 * Secure Authentication Helper
 *
 * Provides logout utilities that avoid localStorage, rely on HttpOnly cookies
 * and gracefully shut down related real-time resources.
 */

import { wsRegistry } from "./wsRegistry";
import { csrfManager } from "./csrfManager";
import { csrfLogger } from "./loggers/csrfLogger";

/**
 * Logs the user out via server-side API, clears session data and CSRF caches.
 */
export async function secureLogout(): Promise<void> {
  try {
    console.log("🔐 Выполняем безопасный logout...");

    // Закрываем все активные WebSocket соединения
    try {
      wsRegistry.closeAll();
      console.log("✅ WebSocket соединения закрыты");
    } catch (wsError) {
      console.warn("⚠️ Ошибка закрытия WebSocket:", wsError);
    }

    // Вызываем API logout для очистки HttpOnly cookies
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include", // Важно для отправки HttpOnly cookies
    });

    if (response.ok) {
      const data = await response.json();
      console.log("✅ Logout API успешно:", data.message);
    } else {
      console.warn("⚠️ Logout API warning:", response.status);
      // Продолжаем выполнение, API logout обрабатывает ошибки
    }

    // Reset all CSRF caches once the session ends to avoid leaking stale tokens.
    try {
      csrfManager.invalidateAll();
      csrfLogger.info("CSRF токены очищены при logout");
    } catch (invalidateError) {
      csrfLogger.error(
        "Ошибка очистки CSRF токенов при logout",
        invalidateError,
      );
    }

    // Дополнительная очистка данных сессии (НЕ токенов!)
    try {
      clearSessionData();
      console.log("✅ Данные сессии очищены");
    } catch (clearError) {
      console.warn("⚠️ Ошибка очистки данных сессии:", clearError);
    }

    console.log("✅ Безопасный logout завершен");
  } catch (error) {
    console.error("❌ Ошибка безопасного logout:", error);

    // В случае критической ошибки все равно пытаемся очистить данные
    try {
      wsRegistry.closeAll();
      clearSessionData();
    } catch (fallbackError) {
      console.error("❌ Критическая ошибка fallback cleanup:", fallbackError);
    }

    throw error;
  }
}

/**
 * Clears user session artefacts from localStorage without touching auth tokens.
 */
function clearSessionData(): void {
  if (typeof window === "undefined") return;

  try {
    // Очищаем данные сессии интервью
    localStorage.removeItem("interviewSession");
    localStorage.removeItem("dashboard-active-tab");

    // Очищаем кэш и предупреждения
    localStorage.removeItem("restoredSessionHistory");
    localStorage.removeItem("vacancyWarning");
    localStorage.removeItem("lowMinutesWarning");

    // Очищаем настройки UI
    localStorage.removeItem("sidebar-collapsed");

    // Очищаем данные плавающих подсказок
    Object.keys(localStorage).forEach((key) => {
      if (
        key.startsWith("floating-coach-tip-") ||
        key.startsWith("session-history-cache-") ||
        key.includes("coach") ||
        key.includes("tip")
      ) {
        localStorage.removeItem(key);
      }
    });

    // Очищаем старые NextAuth данные (если остались)
    localStorage.removeItem("nextauth.message");
    Object.keys(localStorage).forEach((key) => {
      if (key.includes("nextauth") && !key.includes("token")) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    console.warn("⚠️ Ошибка очистки данных сессии:", error);
  }
}
