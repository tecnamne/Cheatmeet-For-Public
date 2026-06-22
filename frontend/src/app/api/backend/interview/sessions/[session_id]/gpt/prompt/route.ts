import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ session_id: string }> },
) {
  try {
    const resolvedParams = await params;
    const sessionId = resolvedParams.session_id;

    // Получаем токен из HttpOnly cookies (используем cookies() от Next.js для сервера)
    const cookieStore = await cookies();
    const token = cookieStore.get("authToken")?.value;

    if (!token) {
      return NextResponse.json(
        { detail: "Could not validate credentials" },
        { status: 401 },
      );
    }

    // Получаем данные из FormData
    const formData = await request.formData();
    const prompt = formData.get("prompt") as string;
    console.log("GPT prompt request:", { sessionId, prompt });

    // Валидация обязательных полей
    if (!prompt) {
      return NextResponse.json(
        { detail: "prompt is required" },
        { status: 422 },
      );
    }

    // Формируем URL для бэкенда
    const backendUrl = `https://interview-copilot.example.com/api/backend/interview/sessions/${sessionId}/gpt/prompt`;
    console.log("Backend URL:", backendUrl);

    // Создаем FormData для отправки на бэкенд
    const backendFormData = new FormData();
    backendFormData.append("prompt", prompt);

    // Пересылаем запрос на бэкенд
    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        // Не указываем Content-Type для FormData
      },
      body: backendFormData,
    });

    console.log("Backend response status:", backendResponse.status);

    const responseData = await backendResponse.json();

    if (!backendResponse.ok) {
      console.error("Backend GPT error:", responseData);
      return NextResponse.json(responseData, {
        status: backendResponse.status,
      });
    }

    console.log("GPT response success:", responseData);
    return NextResponse.json(responseData);
  } catch (error) {
    console.error("GPT API proxy error:", error);
    return NextResponse.json(
      {
        detail: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}
