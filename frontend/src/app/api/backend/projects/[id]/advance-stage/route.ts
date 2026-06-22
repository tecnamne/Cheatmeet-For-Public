import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

/**
 * Переход проекта на следующий этап
 */
export const POST = withCsrfProtection(
  async (
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    const resolvedParams = await params;
    const projectId = resolvedParams.id;

    if (!projectId || projectId.trim() === "") {
      return NextResponse.json(
        {
          success: false,
          error: "Отсутствует идентификатор проекта",
        },
        { status: 400 },
      );
    }

    const body = await request.json();

    // Валидация обязательных полей
    if (!body.stage_id) {
      return NextResponse.json(
        {
          detail: "Отсутствует stage_id",
        },
        { status: 400 },
      );
    }

    const res = await proxyRequestWithAuth(
      `backend/projects/${projectId}/advance-stage`,
      request,
      {
        method: "POST",
        body: body,
      },
    );
    return res;
  },
  { scope: "projects" },
);
