import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

/**
 * GET /api/backend/auth/csrf-token
 * Получение CSRF токена для авторизованного пользователя
 *
 * Использует proxyRequestWithAuth для автоматического refresh токенов при 401
 *
 * Возвращает:
 * - csrf_token: Токен для защиты от CSRF атак
 * - expires_at: Unix timestamp истечения
 * - expires_in: Время жизни в секундах
 * - user_guid: GUID пользователя
 */
export async function GET(request: NextRequest) {
  console.log(
    "🔐 [CSRF-TOKEN] Requesting authenticated CSRF token (with auto-refresh on 401)",
  );

  // proxyRequestWithAuth автоматически:
  // 1. Получает access_token из cookies
  // 2. Делает запрос к бэкенду с Authorization заголовком
  // 3. При 401 - автоматически делает refresh через refresh_token
  // 4. Повторяет запрос с новым access_token
  // 5. Обновляет cookies с новыми токенами
  const response = await proxyRequestWithAuth(
    "backend/auth/csrf-token",
    request,
    { method: "GET" },
  );

  console.log("🔐 [CSRF-TOKEN] Response headers:", {
    "set-cookie": response.headers.get("set-cookie"),
    "x-middleware-set-cookie": response.headers.get("x-middleware-set-cookie"),
    status: response.status,
  });

  return response;
}
