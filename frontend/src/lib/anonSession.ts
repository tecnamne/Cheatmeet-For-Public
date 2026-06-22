export const ANON_SESSION_COOKIE_NAME = "anon_session";
export const ANON_SESSION_TTL_SECONDS = 1800;

export function generateAnonSessionId(): string {
  return (
    "anon_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 12)
  );
}

export function buildAnonSessionCookieOptions(isSecure: boolean) {
  return {
    httpOnly: false,
    secure: isSecure,
    sameSite: "strict" as const,
    maxAge: ANON_SESSION_TTL_SECONDS,
    path: "/" as const,
  };
}
