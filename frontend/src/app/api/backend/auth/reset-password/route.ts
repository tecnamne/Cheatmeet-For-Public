import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/backend/auth/reset-password
 * Сброс пароля по токену из email
 */
export async function POST(request: NextRequest) {
  console.log("=== RESET PASSWORD API REQUEST START ===");

  try {
    // Получаем данные из тела запроса
    const body = await request.json();
    console.log("Reset password request:", {
      hasToken: !!body.token,
      tokenLength: body.token?.length,
      hasPassword: !!body.new_password,
    });

    // Валидация входных данных
    if (!body.token) {
      return NextResponse.json(
        {
          detail: [
            {
              loc: ["body", "token"],
              msg: "field required",
              type: "value_error.missing",
            },
          ],
        },
        { status: 422 },
      );
    }

    if (!body.new_password) {
      return NextResponse.json(
        {
          detail: [
            {
              loc: ["body", "new_password"],
              msg: "field required",
              type: "value_error.missing",
            },
          ],
        },
        { status: 422 },
      );
    }

    // Валидация длины пароля
    if (body.new_password.length < 8) {
      return NextResponse.json(
        { detail: "Пароль должен содержать минимум 8 символов" },
        { status: 400 },
      );
    }

    // Используем тот же базовый URL что и в других endpoints
    const backendUrl = "https://interview-copilot.example.com/api/backend/auth/reset-password";
    console.log("Backend URL:", backendUrl);

    // Пересылаем запрос на бэкенд
    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    console.log("Backend response status:", backendResponse.status);

    const responseData = await backendResponse.json();

    if (!backendResponse.ok) {
      console.error("Backend error:", responseData);
      return NextResponse.json(responseData, {
        status: backendResponse.status,
      });
    }

    console.log("Reset password successful:", responseData);
    return NextResponse.json(responseData, { status: 200 });
  } catch (error) {
    console.error("Error in reset password API:", error);
    return NextResponse.json(
      { detail: "Internal server error" },
      { status: 500 },
    );
  }
}
