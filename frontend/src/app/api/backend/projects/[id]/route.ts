import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

/**
 * Работа с конкретным проектом пользователя
 */
export const GET = withCsrfProtection(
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

    const res = await proxyRequestWithAuth(
      `backend/projects/${projectId}`,
      request,
      { method: "GET" },
    );
    return res;
  },
  { scope: "projects" },
);

export const PUT = withCsrfProtection(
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
    const res = await proxyRequestWithAuth(
      `backend/projects/${projectId}`,
      request,
      {
        method: "PUT",
        body: body,
      },
    );
    return res;
  },
  { scope: "projects" },
);

export const DELETE = withCsrfProtection(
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

    const res = await proxyRequestWithAuth(
      `backend/projects/${projectId}`,
      request,
      {
        method: "DELETE",
      },
    );
    return res;
  },
  { scope: "projects" },
);
