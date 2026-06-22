import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ session_id: string }> },
) {
  try {
    const resolvedParams = await params;
    const sessionId = resolvedParams.session_id;

    // Получаем токен из HttpOnly cookies
    const cookieStore = await cookies();
    const token = cookieStore.get("access_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized: No token found" },
        { status: 401 },
      );
    }

    // Получаем тело запроса
    const body = await request.json();

    console.log("Sending keep-alive request to backend:", {
      sessionId,
      body,
    });

    // Проксируем запрос к бэкенду с токеном в заголовке
    const backendResponse = await fetch(
      `https://interview-copilot.example.com/api/backend/session/${sessionId}/keep-alive`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );

    console.log("Backend keep-alive response status:", backendResponse.status);

    const data = await backendResponse.json();
    console.log("Backend keep-alive response data:", data);

    if (!backendResponse.ok) {
      return NextResponse.json(data, { status: backendResponse.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Keep-alive session error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
