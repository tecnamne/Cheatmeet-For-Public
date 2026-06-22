import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
  console.log("🔍 Проверка статуса авторизации");

  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("access_token")?.value;
    const refreshToken = cookieStore.get("refresh_token")?.value;

    // Детальная диагностика для отладки
    console.log("📋 Состояние cookies:");
    console.log("- access_token:", !!accessToken ? "найден" : "не найден");
    console.log("- refresh_token:", !!refreshToken ? "найден" : "не найден");
    console.log(
      "- Все cookies:",
      cookieStore.getAll().map((c) => c.name),
    );

    if (!accessToken) {
      return NextResponse.json(
        {
          authenticated: false,
          reason: "No access token",
          hasRefreshToken: !!refreshToken,
        },
        { status: 401 },
      );
    }

    // Проверяем токен на бэкенде
    const backendResponse = await fetch(
      "https://interview-copilot.example.com/api/backend/profile",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    console.log("📊 Проверка токена на бэкенде:", {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
    });

    if (backendResponse.ok) {
      return NextResponse.json({
        authenticated: true,
        tokenValid: true,
      });
    } else if (backendResponse.status === 401) {
      return NextResponse.json(
        {
          authenticated: false,
          reason: "Token expired",
          hasRefreshToken: !!refreshToken,
        },
        { status: 401 },
      );
    } else {
      return NextResponse.json(
        {
          authenticated: false,
          reason: "Backend error",
          backendStatus: backendResponse.status,
        },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("❌ Ошибка проверки статуса авторизации:", error);
    return NextResponse.json(
      {
        authenticated: false,
        reason: "Internal error",
      },
      { status: 500 },
    );
  }
}
