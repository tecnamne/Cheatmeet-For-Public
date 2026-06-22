import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/session/unlink-project";

/**
 * POST /api/backend/session/unlink-project
 * Отвязка сессии интервью от проекта подготовки
 */
export const POST = withCsrfProtection(
  async (request: NextRequest) => {
    let body: unknown;

    try {
      body = await request.json();
    } catch (error) {
      console.error(
        "Не удалось распарсить тело запроса для отвязки проекта:",
        error,
      );
      return NextResponse.json(
        { detail: "Некорректный формат тела запроса" },
        { status: 400 },
      );
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json(
        { detail: "Тело запроса должно быть объектом" },
        { status: 400 },
      );
    }

    const { session_id: sessionId } = body as { session_id?: number };

    if (!sessionId || Number.isNaN(Number(sessionId))) {
      return NextResponse.json(
        { detail: "Необходимо указать корректный session_id" },
        { status: 400 },
      );
    }

    const response = await proxyRequestWithAuth(BACKEND_PATH, request, {
      method: "POST",
      body: { session_id: Number(sessionId) },
    });

    return response;
  },
  { scope: "session.unlink" },
);
