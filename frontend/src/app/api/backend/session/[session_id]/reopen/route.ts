import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

/**
 * POST /api/backend/session/[session_id]/reopen
 * Возобновление закрытой сессии с восстановлением Gemini контекста
 */
export const POST = withCsrfProtection(
  async (
    request: NextRequest,
    context: { params: Promise<{ session_id: string }> },
  ) => {
    const { session_id } = await context.params;

    console.log(`🔄 Запрос возобновления сессии ${session_id}`);

    const BACKEND_PATH = `backend/session/${session_id}/reopen`;

    try {
      const res = await proxyRequestWithAuth(request, BACKEND_PATH, "POST");

      console.log(`🔍 Backend ответ на reopen: ${res.status}`);

      if (res.ok) {
        const data = await res
          .clone()
          .json()
          .catch(() => null);
        if (data) {
          console.log(`✅ Сессия ${session_id} успешно возобновлена:`, data);
        }
      }

      return res;
    } catch (error) {
      console.error("❌ Ошибка при возобновлении сессии:", error);
      throw error;
    }
  },
  { scope: "session.reopen" },
);
