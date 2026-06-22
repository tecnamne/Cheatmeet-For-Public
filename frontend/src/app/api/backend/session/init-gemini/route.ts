import { NextRequest, NextResponse } from "next/server";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

/**
 * POST /api/backend/session/init-gemini
 * Инициализация AI-ментора для существующей сессии
 */
async function initGeminiSessionHandler(request: NextRequest) {
  try {
    // Получаем тело запроса для валидации бизнес-логики
    const body = await request.json();
    console.log("🔵 [INIT-GEMINI] Входящий запрос:", body);

    // Валидация обязательного поля session_id (сохранение бизнес-логики)
    if (!body.session_id) {
      console.error("❌ [INIT-GEMINI] Отсутствует session_id");
      return NextResponse.json(
        { detail: "session_id is required" },
        { status: 422 },
      );
    }

    console.log("🔵 [INIT-GEMINI] Проксирование запроса на бэкенд...");
    // Используем стандартный проксирующий механизм
    const result = await proxyRequestWithAuth(
      request,
      "backend/session/init-gemini",
      "POST",
      body,
    );

    console.log(
      "🔵 [INIT-GEMINI] Ответ от бэкенда получен, статус:",
      result.status,
    );
    const responseData = await result.json();
    console.log("🔵 [INIT-GEMINI] Данные ответа:", responseData);

    return NextResponse.json(responseData, { status: result.status });
  } catch (error) {
    console.error("❌ [INIT-GEMINI] Критическая ошибка в API endpoint:", error);
    console.error(
      "❌ [INIT-GEMINI] Тип ошибки:",
      error instanceof Error ? error.constructor.name : typeof error,
    );
    console.error(
      "❌ [INIT-GEMINI] Сообщение:",
      error instanceof Error ? error.message : String(error),
    );
    return NextResponse.json(
      {
        detail: "Internal server error",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}

export const POST = withCsrfProtection(initGeminiSessionHandler, {
  scope: "session.init-gemini",
});
