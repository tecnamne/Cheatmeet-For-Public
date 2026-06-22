import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/session/link-project";

/**
 * POST /api/backend/session/link-project
 * Связывание сессии интервью с проектом подготовки
 */
export const POST = withCsrfProtection(
  async (request: NextRequest) => {
    // Читаем и валидируем тело запроса
    const body = await request.json();
    const { session_id, project_id } = body;

    if (!session_id || !project_id) {
      return NextResponse.json(
        { detail: "Необходимо указать session_id и project_id" },
        { status: 400 },
      );
    }

    // Проксируем запрос к бэкенду с автоматической авторизацией
    const res = await proxyRequestWithAuth(BACKEND_PATH, request, {
      method: "POST",
      body: body,
    });
    return res;
  },
  { scope: "session.link" },
);
