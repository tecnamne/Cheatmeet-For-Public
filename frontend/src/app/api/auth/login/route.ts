import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email и пароль обязательны" },
        { status: 400 },
      );
    }

    // Отправляем запрос на бэкенд
    const backendFormData = new FormData();
    backendFormData.append("username", email); // бэкенд ожидает username
    backendFormData.append("password", password);

    const backendResponse = await fetch(
      "https://interview-copilot.example.com/api/backend/auth/login",
      {
        method: "POST",
        body: backendFormData,
      },
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error("Backend auth error:", backendResponse.status, errorText);

      let errorMessage = "Ошибка авторизации";
      if (backendResponse.status === 401) {
        errorMessage = "Неверный email или пароль";
      } else if (backendResponse.status >= 500) {
        errorMessage = "Ошибка сервера";
      }

      return NextResponse.json(
        { error: errorMessage },
        { status: backendResponse.status },
      );
    }

    const data = await backendResponse.json();
    console.log("📋 Полный ответ FastAPI бэкенда при авторизации:", data);

    // Проверяем, находится ли пользователь в очереди
    if (data.access_token === null && data.action === "queue_notification") {
      return NextResponse.json({
        access_token: null,
        action: "queue_notification",
        message:
          data.message ||
          "Вы находитесь в очереди. Мы уведомим вас, когда авторизация будет доступна.",
      });
    }

    const backendUserId = data.user?.id || data.user_id || email;
    console.log("Backend auth success:", {
      user_id: backendUserId,
      has_token: !!data.access_token,
    });

    if (!data.access_token) {
      return NextResponse.json(
        { error: "Токен не получен от сервера" },
        { status: 500 },
      );
    }

    // Создаем ответ с пользовательскими данными и токеном для обратной совместимости
    const response = NextResponse.json({
      success: true,
      access_token: data.access_token, // Возвращаем токен для клиентской совместимости
      user: {
        id: backendUserId,
        email: email,
        name: (data.user && data.user.name) || data.name || email,
      },
    });

    // Устанавливаем токены в HttpOnly куки
    // Access token (24 часа)
    response.cookies.set("access_token", data.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 86400, // 24 часа
      path: "/",
    });

    // Refresh token если есть (7 дней)
    if (data.refresh_token) {
      response.cookies.set("refresh_token", data.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 604800, // 7 дней
        path: "/",
      });
    }

    console.log("auth cookies set", {
      hasAuth: !!data.access_token,
      hasRefresh: !!data.refresh_token,
    });

    return response;
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 },
    );
  }
}
