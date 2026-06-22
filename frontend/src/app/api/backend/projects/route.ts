import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { createProjectSchema } from "@/lib/validations/auth";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/projects";

/**
 * Получение и создание проектов пользователя
 */
export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    console.warn("[PROJECTS-GET] Starting request handler");
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
    console.warn("[PROJECTS-GET] Response status:", res.status);
    return res;
  },
  { scope: "projects" },
);

export const POST = withCsrfProtection(
  async (request: NextRequest) => {
    const raw = await request.json().catch(() => ({}));
    const parsed = createProjectSchema.safeParse(raw);

    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".") || "root";
        if (!errors[path]) errors[path] = issue.message;
      }
      return NextResponse.json(
        {
          success: false,
          error: "Ошибка валидации",
          errors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const forwardBody: Record<string, unknown> = {
      stage_id: data.stage_id,
      vacancy_url: data.vacancy_url || null,
      vacancy_text: data.vacancy_text || null,
      job_title: data.job_title || null,
      company_name: data.company_name || null,
    };

    const res = await proxyRequestWithAuth(
      request,
      BACKEND_PATH,
      "POST",
      forwardBody,
    );
    return res;
  },
  { scope: "projects" },
);
