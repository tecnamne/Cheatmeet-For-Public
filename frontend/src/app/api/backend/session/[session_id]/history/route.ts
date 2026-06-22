import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

/**
 * GET /api/backend/session/[session_id]/history
 * Получение детальной хронологической истории конкретной сессии
 */
export const GET = withCsrfProtection(
  async (
    request: NextRequest,
    context: { params: Promise<{ session_id: string }> },
  ) => {
    const { session_id } = await context.params;

    console.log(`📚 Запрос истории для сессии ${session_id}`);

    const BACKEND_PATH = `backend/session/${session_id}/history`;

    try {
      const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");

      console.log(`🔍 Backend ответ на history: ${res.status}`);

      if (res.ok) {
        const data = await res
          .clone()
          .json()
          .catch(() => null);
        if (data?.statistics) {
          console.log(`✅ Получена история сессии ${session_id}:`, {
            total_messages: data.statistics.total_messages,
            candidate_responses: data.statistics.candidate_responses,
            ai_responses: data.statistics.ai_responses,
            transcriptions: data.statistics.transcriptions,
          });
        }
      }

      return res;
    } catch (error) {
      console.error("❌ Ошибка при получении истории сессии:", error);
      throw error;
    }
  },
  { scope: "session.history.detail" },
);
