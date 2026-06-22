import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/files/resume/download";

export const GET = withCsrfProtection(
  async (request: NextRequest) => {
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "GET");
    return res;
  },
  { scope: "files.resume" },
);
