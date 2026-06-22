import { NextRequest, NextResponse } from "next/server";
import { proxyRequestWithAuth } from "@/lib/tokenHelper";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  const backendPath = `backend/${resolvedParams.path.join("/")}`;
  return proxyRequestWithAuth(backendPath, request, { method: "GET" });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  const backendPath = `backend/${resolvedParams.path.join("/")}`;

  // Parse body for POST requests
  let body: Record<string, unknown> | undefined;
  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      body = await request.json();
    }
  } catch {
    // If body parsing fails, let proxyRequestWithAuth handle it
  }

  return proxyRequestWithAuth(backendPath, request, { method: "POST", body });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  const backendPath = `backend/${resolvedParams.path.join("/")}`;

  // Parse body for PUT requests
  let body: Record<string, unknown> | undefined;
  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      body = await request.json();
    }
  } catch {
    // If body parsing fails, let proxyRequestWithAuth handle it
  }

  return proxyRequestWithAuth(backendPath, request, { method: "PUT", body });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  const backendPath = `backend/${resolvedParams.path.join("/")}`;
  return proxyRequestWithAuth(backendPath, request, { method: "DELETE" });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}
