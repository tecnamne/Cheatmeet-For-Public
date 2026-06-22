import { NextResponse } from "next/server";

// Debug логирование для отладки продакшн проблем
const debugLog = (message, data) => {
  console.warn(message, data);
};

// Список разрешенных доменов для CSRF защиты
const ALLOWED_ORIGINS = [
  "https://interview-copilot.example.com",
  "https://www.interview-copilot.example.com",
  // В разработке разрешаем localhost
  ...(process.env.NODE_ENV === "development"
    ? ["http://localhost:3000", "http://127.0.0.1:3000"]
    : []),
];

// Функция проверки Origin/Referrer заголовков
function validateOrigin(request) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const { pathname } = request.nextUrl;

  // Исключения - страницы, которые не требуют CSRF проверки
  const excludedPaths = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/recover-account",
    "/auth/",
    "/api/auth/",
    "/api/debug/",
    "/_next/",
    "/favicon.ico",
    "/videos/",
    // Убраны '/api/profile' и '/api/backend' - они должны быть защищены от CSRF
    // Logout работает через безопасный '/api/auth/logout' который уже исключен выше
  ];

  // Проверяем исключения
  const isExcluded = excludedPaths.some((path) => pathname.startsWith(path));
  if (isExcluded) {
    return true; // Исключенные пути пропускаем без проверки
  }

  // Публичные API роуты, которые не требуют CSRF защиты
  const publicApiRoutes = [
    "/api/auth/",
    "/api/debug/",
    "/api/backend/tariffs", // Публичный endpoint для получения тарифов
  ];

  // Проверяем, является ли роут публичным API
  // Для маршрутов с / в конце - префикс, для остальных - точное совпадение
  const isPublicApi = publicApiRoutes.some((route) => {
    if (route.endsWith("/")) {
      return pathname.startsWith(route);
    }
    return pathname === route;
  });
  if (isPublicApi) {
    return true; // Публичные API роуты пропускаем без проверки
  }

  // Более строгая проверка для API роутов
  const isApiRoute = pathname.startsWith("/api/");

  // Для GET запросов проверяем только если есть Referer
  if ((request.method === "GET" || request.method === "HEAD") && !isApiRoute) {
    if (!referer) return true; // GET без referer разрешен для страниц

    const refererOrigin = new URL(referer).origin;

    // Отладка для выяснения проблемы
    debugLog("🔍 GET Referer check:", {
      referer,
      refererOrigin,
      allowedOrigins: ALLOWED_ORIGINS,
      includes: ALLOWED_ORIGINS.includes(refererOrigin),
    });

    // Временное исправление для localhost в разработке
    if (
      process.env.NODE_ENV === "development" &&
      refererOrigin.includes("localhost")
    ) {
      return true;
    }

    return ALLOWED_ORIGINS.includes(refererOrigin);
  }

  // Для API и мутирующих запросов требуем Origin или Referer
  if (!origin && !referer) {
    console.warn("🚫 Заблокирован запрос без Origin/Referer:", {
      method: request.method,
      url: request.url,
      isApi: isApiRoute,
      userAgent: request.headers.get("user-agent")?.slice(0, 100),
    });
    return false;
  }

  // Проверяем Origin (приоритет)
  if (origin) {
    const isValidOrigin = ALLOWED_ORIGINS.includes(origin);
    if (!isValidOrigin) {
      console.warn("🚫 Заблокирован запрос с недопустимым Origin:", {
        origin,
        method: request.method,
        url: request.url,
        isApi: isApiRoute,
      });
    }
    return isValidOrigin;
  }

  // Fallback на Referer если нет Origin
  if (referer) {
    const refererOrigin = new URL(referer).origin;
    const isValidReferer = ALLOWED_ORIGINS.includes(refererOrigin);
    if (!isValidReferer) {
      console.warn("🚫 Заблокирован запрос с недопустимым Referer:", {
        referer: refererOrigin,
        method: request.method,
        url: request.url,
        isApi: isApiRoute,
      });
    }
    return isValidReferer;
  }

  return false;
}

// Маршруты, которые требуют аутентификации - убираем автоматические редиректы
const protectedRoutes = [
  // Закомментировано для отладки - пусть приложение само обрабатывает аутентификацию
  // '/dashboard',
  // '/interview',
];

// Маршруты, доступные только неавторизованным пользователям
const authRoutes = [
  // Закомментировано для отладки - пусть приложение само обрабатывает редиректы
  // '/login',
  // '/register',
  // '/forgot-password',
  // '/reset-password',
  // '/recover-account'
];

// API маршруты, которые НЕ требуют редиректа на login при отсутствии токена
const publicApiRoutes = [
  "/api/auth/",
  "/api/debug/",
  // Убран '/api/profile' - endpoint удален, используется '/api/backend/profile' с CSRF защитой
];

export function proxy(request) {
  const { pathname } = request.nextUrl;

  // 1. CSRF защита - проверка Origin/Referrer
  const originValid = validateOrigin(request);
  if (!originValid) {
    console.error("🚫 BLOCKED: Invalid Origin/Referrer", {
      origin: request.headers.get("origin"),
      referer: request.headers.get("referer"),
      method: request.method,
      pathname,
      userAgent: request.headers.get("user-agent"),
    });

    return new NextResponse("403 Forbidden: Invalid Origin/Referrer header", {
      status: 403,
      headers: {
        "Content-Type": "text/plain",
        "X-Blocked-Reason": "CSRF-Protection-Invalid-Origin",
        "X-Middleware-Executed": "true",
        "X-Proxy-Executed": "true",
      },
    });
  }

  // 2. Получаем токен аутентификации (проверяем разные варианты)
  const authToken =
    request.cookies.get("access_token")?.value ||
    request.cookies.get("authToken")?.value ||
    request.cookies.get("token")?.value ||
    request.headers.get("authorization")?.replace("Bearer ", "");

  const isAuthenticated = !!authToken;

  debugLog("🔐 Auth check:", {
    pathname,
    hasAuthToken: isAuthenticated,
    hasAccessTokenCookie: !!request.cookies.get("access_token"),
    hasAuthCookie: !!request.cookies.get("authToken"),
    hasTokenCookie: !!request.cookies.get("token"),
    hasAuthHeader: !!request.headers.get("authorization"),
    cookieNames: request.cookies.getAll().map((c) => c.name),
  });

  // 3. Создаем базовый ответ
  let response = NextResponse.next();

  // Добавляем debug заголовок
  response.headers.set("X-Proxy-Executed", "true");
  response.headers.set("X-Middleware-Executed", "true");
  response.headers.set(
    "X-Auth-Status",
    isAuthenticated ? "authenticated" : "unauthenticated",
  );

  // 4. Проверяем защищенные маршруты
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route),
  );
  const isPublicApi = publicApiRoutes.some((route) =>
    pathname.startsWith(route),
  );

  if (isProtectedRoute) {
    if (!isAuthenticated) {
      console.warn("🚫 REDIRECT: Unauthenticated access to protected route", {
        pathname,
        redirectTo: "/login",
        hasToken: !!authToken,
      });

      // Перенаправляем на страницу входа с from параметром
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("from", pathname);
      response = NextResponse.redirect(loginUrl);
      response.headers.set("X-Redirect-Reason", "authentication-required");
    } else {
      debugLog("✅ AUTH: Authenticated access to protected route", {
        pathname,
      });
    }
  }

  // API маршруты обрабатывают аутентификацию сами - proxy не вмешивается
  if (isPublicApi) {
    debugLog("🔓 API: Public API access allowed", {
      pathname,
      hasToken: !!authToken,
    });
  }

  // 5. Проверяем маршруты только для неавторизованных пользователей
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));
  if (isAuthRoute) {
    if (isAuthenticated) {
      console.warn("🔄 REDIRECT: Authenticated user accessing auth route", {
        pathname,
        redirectTo: "/dashboard",
      });

      // Перенаправляем авторизованных пользователей в дашборд
      response = NextResponse.redirect(new URL("/dashboard", request.url));
      response.headers.set("X-Redirect-Reason", "already-authenticated");
    } else {
      debugLog("✅ AUTH: Unauthenticated access to auth route", { pathname });
    }
  }

  // 6. Финальное логирование и возврат ответа
  debugLog("✅ Proxy completed:", {
    pathname,
    method: request.method,
    authenticated: isAuthenticated,
    originValid,
    responseStatus: response.status,
    isRedirect: response.status >= 300 && response.status < 400,
    timestamp: new Date().toISOString(),
  });

  return response;
}
