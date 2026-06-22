import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    console.log("🕐 Проверяем статус минут пользователя");

    const BACKEND_PATH = "backend/user/minutes-status";

    try {
      const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");

      console.log("🕐 Ответ бэкенда для проверки минут:", {
        status: res.status,
        statusText: res.statusText,
        ok: res.ok,
      });

      if (res.ok) {
        const result = await res
          .clone()
          .json()
          .catch(() => null);
        if (result) {
          console.log("✅ Статус минут получен:", {
            minutes_remaining: result.minutes_remaining,
            low_minutes: result.low_minutes,
            has_warning: !!result.warning_message,
          });
        }
      }

      return res;
    } catch (error) {
      console.error("Ошибка в API route minutes-status:", error);
      throw error;
    }
  },
  { scope: "user.minutes" },
);
