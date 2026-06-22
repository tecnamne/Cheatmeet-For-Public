import { NextRequest, NextResponse } from "next/server";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

/**
 * PUT /api/backend/auth/change-password
 * Изменение пароля пользователя с CSRF защитой
 */
async function changePasswordHandler(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    return await proxyRequestWithAuth(
      request,
      "backend/auth/change-password",
      "PUT",
      body,
    );
  } catch (error) {
    console.error("Error in change password API:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export const PUT = withCsrfProtection(changePasswordHandler, {
  scope: "auth.change-password",
});
