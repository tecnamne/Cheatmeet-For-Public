import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/files/resume";

export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
    return res;
  },
  { scope: "files.resume" },
);

export const PUT = withCsrfProtection(
  async (request: NextRequest) => {
    console.log("📤 [RESUME PUT] Начало обработки запроса замены резюме");
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "PUT");
    console.log("📤 [RESUME PUT] Результат проксирования:", {
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers.entries()),
    });
    const bodyClone = res.clone();
    const bodyText = await bodyClone.text();
    console.log("📤 [RESUME PUT] Тело ответа:", bodyText.substring(0, 500));
    return res;
  },
  { scope: "files.resume" },
);

export const DELETE = withCsrfProtection(
  async (request: NextRequest) => {
    console.log("🗑️ [RESUME DELETE] Начало обработки запроса удаления резюме");
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "DELETE");
    console.log("🗑️ [RESUME DELETE] Результат проксирования:", {
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers.entries()),
    });
    const bodyClone = res.clone();
    const bodyText = await bodyClone.text();
    console.log("🗑️ [RESUME DELETE] Тело ответа:", bodyText.substring(0, 500));
    return res;
  },
  { scope: "files.resume" },
);
