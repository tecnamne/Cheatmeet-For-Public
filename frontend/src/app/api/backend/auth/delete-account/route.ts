import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/auth/delete-account";

/**
 * Мягкое удаление аккаунта пользователя с возможностью восстановления в течение 6 месяцев
 */
export const DELETE = withCsrfProtection(
  async (request: NextRequest) => {
    // ✅ СОХРАНЯЕМ бизнес-логику: получаем данные из body (password, reason)
    const body = await request.json();

    const res = await proxyRequestWithAuth(
      request,
      BACKEND_PATH,
      "DELETE",
      body,
    );
    return res;
  },
  { scope: "auth.delete-account" },
);
