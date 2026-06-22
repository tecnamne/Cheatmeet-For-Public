import { useState, useCallback } from "react";
import {
  addCSRFHeaders,
  handleCSRFError,
  isCSRFError,
  clearCSRFTokenCache,
  getAnonymousCSRFToken,
} from "@/lib/csrfHelper";

interface UseAnonAuthOptions {
  onError?: (error: string) => void;
  onSuccess?: (data: unknown) => void;
}

/**
 * Извлекает читабельное сообщение об ошибке из ответа бэкенда
 */
function extractErrorMessage(
  responseData: Record<string, unknown>,
  statusCode: number,
): string {
  // Формат 1: { error: { error: "Email already registered", ... } }
  if (responseData.error && typeof responseData.error === "object") {
    const errorObj = responseData.error as Record<string, unknown>;
    return (
      (errorObj.error as string) ||
      (errorObj.message as string) ||
      `HTTP ${statusCode}`
    );
  }

  // Формат 2: { error: "Some error" }
  if (responseData.error && typeof responseData.error === "string") {
    return responseData.error;
  }

  // Формат 3: { message: "Some error" }
  if (responseData.message && typeof responseData.message === "string") {
    return responseData.message;
  }

  // Fallback
  return `HTTP ${statusCode}`;
}

/**
 * Хук для выполнения анонимных auth запросов с автоматическим управлением CSRF токенами
 */
export function useAnonAuth(options: UseAnonAuthOptions = {}) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loginWithFormData = useCallback(
    async (url: string, email: string, password: string): Promise<unknown> => {
      setIsLoading(true);
      setError(null);

      const performRequest = async (): Promise<unknown> => {
        try {
          // Подготавливаем заголовки с CSRF токеном (НЕ Content-Type для FormData)
          let { headers, hasCSRF, error: csrfError } = await addCSRFHeaders({});

          if (!hasCSRF) {
            try {
              console.warn(
                "🔄 Нет CSRF токена, инициируем получение анонимной сессии перед аутентификацией",
              );
              await getAnonymousCSRFToken();
              ({
                headers,
                hasCSRF,
                error: csrfError,
              } = await addCSRFHeaders({}));
            } catch (csrfLoadError) {
              console.error(
                "❌ Не удалось подготовить анонимную CSRF сессию перед логином",
                csrfLoadError,
              );
              throw new Error(
                "CSRF защита временно недоступна. Повторите попытку позже.",
              );
            }
          }

          if (!hasCSRF) {
            const errorMessage = csrfError || "CSRF защита недоступна";
            console.warn(
              "⚠️ Аутентификация без CSRF защиты невозможна:",
              errorMessage,
            );
            throw new Error(errorMessage);
          }

          // Добавляем X-Device-Id для device binding
          try {
            const { getDeviceId } =
              await import("@/lib/utils/deviceFingerprint");
            const deviceId = getDeviceId();
            if (deviceId) {
              (headers as Record<string, string>)["X-Device-Id"] = deviceId;
            }
          } catch (error) {
            console.warn("⚠️ Device fingerprinting недоступен:", error);
          }

          // Создаем FormData как ожидает бэкенд
          const formData = new FormData();
          formData.append("email", email);
          formData.append("password", password);

          console.log("🔐 Sending FormData to backend:", {
            email,
            hasPassword: !!password,
          });

          const response = await fetch(url, {
            method: "POST",
            headers, // НЕ добавляем Content-Type для FormData
            credentials: "include",
            body: formData,
          });

          const responseData = await response.json().catch(() => ({}));

          if (!response.ok) {
            // Если это CSRF ошибка и есть CSRF защита, пробуем заново
            if (hasCSRF && isCSRFError(responseData)) {
              console.log("🔐 CSRF error detected, retrying...");
              return handleCSRFError(responseData, performRequest);
            }

            const errorMessage = extractErrorMessage(
              responseData,
              response.status,
            );
            throw new Error(errorMessage);
          }

          return responseData;
        } catch (error) {
          console.error("🔐 Auth request failed:", error);
          throw error;
        }
      };

      try {
        const result = await performRequest();
        console.log("🔐 Auth request successful, result:", result);
        options.onSuccess?.(result);
        return result;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Неизвестная ошибка";
        setError(errorMessage);
        options.onError?.(errorMessage);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [options],
  );

  const authRequest = useCallback(
    async (
      url: string,
      data: Record<string, unknown>,
      method: "POST" | "PUT" = "POST",
    ): Promise<unknown> => {
      setIsLoading(true);
      setError(null);

      const performRequest = async (): Promise<unknown> => {
        try {
          // Подготавливаем заголовки с CSRF токеном (или без него)
          let {
            headers,
            hasCSRF,
            error: csrfError,
          } = await addCSRFHeaders({
            "Content-Type": "application/json",
          });

          if (!hasCSRF) {
            try {
              console.warn(
                "🔄 Нет CSRF токена, инициируем получение анонимной сессии перед аутентификацией",
              );
              await getAnonymousCSRFToken();
              ({
                headers,
                hasCSRF,
                error: csrfError,
              } = await addCSRFHeaders({
                "Content-Type": "application/json",
              }));
            } catch (csrfLoadError) {
              console.error(
                "❌ Не удалось подготовить анонимную CSRF сессию перед логином",
                csrfLoadError,
              );
              throw new Error(
                "CSRF защита временно недоступна. Повторите попытку позже.",
              );
            }
          }

          if (!hasCSRF) {
            const errorMessage = csrfError || "CSRF защита недоступна";
            console.warn(
              "⚠️ Аутентификация без CSRF защиты невозможна:",
              errorMessage,
            );
            throw new Error(errorMessage);
          }

          const response = await fetch(url, {
            method,
            headers,
            credentials: "include",
            body: JSON.stringify(data),
          });

          const responseData = await response.json().catch(() => ({}));

          if (!response.ok) {
            // Если это CSRF ошибка и есть CSRF защита, пробуем заново
            if (hasCSRF && isCSRFError(responseData)) {
              console.log("🔐 CSRF error detected, retrying...");
              return handleCSRFError(responseData, performRequest);
            }

            const errorMessage = extractErrorMessage(
              responseData,
              response.status,
            );
            throw new Error(errorMessage);
          }

          return responseData;
        } catch (error) {
          console.error("🔐 Auth request failed:", error);
          throw error;
        }
      };

      try {
        const result = await performRequest();
        console.log("🔐 Auth request successful, result:", result);
        options.onSuccess?.(result);
        return result;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Неизвестная ошибка";
        setError(errorMessage);
        options.onError?.(errorMessage);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [options],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      // Логин должен отправлять FormData, а не JSON
      return loginWithFormData("/api/backend/auth/login", email, password);
    },
    [loginWithFormData],
  );

  const register = useCallback(
    async (data: {
      name: string;
      email: string;
      password: string;
      confirm_password: string;
      experience: string;
      terms: boolean;
    }) => {
      // Отправляем POST с данными в body (JSON)
      return authRequest(
        "/api/backend/auth/register",
        {
          name: data.name,
          email: data.email,
          password: data.password,
          confirm_password: data.confirm_password,
          experience: data.experience,
          terms: data.terms,
        },
        "POST",
      );
    },
    [authRequest],
  );

  const forgotPassword = useCallback(
    async (email: string) => {
      return authRequest("/api/backend/auth/forgot-password", { email });
    },
    [authRequest],
  );

  const recoverAccount = useCallback(
    async (email: string, password: string) => {
      return authRequest("/api/backend/auth/recover-account", {
        email,
        password,
      });
    },
    [authRequest],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearCSRFCache = useCallback(() => {
    clearCSRFTokenCache();
  }, []);

  return {
    isLoading,
    error,
    clearError,
    clearCSRFCache,
    login,
    register,
    forgotPassword,
    recoverAccount,
    authRequest,
  };
}
