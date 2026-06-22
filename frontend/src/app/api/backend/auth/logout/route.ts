import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/auth/logout";

export const POST = withCsrfProtection(
  async (request: NextRequest) => {
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "POST");
    return res;
  },
  { scope: "auth.logout" },
);
