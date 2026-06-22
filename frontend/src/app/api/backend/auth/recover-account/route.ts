import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    // Получаем CSRF токен из заголовков
    const csrfToken = request.headers.get("X-CSRF-Token");

    if (!csrfToken) {
      return NextResponse.json(
        {
          error: "CSRF_TOKEN_MISSING",
          message: "Для данной операции требуется CSRF токен",
          code: 403,
        },
        { status: 403 },
      );
    }

    const requestBody = await request.json();

    console.log("[RECOVER_ACCOUNT] Attempting account recovery with CSRF:", {
      email: requestBody.email,
    });

    // Получаем anon_session для CSRF валидации
    const anonSession = request.cookies.get("anon_session")?.value;

    // Используем переменную окружения для backend URL
    const backendUrl = process.env.BACKEND_URL || "https://interview-copilot.example.com/api";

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

    const backendResponse = await fetch(
      `${backendUrl}/backend/auth/recover-account`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(requestBody),
      },
    );

    const responseData = await backendResponse.json();

    if (!backendResponse.ok) {
      console.error("[RECOVER_ACCOUNT] Backend error:", {
        status: backendResponse.status,
        statusText: backendResponse.statusText,
        response: responseData,
      });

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

    console.log(
      "[RECOVER_ACCOUNT] Account recovery successful for:",
      requestBody.email,
    );

    return NextResponse.json(responseData, { status: 200 });
  } catch (error) {
    console.error("[RECOVER_ACCOUNT] Server error:", error);
    return NextResponse.json(
      {
        error: "Внутренняя ошибка сервера",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
