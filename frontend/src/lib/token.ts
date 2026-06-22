// Утилиты для работы с JWT токенами в HttpOnly куки

export const ACCESS_TOKEN_KEY = "access_token"; // Обновлено: соответствует реальному cookie
export const REFRESH_TOKEN_KEY = "refresh_token";

/**
 * Получение токена из кук (только на клиенте, на сервере используем cookies() из next/headers)
 */
export const getTokenFromCookies = (): string | null => {
  if (typeof window === "undefined") {
    return null; // На сервере куки недоступны через document.cookie
  }

  try {
    const cookies = document.cookie.split(";").reduce(
      (acc, cookie) => {
        const [key, value] = cookie.trim().split("=");
        if (key && value) {
          acc[key] = decodeURIComponent(value);
        }
        return acc;
      },
      {} as Record<string, string>,
    );

    return cookies[ACCESS_TOKEN_KEY] || null;
  } catch (error) {
    console.error("Error getting token from cookies:", error);
    return null;
  }
};

/**
 * Проверка наличия токена
 */
export const hasToken = (): boolean => {
  return getTokenFromCookies() !== null;
};

/**
 * Декодирование JWT токена (без проверки подписи)
 */
export const decodeToken = (token: string) => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );

    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error("Error decoding token:", error);
    return null;
  }
};

/**
 * Проверка истечения токена
 */
export const isTokenExpired = (token: string): boolean => {
  try {
    const decoded = decodeToken(token);
    if (!decoded || !decoded.exp) {
      return true;
    }

    const currentTime = Date.now() / 1000;
    return decoded.exp < currentTime;
  } catch {
    return true;
  }
};

/**
 * Получение информации о пользователе из токена
 */
export const getUserFromToken = (token: string) => {
  try {
    const decoded = decodeToken(token);
    return {
      id: decoded.sub || decoded.user_id,
      email: decoded.email,
      name: decoded.name,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
};

/**
 * Создание заголовков для API запросов с токеном
 */
export const createAuthHeaders = (token?: string) => {
  const authToken = token || getTokenFromCookies();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };

  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  return headers;
};

/**
 * API функция с автоматическим добавлением токена
 */
export const authenticatedFetch = async (
  url: string,
  options: RequestInit = {},
) => {
  const token = getTokenFromCookies();

  if (!token) {
    throw new Error("No authentication token found");
  }

  if (isTokenExpired(token)) {
    console.warn(
      "Token expired, should clear auth data through proper channels",
    );
    throw new Error("Token expired");
  }

  const headers = {
    ...createAuthHeaders(token),
    ...(options.headers || {}),
  };

  return fetch(url, {
    ...options,
    headers,
  });
};

/**
 * Получение актуального токена из cookies
 */
export const getActualToken = async (): Promise<string | null> => {
  return getTokenFromCookies();
};

/**
 * Проверка валидности токена и его версии
 * Помогает избежать проблем со старыми токенами после деплоя
 */
export const isTokenValid = (token: string | null): boolean => {
  if (!token) return false;

  try {
    // Базовая проверка структуры JWT токена
    const parts = token.split(".");
    if (parts.length !== 3) return false;

    // Проверяем payload
    const payload = JSON.parse(atob(parts[1]));

    // Проверяем срок действия
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      console.log("Token expired");
      return false;
    }

    return true;
  } catch (error) {
    console.error("Token validation error:", error);
    return false;
  }
};

/**
 * Получение информации о токене
 */
export const getTokenInfo = (
  token: string | null,
): Record<string, unknown> | null => {
  if (!token) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    return JSON.parse(atob(parts[1]));
  } catch (error) {
    console.error("Token parsing error:", error);
    return null;
  }
};

/**
 * Проверка версии приложения в токене
 * Помогает инвалидировать токены после обновления
 */
export const isTokenVersionCompatible = (token: string | null): boolean => {
  const tokenInfo = getTokenInfo(token);
  if (!tokenInfo) return false;

  // Можно добавить проверку версии приложения
  // if (tokenInfo.app_version && tokenInfo.app_version !== process.env.NEXT_PUBLIC_APP_VERSION) {
  //   return false
  // }

  return true;
};

/**
 * Очистка всех токенов и данных авторизации
 */
export const clearAllAuthData = (): void => {
  if (typeof window === "undefined") return;

  try {
    console.warn(
      "Clearing auth data (HttpOnly cookies cleared by server-side logout)",
    );

    // Очищаем NextAuth данные
    localStorage.removeItem("nextauth.message");

    // Очищаем другие данные сессии
    localStorage.removeItem("dashboard-active-tab");
    localStorage.removeItem("interviewSession");

    // Очищаем всё что связано с nextauth
    Object.keys(localStorage).forEach((key) => {
      if (
        key.includes("nextauth") ||
        key.includes("auth") ||
        key.includes("session") ||
        key.includes("oauth")
      ) {
        localStorage.removeItem(key);
      }
    });

    console.log("All auth data cleared");
  } catch (error) {
    console.error("Error clearing auth data:", error);
  }
};

/**
 * Получение access_token из HttpOnly кук через API роут для WebSocket подключений
 * Эта функция используется WebSocket хуками, так как HttpOnly куки недоступны через JavaScript
 *
 * @deprecated Используется только для WebSocket. Обычные HTTP запросы работают автоматически через cookies
 */
export const getTokenFromServer = async (): Promise<string | null> => {
  try {
    console.log(
      "🔍 [TOKEN-DEBUG] Запрашиваем токен с сервера:",
      window.location.origin + "/api/auth/token",
    );

    const response = await fetch("/api/auth/token", {
      method: "GET",
      credentials: "include",
    });

    console.log("🔍 [TOKEN-DEBUG] Ответ сервера:", {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
      url: response.url,
    });

    if (!response.ok) {
      console.error(
        "Failed to get token from server:",
        response.status,
        response.statusText,
      );
      return null;
    }

    const data = await response.json();
    console.log("🔍 [TOKEN-DEBUG] Данные токена:", {
      hasToken: !!data.token,
      tokenLength: data.token?.length,
    });
    return data.token || null;
  } catch (error) {
    console.error("Error getting token from server:", error);
    return null;
  }
};
