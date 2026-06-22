import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/backend/auth/register
 * Регистрация пользователя с CSRF защитой
 */
export async function POST(request: NextRequest) {
  try {
    // Клонируем request чтобы прочитать body дважды
    const requestClone = request.clone();
    let bodyText = "";
    try {
      bodyText = await requestClone.text();
    } catch {
      bodyText = "Could not read body";
    }

    console.log("🔐 Registration POST request received:", {
      url: request.url,
      method: request.method,
      contentType: request.headers.get("content-type"),
      hasCSRFToken: !!request.headers.get("X-CSRF-Token"),
      hasAnonSession: !!request.cookies.get("anon_session"),
      origin: request.headers.get("origin"),
      referer: request.headers.get("referer"),
      bodyLength: bodyText.length,
      bodyPreview: bodyText.substring(0, 200),
    });

    // Получаем CSRF токен из заголовков
    const csrfToken = request.headers.get("X-CSRF-Token");

    if (!csrfToken) {
      console.error("🚫 Registration failed: CSRF token missing");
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
    let name: string;
    let email: string;
    let password: string;
    let confirmPassword: string;
    let experience: string;
    let terms: boolean;

    if (
      contentType?.includes("application/x-www-form-urlencoded") ||
      contentType?.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      name = formData.get("name") as string;
      email = formData.get("email") as string;
      password = formData.get("password") as string;
      confirmPassword = formData.get("confirm_password") as string;
      experience = formData.get("experience") as string;
      terms = formData.get("terms") === "true";
      console.log("🔐 FormData parsed for registration:", {
        name,
        email,
        hasPassword: !!password,
        experience,
        terms,
        contentType,
      });
    } else if (contentType?.includes("application/json")) {
      const body = await request.json();
      name = body.name;
      email = body.email;
      password = body.password;
      confirmPassword = body.confirm_password;
      experience = body.experience;
      terms = body.terms;
      console.log("🔐 JSON parsed for registration:", {
        name,
        email,
        hasPassword: !!password,
        experience,
        terms,
        contentType,
      });
    } else {
      return NextResponse.json(
        { error: "Неподдерживаемый Content-Type" },
        { status: 400 },
      );
    }

    if (!name || !email || !password || !confirmPassword) {
      return NextResponse.json(
        { error: "Все поля обязательны для заполнения" },
        { status: 400 },
      );
    }

    // Устанавливаем дефолтное значение для experience если не передано
    if (!experience) {
      experience = "junior";
    }

    if (!terms) {
      return NextResponse.json(
        { error: "Необходимо согласиться с условиями использования" },
        { status: 400 },
      );
    }

    console.log("🔐 Registration attempt with CSRF token for email:", email);

    // Получаем anon_session для CSRF валидации
    const anonSession = request.cookies.get("anon_session")?.value;

    // Проксируем запрос к бэкенду
    const backendUrl = process.env.BACKEND_URL;
    if (!backendUrl) {
      return NextResponse.json(
        { error: "Backend URL не настроен" },
        { status: 500 },
      );
    }

    // Подготавливаем данные для бэкенда как query параметры (backend ожидает их в URL!)
    const queryParams = new URLSearchParams({
      name,
      email,
      password,
      confirm_password: confirmPassword,
      experience,
      terms: terms.toString(),
    });

    const headers: HeadersInit = {
      "X-CSRF-Token": csrfToken,
      "X-Forwarded-For":
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip") ||
        "unknown",
      "User-Agent": request.headers.get("User-Agent") || "unknown",
    };

    // Добавляем anon_session если есть
    if (anonSession) {
      headers["Cookie"] = `anon_session=${anonSession}`;
    }

    const backendUrlWithParams = `${backendUrl}/backend/auth/register?${queryParams.toString()}`;

    console.log("🌐 Sending registration request to backend:", {
      url: backendUrlWithParams,
      headers: Object.keys(headers),
      hasAnonSession: !!anonSession,
      email,
      experience, // Логируем experience для диагностики
      queryParamsKeys: Array.from(queryParams.keys()),
      queryParamsValues: {
        name: queryParams.get("name"),
        email: queryParams.get("email"),
        experience: queryParams.get("experience"),
        terms: queryParams.get("terms"),
      },
    });

    const response = await fetch(backendUrlWithParams, {
      method: "POST",
      headers,
    });

    const responseData = await response.json().catch(() => ({}));

    console.log("📡 Backend registration response:", {
      status: response.status,
      ok: response.ok,
      hasData: !!responseData,
    });

    if (!response.ok) {
      console.error("🔐 Backend registration error:", {
        status: response.status,
        error: responseData,
        validationErrors: responseData.details?.validation_errors || "N/A",
        requestBody: responseData.details?.body || "N/A",
      });

      // Проброс CSRF специфичных ошибок
      if (responseData.error && responseData.error.startsWith("CSRF_")) {
        return NextResponse.json(responseData, { status: response.status });
      }

      // Обычные ошибки регистрации
      return NextResponse.json(
        {
          error: responseData.error || "Ошибка регистрации",
          message: responseData.message || "Не удалось создать аккаунт",
        },
        { status: response.status },
      );
    }

    console.log("🔐 Registration successful for email:", email);

    // Успешная регистрация
    const nextResponse = NextResponse.json(responseData, { status: 201 });

    // Устанавливаем auth токен в httpOnly cookie если есть
    if (responseData.access_token) {
      nextResponse.cookies.set("access_token", responseData.access_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 60 * 60 * 24 * 7, // 7 дней
        path: "/",
      });
    }

    // Очищаем анонимную сессию после успешной регистрации
    if (anonSession) {
      nextResponse.cookies.set("anon_session", "", {
        maxAge: 0,
        path: "/",
      });
    }

    return nextResponse;
  } catch (error) {
    console.error("🔐 Registration request failed:", error);
    return NextResponse.json(
      {
        error: "AUTH_INTERNAL_ERROR",
        message: "Внутренняя ошибка при регистрации",
      },
      { status: 500 },
    );
  }
}
