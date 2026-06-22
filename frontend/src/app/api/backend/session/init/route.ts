import { NextRequest, NextResponse } from "next/server";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

async function initSessionHandler(request: NextRequest) {
  try {
    // Получаем тело запроса для валидации бизнес-логики
    const body = await request.json();
    console.log("Session init request:", body);

    // Валидация обязательных полей (сохранение бизнес-логики)
    if (!body.user_guid || !body.position) {
      return NextResponse.json(
        { detail: "user_guid and position are required" },
        { status: 422 },
      );
    }

    // Используем стандартный проксирующий механизм
    return await proxyRequestWithAuth(
      request,
      "backend/session/init",
      "POST",
      body,
    );
  } catch (error) {
    console.error("Error in session init API:", error);
    return NextResponse.json(
      { detail: "Internal server error" },
      { status: 500 },
    );
  }
}

export const POST = withCsrfProtection(initSessionHandler, {
  scope: "session.init",
});
