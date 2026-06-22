import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";
import { csrfLogger } from "@/lib/loggers/csrfLogger";

function genReqId() {
  return (
    "sess_hist_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 8)
  );
}

const BACKEND_PATH = "backend/session/history";

export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    const rid = genReqId();
    const startedAt = Date.now();
    csrfLogger.info("Получен запрос истории сессий", {
      rid,
      method: "GET",
      path: request.nextUrl.pathname,
    });
    try {
      const result = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
      csrfLogger.debug("История сессий успешно получена", {
        rid,
        status: result.status,
        duration: Date.now() - startedAt,
      });
      return result;
    } catch (error) {
      csrfLogger.error("Ошибка при получении истории сессий", {
        rid,
        error,
      });
      return NextResponse.json(
        { success: false, error: "Ошибка получения истории сессий", rid },
        { status: 500 },
      );
    }
  },
  { scope: "session.history" },
);
