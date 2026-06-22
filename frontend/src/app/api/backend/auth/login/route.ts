import { NextRequest, NextResponse } from "next/server";
import { ANON_SESSION_COOKIE_NAME } from "@/lib/anonSession";

/**
 * POST /api/backend/auth/login
 * Авторизация пользователя с CSRF защитой
 */
export async function POST(request: NextRequest) {
  console.log("🔐 LOGIN REQUEST START:", {
    url: request.url,
    method: request.method,
    headers: Object.fromEntries(request.headers.entries()),
    cookies: request.cookies.getAll(),
  });

  try {
    // Получаем CSRF токен из заголовков
    const csrfToken = request.headers.get("X-CSRF-Token");

    console.log("🔐 CSRF Token check:", {
      hasToken: !!csrfToken,
      tokenLength: csrfToken?.length,
    });

    if (!csrfToken) {
      console.error("🔐 CSRF TOKEN MISSING - returning 403");
      return NextResponse.json(
        {
          error: "CSRF_TOKEN_MISSING",
          message: "Для данной операции требуется CSRF токен",
          code: 403,
        },
        { status: 403 },
      );
    }

    // Получаем данные формы
    const contentType = request.headers.get("content-type");
    console.log("🔐 Content-Type:", contentType);

    let email: string;
    let password: string;

    if (
      contentType?.includes("application/x-www-form-urlencoded") ||
      contentType?.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      email =
        (formData.get("email") as string) ||
        (formData.get("username") as string);
      password = formData.get("password") as string;
      console.log("🔐 FormData parsed:", {
        email,
        hasPassword: !!password,
        contentType,
      });
    } else if (contentType?.includes("application/json")) {
      const body = await request.json();
      console.log("🔐 Received JSON body:", body);
      email = body.email || body.username;
      password = body.password;
      console.log("🔐 JSON parsed:", { email, hasPassword: !!password });
    } else {
      console.error("🔐 Unsupported Content-Type:", contentType);
      return NextResponse.json(
        { error: "Неподдерживаемый Content-Type" },
        { status: 400 },
      );
    }

    if (!email || !password) {
      console.error("🔐 Missing credentials:", {
        email: !!email,
        password: !!password,
        emailValue: email,
        passwordExists: !!password,
      });
      return NextResponse.json(
        { error: "Email и пароль обязательны" },
        { status: 400 },
      );
    }

    console.log("🔐 Login attempt with CSRF token for email:", email);

    // Получаем anon_session для CSRF валидации
    const anonSession = request.cookies.get(ANON_SESSION_COOKIE_NAME)?.value;

    console.log("🔐 Anonymous session check:", {
      hasAnonSession: !!anonSession,
      anonSessionLength: anonSession?.length,
      cookieName: ANON_SESSION_COOKIE_NAME,
    });

    if (!anonSession) {
      console.error(
        "🔐 anon_session отсутствует в запросе логина — прерываем выполнение до получения CSRF сессии",
      );
      return NextResponse.json(
        {
          error: "CSRF_SESSION_MISSING",
          message:
            "Анонимная CSRF сессия не найдена. Получите токен безопасности и повторите попытку.",
          code: 403,
        },
        { status: 403 },
      );
    }

    // Проксируем запрос к бэкенду
    const backendUrl = process.env.BACKEND_URL;
    console.log("🔐 Backend URL:", backendUrl ? "SET" : "NOT SET");

    if (!backendUrl) {
      console.error("🔐 Backend URL не настроен");
      return NextResponse.json(
        { error: "Backend URL не настроен" },
        { status: 500 },
      );
    }

    // Подготавливаем данные для бэкенда (form-urlencoded)
    const backendFormData = new FormData();
    backendFormData.append("username", email); // бэкенд ожидает username
    backendFormData.append("password", password);

    const headers: HeadersInit = {
      "X-CSRF-Token": csrfToken,
      "X-Forwarded-For":
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip") ||
        "unknown",
      "User-Agent": request.headers.get("User-Agent") || "unknown",
    };

    // Пробрасываем X-Device-Id если клиент его отправил
    const deviceId = request.headers.get("X-Device-Id");
    if (deviceId) {
      headers["X-Device-Id"] = deviceId;
    }

    // Добавляем anon_session если есть
    headers["Cookie"] = `${ANON_SESSION_COOKIE_NAME}=${anonSession}`;

    console.log("🔐 Sending to backend:", {
      url: `${backendUrl}/backend/auth/login`,
      method: "POST",
      headers: headers,
      formData: { username: email, hasPassword: !!password },
    });

    const response = await fetch(`${backendUrl}/backend/auth/login`, {
      method: "POST",
      headers,
      body: backendFormData,
    });

    console.log("🔐 Backend response:", {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
    });

    const responseData = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("🔐 Backend login error:", {
        status: response.status,
        error: responseData,
      });

      // Проброс CSRF специфичных ошибок
      if (responseData.error && responseData.error.startsWith("CSRF_")) {
        return NextResponse.json(responseData, { status: response.status });
      }

      // Обычные ошибки авторизации
      return NextResponse.json(
        {
          error: responseData.error || "Неверный email или пароль",
          message: responseData.message || "Ошибка авторизации",
        },
        { status: response.status },
      );
    }

    const accessPreview =
      typeof responseData.access_token === "string"
        ? `${responseData.access_token.slice(0, 12)}...${responseData.access_token.slice(-6)}`
        : null;
    const refreshPreview =
      typeof responseData.refresh_token === "string"
        ? `${responseData.refresh_token.slice(0, 12)}...${responseData.refresh_token.slice(-6)}`
        : null;

    console.log("� Backend token payload preview:", {
      hasAccessToken: Boolean(responseData.access_token),
      accessPreview,
      hasRefreshToken: Boolean(responseData.refresh_token),
      refreshPreview,
      tokenType: responseData.token_type,
      expiresIn: responseData.expires_in,
    });
    console.log("�🔐 Login successful for email:", email);

    // Успешная авторизация - возвращаем данные с токенами
    const nextResponse = NextResponse.json(responseData, { status: 200 });

    // Устанавливаем auth токен в httpOnly cookie если есть
    const isSecure = process.env.NODE_ENV === "production";

    if (responseData.access_token) {
      nextResponse.cookies.set("access_token", responseData.access_token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: "strict",
        maxAge: 60 * 60 * 24 * 7, // 7 дней
        path: "/",
      });
    }

    if (responseData.refresh_token) {
      nextResponse.cookies.set("refresh_token", responseData.refresh_token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: "strict",
        maxAge: 60 * 60 * 24 * 7, // 7 дней
        path: "/",
      });
      console.log("🔎 refreshToken cookie записан", {
        refreshPreview,
        secure: isSecure,
        sameSite: "strict",
        maxAgeSeconds: 60 * 60 * 24 * 7,
      });
    }

    // Очищаем анонимную сессию после успешной авторизации
    nextResponse.cookies.set(ANON_SESSION_COOKIE_NAME, "", {
      maxAge: 0,
      path: "/",
    });

    return nextResponse;
  } catch (error) {
    console.error("🔐 Login request failed:", {
      error: error,
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      {
        error: "AUTH_INTERNAL_ERROR",
        message: "Внутренняя ошибка при авторизации",
      },
      { status: 500 },
    );
  }
}
