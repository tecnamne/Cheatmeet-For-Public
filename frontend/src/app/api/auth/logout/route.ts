import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    // Получаем токен из кук
    const authToken = request.cookies.get("access_token")?.value;

    // Если есть токен, уведомляем бэкенд о логауте
    if (authToken) {
      try {
        const backendResponse = await fetch(
          "https://interview-copilot.example.com/api/backend/auth/logout",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${authToken}`,
              "Content-Type": "application/json",
            },
          },
        );

        if (!backendResponse.ok) {
          console.warn("Backend logout warning:", backendResponse.status);
          // Продолжаем выполнение даже если бэкенд вернул ошибку
        } else {
          console.log("Backend logout success");
        }
      } catch (error) {
        console.warn("Backend logout error (continuing anyway):", error);
        // Продолжаем выполнение даже если бэкенд недоступен
      }
    }

    // Создаем ответ
    const response = NextResponse.json({
      success: true,
      message: "Успешный выход из системы",
    });

    // Удаляем токены из кук
    response.cookies.set("access_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0, // Удаляем немедленно
      path: "/",
    });

    response.cookies.set("refresh_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0, // Удаляем немедленно
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Logout API error:", error);

    // Даже в случае ошибки, удаляем куки
    const response = NextResponse.json({
      success: true,
      message: "Выход из системы (с ошибками)",
    });

    response.cookies.set("access_token", "", { maxAge: 0, path: "/" });
    response.cookies.set("refresh_token", "", { maxAge: 0, path: "/" });

    return response;
  }
}
