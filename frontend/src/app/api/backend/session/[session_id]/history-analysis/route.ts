import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

export const GET = withCsrfProtection(
  async (
    request: NextRequest,
    context: { params: Promise<{ session_id: string }> },
  ) => {
    const { session_id } = await context.params;

    console.log(`📊 Запрос истории и анализа для сессии ${session_id}`);

    const BACKEND_PATH = `backend/session/${session_id}/history-analysis`;

    try {
      const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");

      console.log(`🔍 Backend ответ: ${res.status}`);

      if (res.ok) {
        const data = await res
          .clone()
          .json()
          .catch(() => null);
        if (data) {
          console.log(
            `✅ Получены данные истории и анализа для сессии ${session_id}:`,
            {
              interview_history_count: data.interview_history?.length || 0,
              ai_assistant_history_count:
                data.ai_assistant_history?.length || 0,
              overall_score: data.analysis?.overall_score,
              total_questions: data.analysis?.total_questions,
              correct_answers: data.analysis?.correct_answers,
            },
          );
        }
      }

      return res;
    } catch (error) {
      console.error("❌ Ошибка при получении истории и анализа сессии:", error);
      throw error;
    }
  },
  { scope: "session.history.analysis" },
);
