import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/backend/auth/forgot-password
 * Запрос на восстановление пароля через email с CSRF защитой
 */
export async function POST(request: NextRequest) {
  console.log("=== FORGOT PASSWORD API REQUEST START ===");

  try {
    // Получаем CSRF токен из заголовков
    const csrfToken = request.headers.get("X-CSRF-Token");

    if (!csrfToken) {
      console.log("❌ CSRF токен отсутствует в запросе");
      return NextResponse.json(
        {
          error: "CSRF_TOKEN_MISSING",
          message: "Для данной операции требуется CSRF токен",
          code: 403,
        },
        { status: 403 },
      );
    }

    console.log("📨 Получен запрос на восстановление пароля с CSRF токеном");

    // Получаем данные из тела запроса
    const body = await request.json();
    console.log(
      "📧 Email из запроса:",
      body.email ? body.email.substring(0, 5) + "***" : "undefined",
    );

    // Валидация входных данных
    if (!body.email) {
      console.log("❌ Email отсутствует в запросе");
      return NextResponse.json(
        {
          detail: [
            {
              loc: ["body", "email"],
              msg: "field required",
              type: "value_error.missing",
            },
          ],
        },
        { status: 422 },
      );
    }

    // Базовая валидация email формата
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      console.log("❌ Неверный формат email:", body.email);
      return NextResponse.json(
        {
          detail: [
            {
              loc: ["body", "email"],
              msg: "invalid email format",
              type: "value_error.email",
            },
          ],
        },
        { status: 422 },
      );
    }

    console.log("✅ Валидация прошла успешно");

    // Получаем anon_session для CSRF валидации
    const anonSession = request.cookies.get("anon_session")?.value;

    // Используем переменную окружения для backend URL
    const backendUrl = process.env.BACKEND_URL;
    if (!backendUrl) {
      console.log("❌ Backend URL не настроен");
      return NextResponse.json(
        { error: "Backend URL не настроен" },
        { status: 500 },
      );
    }

    const fullBackendUrl = `${backendUrl}/backend/auth/forgot-password`;
    console.log("🔗 Отправляем запрос на бэкенд:", fullBackendUrl);

    const headers: HeadersInit = {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
      "X-Forwarded-For":
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip") ||
        "unknown",
      "User-Agent": request.headers.get("User-Agent") || "unknown",
    };

    // Добавляем anon_session если есть
    if (anonSession) {
      headers["Cookie"] = `anon_session=${anonSession}`;
    }

    // Пересылаем запрос на бэкенд
    const backendResponse = await fetch(fullBackendUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    console.log("📡 Ответ от бэкенда:", {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      ok: backendResponse.ok,
    });

    console.log("📡 Ответ от бэкенда:", {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      ok: backendResponse.ok,
    });

    const responseData = await backendResponse.json();
    console.log("📄 Данные ответа от бэкенда:", responseData);

    if (!backendResponse.ok) {
      console.error("❌ Ошибка бэкенда:", responseData);

      // Проброс CSRF специфичных ошибок
      if (responseData.error && responseData.error.startsWith("CSRF_")) {
        return NextResponse.json(responseData, {
          status: backendResponse.status,
        });
      }

      return NextResponse.json(responseData, {
        status: backendResponse.status,
      });
    }

    console.log("✅ Запрос к бэкенду успешен");
    return NextResponse.json(responseData, { status: 200 });
  } catch (error) {
    console.error("❌ Критическая ошибка в API:", error);
    return NextResponse.json(
      { detail: "Internal server error" },
      { status: 500 },
    );
  }
}
