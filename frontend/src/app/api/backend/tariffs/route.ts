import { NextResponse } from "next/server";
import { cookies } from "next/headers";

function genReqId() {
  return (
    "tariff_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 8)
  );
}

export async function GET(request: Request) {
  const rid = genReqId();
  const startedAt = Date.now();
  console.log(`🔍 GET /api/backend/tariffs start rid=${rid}`);
  try {
    // Получаем токен из HttpOnly cookies (опционально для тарифов)
    const cookieStore = await cookies();
    const token = cookieStore.get("authToken")?.value;

    const backendUrl = process.env.BACKEND_URL || "http://localhost:8000";
    const fullUrl = `${backendUrl}/backend/tariffs`;

    console.log(
      `🌐 Fetching tariffs rid=${rid} url=${fullUrl} hasToken=${!!token}`,
    );

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    // Добавляем Origin заголовок для FastAPI CSRF защиты
    // Если BACKEND_URL указывает на продакшн - всегда используем продакшн Origin
    const isProductionBackend = backendUrl.includes("interview-copilot.example.com");

    let origin: string;
    if (isProductionBackend) {
      // Для продакшн бэкенда всегда используем продакшн Origin
      origin = "https://interview-copilot.example.com";
      console.log(
        `🔐 Using production Origin for production backend rid=${rid}`,
      );
    } else {
      // Для локального бэкенда извлекаем реальный Origin
      const requestHeaders = new Headers(request.headers);
      origin = requestHeaders.get("origin") || "http://localhost:3000";

      // Если origin передан как полный URL, извлекаем только origin часть
      if (!origin.startsWith("http://") && !origin.startsWith("https://")) {
        const referer = requestHeaders.get("referer");
        if (referer) {
          const refererUrl = new URL(referer);
          origin = refererUrl.origin;
        }
      }
      console.log(`🔐 Using local Origin rid=${rid} origin=${origin}`);
    }

    headers["Origin"] = origin;

    // Добавляем авторизацию если токен есть
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
      console.log(`🔑 Using token for tariffs request rid=${rid}`);
    } else {
      console.log(
        `🔓 No token found, making unauthenticated tariffs request rid=${rid}`,
      );
    }

    // Проксируем запрос к FastAPI бэкенду
    const backendResponse = await fetch(fullUrl, {
      method: "GET",
      headers,
      // Добавляем таймаут чтобы не висеть вечно
      signal: AbortSignal.timeout(10000), // 10 секунд
    });

    console.log(
      `📡 Backend response rid=${rid} status=${backendResponse.status} statusText=${backendResponse.statusText}`,
    );

    // Пытаемся распарсить JSON, даже если статус не OK
    let data: Record<string, unknown> | { error: string; detail: string };
    const contentType = backendResponse.headers.get("content-type");
    console.log(`📄 Response Content-Type rid=${rid}: ${contentType}`);

    if (contentType?.includes("application/json")) {
      data = await backendResponse.json();
      console.log(
        `📦 Backend response data rid=${rid} preview=${JSON.stringify(data).slice(0, 300)}`,
      );
    } else {
      const text = await backendResponse.text();
      console.log(
        `📝 Backend response text rid=${rid} preview=${text.slice(0, 300)}`,
      );
      data = {
        error: "Non-JSON response from backend",
        detail: text.slice(0, 500),
      };
    }

    if (!backendResponse.ok) {
      console.error(
        `❌ Backend returned error rid=${rid} status=${backendResponse.status} data=${JSON.stringify(data).slice(0, 200)}`,
      );
      return NextResponse.json(data, { status: backendResponse.status });
    }

    console.log(
      `✅ GET /api/backend/tariffs success rid=${rid} dt=${Date.now() - startedAt}ms`,
    );
    return NextResponse.json(data);
  } catch (error) {
    console.error(`💥 Get tariffs EXCEPTION rid=${rid}:`, {
      name: error instanceof Error ? error.name : "Unknown",
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack?.slice(0, 500) : undefined,
      backendUrl: process.env.BACKEND_URL,
    });
    return NextResponse.json(
      {
        error: "Internal server error",
        rid,
        detail: error instanceof Error ? error.message : "Unknown error",
        backendUrl: process.env.BACKEND_URL,
      },
      { status: 500 },
    );
  }
}
