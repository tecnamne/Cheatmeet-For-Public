import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

const BACKEND_PATH = "backend/auth/refresh";

/**
 * Обновление access токена через refresh токен
 *
 * ⚠️ БЕЗ CSRF ЗАЩИТЫ - защита обеспечивается:
 * 1. refresh_token в HttpOnly cookie (недоступен JavaScript, SameSite=Strict)
 * 2. Origin/Referer validation на бэкенде
 * 3. Token rotation (одноразовое использование)
 * 4. Reuse detection (автоматический logout всех сессий при повторном использовании)
 * 5. Device binding через X-Device-Id header
 *
 * Backend требования:
 * - refresh_token ТОЛЬКО из HttpOnly cookie (body должен быть пустым {})
 * - Обязательные headers: Origin (домен из whitelist)
 * - Опциональные headers: X-Device-Id (привязка к устройству)
 * - Cookie атрибуты: Path=/api/backend/auth/refresh, HttpOnly, Secure, SameSite=Strict
 *
 * Reuse Detection:
 * Если токен уже использован → 401 + revoke всех сессий пользователя
 */
export async function POST(request: NextRequest) {
  // Бэкенд принимает refresh_token ТОЛЬКО из cookie, body должен быть пустым
  const emptyBody = {};

  const res = await proxyRequestWithAuth(
    request,
    BACKEND_PATH,
    "POST",
    emptyBody,
  );
  return res;
}
