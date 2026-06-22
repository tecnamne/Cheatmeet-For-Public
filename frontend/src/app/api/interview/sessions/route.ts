import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Получаем токен из HttpOnly cookies (используем cookies() от Next.js для сервера)
    const cookieStore = await cookies();
    const token = cookieStore.get("access_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Could not validate credentials" },
        { status: 401 },
      );
    }

    console.log("🚀 Proxy request to backend:", {
      url: "https://interview-copilot.example.com/api/backend/interview/sessions",
      body,
      hasToken: !!token,
    });

    // Проверяем обязательные поля
    if (!body.position || !body.company || !body.interview_type) {
      console.error("❌ Missing required fields:", body);
      return NextResponse.json(
        { error: "Missing required fields: position, company, interview_type" },
        { status: 400 },
      );
    }

    const response = await fetch(
      "https://interview-copilot.example.com/api/backend/interview/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "NextJS-Proxy/1.0",
        },
        body: JSON.stringify(body),
      },
    );

    const responseData = await response.text();

    console.log("📥 Backend response:", {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
      bodyLength: responseData.length,
      bodyPreview:
        responseData.slice(0, 200) + (responseData.length > 200 ? "..." : ""),
    });

    // Если ответ не JSON, возвращаем как есть
    let jsonData;
    try {
      jsonData = JSON.parse(responseData);
    } catch (parseError) {
      console.error("❌ Failed to parse JSON:", parseError);
      return new NextResponse(responseData, {
        status: response.status,
        headers: {
          "Content-Type": response.headers.get("content-type") || "text/plain",
        },
      });
    }

    if (!response.ok) {
      console.error("❌ Backend returned error:", jsonData);
    } else {
      console.log("✅ Session created successfully:", jsonData);
    }

    return NextResponse.json(jsonData, {
      status: response.status,
    });
  } catch (error) {
    console.error("💥 Proxy error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 },
    );
  }
}
