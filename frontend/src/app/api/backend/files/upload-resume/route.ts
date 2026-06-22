import { NextRequest } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";
import { withCsrfProtection } from "@/lib/server/withCsrfProtection";

const BACKEND_PATH = "backend/files/upload-resume";

export const POST = withCsrfProtection(
  async (request: NextRequest) => {
    const res = await proxyRequestWithAuth(request, BACKEND_PATH, "POST");
    return res;
  },
  { scope: "files.upload" },
);
