import { NextRequest, NextResponse } from "next/server";
import { csrfConfig, type CsrfScope } from "@/lib/csrfConfig";
import { csrfLogger } from "@/lib/loggers/csrfLogger";

/** The header our backend expects for CSRF tokens. */
const CSRF_HEADER = "x-csrf-token";

export interface WithCsrfOptions {
  /** Logical scope that determines allowed methods and token fetch mode. */
  scope: CsrfScope;
  /** Allows opting-out from header requirement when only method guard is needed. */
  requireToken?: boolean;
}

export type RouteHandler<T extends unknown[] = unknown[]> = (
  request: NextRequest,
  ...args: T
) => Promise<NextResponse> | NextResponse;

/**
 * Wraps Next.js route handlers with CSRF validation rules so backend proxies
 * consistently enforce header presence and permitted HTTP methods.
 */
export const withCsrfProtection = <T extends unknown[]>(
  handler: RouteHandler<T>,
  options: WithCsrfOptions,
): RouteHandler<T> => {
  const config = csrfConfig.get(options.scope);

  return async (request: NextRequest, ...args: T) => {
    csrfLogger.debug("Проверка CSRF на сервере", {
      scope: options.scope,
      method: request.method,
      path: request.nextUrl.pathname,
    });

    if (options.requireToken !== false) {
      const csrfToken = request.headers.get(CSRF_HEADER);
      if (!csrfToken || csrfToken.trim().length === 0) {
        // Reject the request early to avoid touching the backend with invalid data.
        csrfLogger.warn("CSRF токен отсутствует в запросе", {
          scope: options.scope,
          method: request.method,
          path: request.nextUrl.pathname,
        });
        return NextResponse.json(
          {
            success: false,
            error: "CSRF token required",
            error_code: "CSRF_TOKEN_MISSING",
            message: "Не найден CSRF токен в заголовках запроса",
          },
          { status: 403 },
        );
      }
    }

    if (config.methods.length > 0) {
      const expected = config.methods.map((method) => method.toUpperCase());
      const currentMethod = request.method.toUpperCase();
      if (!expected.includes(currentMethod)) {
        // Hard fail if a client tries to access the scope with an unexpected verb.
        csrfLogger.warn("Метод запроса не разрешён для CSRF scope", {
          scope: options.scope,
          method: currentMethod,
          expected,
        });
        return NextResponse.json(
          {
            success: false,
            error: "Method not allowed",
            error_code: "METHOD_NOT_ALLOWED",
            message:
              "Метод запроса не поддерживается для CSRF защищённого эндпоинта",
          },
          { status: 405 },
        );
      }
    }

    csrfLogger.debug("CSRF проверка пройдена успешно", {
      scope: options.scope,
      method: request.method,
      path: request.nextUrl.pathname,
    });
    return handler(request, ...args);
  };
};
