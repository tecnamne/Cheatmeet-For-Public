import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

export const GET = withCsrfProtection(
  async (
    request: NextRequest,
    context: { params: Promise<{ session_id: string }> },
  ) => {
    const { session_id } = await context.params;
    const BACKEND_PATH = `backend/session/${session_id}/notes`;

    console.log("📝 [GET /api/backend/session/:id/notes] Запрос заметок:", {
      session_id,
      backend_path: BACKEND_PATH,
      url: request.url,
      headers: {
        authorization: request.headers.get("authorization")
          ? "Bearer ***"
          : "отсутствует",
        "x-csrf-token": request.headers.get("x-csrf-token")
          ? "***"
          : "отсутствует",
      },
    });

    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");

    const responseClone = res.clone();
    const responseText = await responseClone.text();

    console.log("📝 [GET /api/backend/session/:id/notes] Ответ от бэкенда:", {
      session_id,
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers.entries()),
      body_preview: responseText.substring(0, 200),
    });

    return res;
  },
  { scope: "session.notes" },
);
