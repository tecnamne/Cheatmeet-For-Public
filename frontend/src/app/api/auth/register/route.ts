import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const name = formData.get("name") as string;

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Email, пароль и имя обязательны" },
        { status: 400 },
      );
    }

    // Отправляем запрос на бэкенд для регистрации
    const params = new URLSearchParams({
      email: email,
      password: password,
      name: name,
    });

    const backendResponse = await fetch(
      `https://interview-copilot.example.com/api/backend/auth/register?${params.toString()}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "",
      },
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error(
        "Backend register error:",
        backendResponse.status,
        errorText,
      );

      let errorMessage = "Ошибка регистрации";
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch {
        if (backendResponse.status === 409) {
          errorMessage = "Пользователь с таким email уже существует";
        } else if (backendResponse.status >= 500) {
          errorMessage = "Ошибка сервера";
        }
      }

      return NextResponse.json(
        { error: errorMessage },
        { status: backendResponse.status },
      );
    }

    const data = await backendResponse.json();
    console.log("📋 Полный ответ FastAPI бэкенда при регистрации:", data);

    // Проверяем, есть ли ограничения на регистрацию
    if (data.limits_exceeded) {
      return NextResponse.json({
        limits_exceeded: true,
        message:
          data.message ||
          "Вы добавлены в очередь. Мы уведомим вас, когда регистрация будет доступна.",
      });
    }

    console.log("Backend register success:", {
      user_id: data.user_id,
      has_token: !!data.access_token,
    });

    // Если при регистрации сразу возвращается токен, сохраняем его
    if (data.access_token) {
      const response = NextResponse.json({
        success: true,
        access_token: data.access_token, // Возвращаем токен для клиентской совместимости
        user: {
          id: data.user_id || email,
          email: email,
          name: name,
        },
      });

      // Устанавливаем токены в HttpOnly куки
      response.cookies.set("access_token", data.access_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 86400, // 24 часа
        path: "/",
      });

      if (data.refresh_token) {
        response.cookies.set("refresh_token", data.refresh_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 604800, // 7 дней
          path: "/",
        });
      }

      return response;
    } else {
      // Регистрация прошла успешно, но нужно авторизоваться отдельно
      return NextResponse.json({
        success: true,
        message: "Регистрация прошла успешно. Теперь войдите в систему.",
        user: {
          id: data.user_id || email,
          email: email,
          name: name,
        },
      });
    }
  } catch (error) {
    console.error("Register API error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 },
    );
  }
}
