import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/profile";

export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
    return res;
  },
  { scope: "profile" },
);

export const PUT = withCsrfProtection(
  async (request: NextRequest) => {
    const body = await request.json();
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "PUT", body);
    return res;
  },
  { scope: "profile" },
);
