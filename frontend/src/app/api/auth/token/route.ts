import { NextResponse } from "next/server";
import { cookies } from "next/headers";

/**
 * GET /api/auth/token - получение токена из HttpOnly кук для WebSocket подключений
 */
export async function GET() {
  try {
    console.log("🔍 [TOKEN-API] GET /api/auth/token - запрос токена");

    const cookieStore = await cookies();
    // Исправлено: ищем access_token вместо authToken (как устанавливает login)
    const token = cookieStore.get("access_token")?.value;
    const allCookies = cookieStore.getAll();

    console.log("🔍 [TOKEN-API] Доступные cookies:", {
      accessTokenExists: !!token,
      tokenLength: token?.length,
      allCookieNames: allCookies.map((c) => c.name),
      cookieCount: allCookies.length,
    });

    if (!token) {
      console.log("🔍 [TOKEN-API] access_token не найден, возвращаем 401");
      return NextResponse.json({ error: "Token not found" }, { status: 401 });
    }

    console.log(
      "🔍 [TOKEN-API] access_token найден, возвращаем успешный ответ",
    );
    return NextResponse.json({ token });
  } catch (error) {
    console.error("Failed to get token from cookies:", error);
    return NextResponse.json({ error: "Failed to get token" }, { status: 500 });
  }
}
