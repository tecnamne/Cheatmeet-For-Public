import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";
import { csrfLogger } from "@/lib/loggers/csrfLogger";

function genReqId() {
  return (
    "sess_act_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 8)
  );
}

const BACKEND_PATH = "backend/session/active";

export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    const rid = genReqId();
    const startedAt = Date.now();
    csrfLogger.info("Получен запрос активных сессий", {
      rid,
      method: "GET",
      path: request.nextUrl.pathname,
    });
    try {
      const result = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
      csrfLogger.debug("Активные сессии успешно получены", {
        rid,
        status: result.status,
        duration: Date.now() - startedAt,
      });
      return result;
    } catch (error) {
      csrfLogger.error("Ошибка при получении активных сессий", {
        rid,
        error,
      });
      return NextResponse.json(
        { success: false, error: "Ошибка получения активных сессий", rid },
        { status: 500 },
      );
    }
  },
  { scope: "session.active" },
);
