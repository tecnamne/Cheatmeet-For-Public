import { NextRequest, NextResponse } from "next/server";
import { ANON_SESSION_COOKIE_NAME } from "@/lib/anonSession";

/**
 * GET /api/backend/auth/csrf-token/anonymous
 * Получение анонимного CSRF токена для неавторизованных операций (логин, регистрация)
 */
export async function GET(request: NextRequest) {
  try {
    // Получаем anon_session из cookies
    const anonSession = request.cookies.get(ANON_SESSION_COOKIE_NAME)?.value;

    if (!anonSession) {
      return NextResponse.json(
        {
          error: "CSRF_SESSION_MISSING",
          message: "Анонимная сессия не найдена в cookies",
        },
        { status: 400 },
      );
    }

    console.log("🔐 Getting anonymous CSRF token for session:", anonSession);

    // Проксируем запрос к бэкенду
    const backendUrl = process.env.BACKEND_URL;
    if (!backendUrl) {
      return NextResponse.json(
        {
          error: "CSRF_CONFIG_ERROR",
          message: "Backend URL не настроен",
        },
        { status: 500 },
      );
    }

    const response = await fetch(
      `${backendUrl}/backend/auth/csrf-token/anonymous`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${ANON_SESSION_COOKIE_NAME}=${anonSession}`,
          "X-Forwarded-For":
            request.headers.get("x-forwarded-for") ||
            request.headers.get("x-real-ip") ||
            "unknown",
          "User-Agent": request.headers.get("User-Agent") || "unknown",
        },
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("🔐 Backend CSRF token error:", {
        status: response.status,
        error: errorData,
      });

      // Проброс специфичных CSRF ошибок
      if (response.status === 429) {
        return NextResponse.json(
          {
            error: "CSRF_RATE_LIMIT_EXCEEDED",
            message: "Превышен лимит запросов CSRF токенов",
            retry_after: errorData.retry_after || 60,
          },
          { status: 429 },
        );
      }

      return NextResponse.json(
        {
          error: errorData.error || "CSRF_BACKEND_ERROR",
          message: errorData.message || "Ошибка получения CSRF токена",
        },
        { status: response.status },
      );
    }

    const csrfData = await response.json();
    console.log("🔐 CSRF token obtained successfully:", {
      session_id: csrfData.session_id,
      expires_in: csrfData.expires_in,
    });

    return NextResponse.json(csrfData, { status: 200 });
  } catch (error) {
    console.error("🔐 CSRF token request failed:", error);
    return NextResponse.json(
      {
        error: "CSRF_INTERNAL_ERROR",
        message: "Внутренняя ошибка при получении CSRF токена",
      },
      { status: 500 },
    );
  }
}
