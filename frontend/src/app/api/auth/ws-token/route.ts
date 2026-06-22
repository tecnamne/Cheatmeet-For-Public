import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

/**
 * POST /api/auth/ws-token
 * Получение эфемерного токена для WebSocket подключения
 *
 * Принимает:
 * - session_id: number (ID сессии интервью)
 * - channel: "chat" | "transcription" | "candidate-transcription"
 *
 * Возвращает:
 * - token: string (JWT токен для WebSocket, время жизни 120 сек)
 * - expires_in: number (время жизни в секундах)
 */

const wsTokenRequestSchema = z.object({
  session_id: z
    .string({ required_error: "Укажите session_id" })
    .min(1, "session_id не может быть пустым"),
  channel: z.enum(["chat", "transcription", "candidate-transcription"], {
    required_error: "Укажите channel",
    invalid_type_error: "Неверный тип channel",
  }),
});

export async function POST(request: NextRequest) {
  const rid = `wst_${Math.random().toString(36).substring(2, 8)}_${Math.random().toString(36).substring(2, 8)}`;

  try {
    // Парсим и валидируем тело запроса
    let requestBody;
    try {
      const bodyText = await request.text();
      if (!bodyText.trim()) {
        throw new Error("Пустое тело запроса");
      }

      const parsedBody = JSON.parse(bodyText);
      const validationResult = wsTokenRequestSchema.safeParse(parsedBody);

      if (!validationResult.success) {
        console.error(
          `❌ WebSocket token validation error rid=${rid}:`,
          validationResult.error.errors,
        );
        return NextResponse.json(
          {
            error: "Неверные параметры запроса",
            details: validationResult.error.errors
              .map((e) => e.message)
              .join(", "),
          },
          { status: 400 },
        );
      }

      requestBody = validationResult.data;
    } catch (parseError) {
      console.error(`❌ WebSocket token parse error rid=${rid}:`, parseError);
      return NextResponse.json(
        { error: "Неверный формат JSON" },
        { status: 400 },
      );
    }

    // Проксируем запрос на бэкенд для получения настоящего токена
    const backendResponse = await proxyRequestWithAuth(
      "backend/auth/ws-token",
      request,
      {
        method: "POST",
        body: requestBody,
      },
    );

    // Логируем только ошибки
    if (backendResponse.status !== 200) {
      console.error(
        `❌ WebSocket token backend error rid=${rid}: HTTP ${backendResponse.status}`,
      );
    }

    return backendResponse;
  } catch (error) {
    console.error(`❌ WebSocket token critical error rid=${rid}:`, error);

    return NextResponse.json(
      {
        error: "Внутренняя ошибка сервера",
        details: error instanceof Error ? error.message : "Неизвестная ошибка",
      },
      { status: 500 },
    );
  }
}
