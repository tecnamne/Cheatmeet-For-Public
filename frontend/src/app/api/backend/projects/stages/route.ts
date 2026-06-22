import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/projects/stages";

/**
 * Получение доступных этапов проекта
 */
export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
    return res;
  },
  { scope: "projects.stages" },
);
