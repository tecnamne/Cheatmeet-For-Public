import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

export const GET = withCsrfProtection(
  async (
    request: NextRequest,
    context: { params: Promise<{ session_id: string }> },
  ) => {
    const { session_id } = await context.params;
    const BACKEND_PATH = `backend/session/${session_id}`;

    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
    return res;
  },
  { scope: "session.detail" },
);

export const DELETE = withCsrfProtection(
  async (
    request: NextRequest,
    context: { params: Promise<{ session_id: string }> },
  ) => {
    const { session_id } = await context.params;
    const BACKEND_PATH = `backend/session/${session_id}`;

    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "DELETE");
    return res;
  },
  { scope: "session.close" },
);

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}
