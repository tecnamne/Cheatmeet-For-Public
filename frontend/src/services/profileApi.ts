// API для работы с профилем пользователя

import { secureFetch } from "@/lib/secureFetch";
import { csrfManager } from "@/lib/csrfManager";
import { csrfLogger } from "@/lib/loggers/csrfLogger";

export interface UserProfileResponse {
  id?: string; // устаревшее: старое поле для совместимости
  user_guid?: string; // новое поле от бэкенда
  guid?: string; // альтернативное поле от бэкенда
  name: string;
  email: string;
  experience: string;
  created_at: string;
  updated_at: string;
  resume_filename: string | null;
  resume_uploaded_at: string | null;
  plan: string; // Тарифный план
  features: {
    minutes_remaining: number; // Оставшиеся минуты
  };
}

export interface UserProfileUpdateData {
  name?: string;
  email?: string;
  experience?: string;
}

export interface ChangePasswordData {
  old_password: string;
  new_password: string;
}

export interface ChangePasswordResponse {
  message: string; // Текущий бэкенд возвращает {message: "..."}
}

export interface CompleteSessionResponse {
  message: string;
  session_id: string;
}

export interface ActiveSessionResponse {
  id: string;
  position: string;
  goal: string;
  vacancy?: string;
  vacancy_url?: string;
  created_at: string;
  duration_minutes: number;
  gemini_ready: boolean;
}

export interface ActiveSessionsResponse {
  active_sessions: ActiveSessionResponse[];
}

export interface CloseSessionResponse {
  success: boolean;
  message: string;
  session_id: string;
  closed_at: string;
  gemini_cleaned: boolean;
}

export interface ClosedSessionResponse {
  id: string;
  position: string;
  goal: string;
  vacancy?: string;
  vacancy_url?: string;
  created_at: string;
  closed_at: string;
  duration_minutes: number;
  linked_project?: {
    project_id: number | string;
    project_title: string;
    stage_name: string;
    vacancy_url: string | null;
    vacancy_text: string | null;
    created_at: string;
  } | null;
}

export interface ClosedSessionsResponse {
  closed_sessions: ClosedSessionResponse[];
}

export interface ReopenSessionResponse {
  success: boolean;
  message: string;
  session_id: number;
  session_info: {
    position: string;
    goal: string;
    vacancy: string;
    vacancy_url: string;
    created_at: string;
    closed_at: string | null;
    is_active: boolean;
    duration_minutes: number;
    gemini_session_ready: boolean;
    gemini_cache_id: string;
  };
  messages: Array<{
    id: number;
    session_id: number;
    message_type:
      | "assistant"
      | "user"
      | "candidate_transcription"
      | "transcription";
    content: string;
    created_at: string;
  }>;
  statistics: {
    total_messages: number;
    candidate_responses: number;
    ai_responses: number;
    transcriptions: number;
    user_messages: number;
  };
}

export interface UnlinkSessionFromProjectResponse {
  success: boolean;
  message: string;
  session_id: number;
  was_linked: boolean;
  previous_project_id: number | null;
}

export interface SessionHistoryMessage {
  id: string;
  session_id: string;
  message_type: "user" | "assistant" | "candidate_transcription";
  content: string;
  file_path: string | null;
  created_at: string;
}

export interface SessionHistoryResponse {
  session_id: string;
  session_info: {
    position: string;
    goal: string;
    created_at: string;
    closed_at: string | null;
    is_active: boolean;
    duration_minutes: number;
  };
  messages: SessionHistoryMessage[];
  statistics: {
    total_messages: number;
    candidate_responses: number;
    ai_responses: number;
    transcriptions: number;
    candidate_transcriptions: number;
  };
}

export interface KeepAliveResponse {
  success: boolean;
  message: string;
  session_id: string;
}

export interface LinkSessionToProjectRequest {
  session_id: number;
  project_id: number;
}

export interface LinkSessionToProjectResponse {
  success: boolean;
  message: string;
  session_id: number;
  project_id: number;
}

export interface UnlinkSessionFromProjectResponse {
  success: boolean;
  message: string;
  session_id: number;
  was_linked: boolean;
  previous_project_id: number | null;
}

/**
 * Получение профиля пользователя с бэкенда
 * Использует cookie-based авторизацию через API роут с CSRF защитой
 */
export const getUserProfile = async (): Promise<UserProfileResponse> => {
  const response = await secureFetch("/api/backend/profile", {
    method: "GET",
    csrfScope: "profile",
  });

  if (!response.ok) {
    // Сбрасываем кеш токена, чтобы следующий запрос получил свежий CSRF.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен профиля из-за ошибки ответа", {
        scope: "profile",
        status: response.status,
        endpoint: "/api/backend/profile",
        method: "GET",
      });
      csrfManager.invalidate("profile");
    }

    if (response.status === 401) {
      throw new Error("Unauthorized: Invalid or expired token");
    }
    throw new Error(
      `Failed to fetch profile: ${response.status} ${response.statusText}`,
    );
  }

  const data = await response.json();

  console.log(
    "🔍 [PROFILE-API] Полный ответ профиля:",
    JSON.stringify(data, null, 2),
  );

  // Обрабатываем тройную вложенность от бэкенда: { success, data: { success, data: { user_guid, ... } } }
  if (data.success && data.data) {
    // Проверяем есть ли еще одна вложенность
    if (data.data.success && data.data.data) {
      console.log(
        "🔍 [PROFILE-API] Извлечены данные из data.data.data:",
        data.data.data,
      );
      return data.data.data;
    }
    console.log("🔍 [PROFILE-API] Извлечены данные из data.data:", data.data);
    return data.data;
  }

  console.log("🔍 [PROFILE-API] Используем данные как есть:", data);
  // Поддерживаем старый формат для совместимости
  return data;
};

/**
 * Обновление профиля пользователя
 * Отправляет PUT-запрос с полями name и experience согласно API
 */
export const updateUserProfile = async (
  profileData: UserProfileUpdateData,
): Promise<UserProfileResponse> => {
  // Подготавливаем данные в соответствии с API
  const requestData = {
    name: profileData.name || "",
    experience: profileData.experience || "",
  };

  console.log("Sending profile update request:", {
    url: "/api/backend/profile",
    method: "PUT",
    data: requestData,
  });

  const response = await secureFetch("/api/backend/profile", {
    method: "PUT",
    csrfScope: "profile",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestData),
  });

  console.log("Profile update response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Принудительно сбрасываем токен при отказе бэкенда по авторизации/CSRF.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn(
        "Сбрасываем CSRF токен профиля после неудачного обновления",
        {
          scope: "profile",
          status: response.status,
          endpoint: "/api/backend/profile",
          method: "PUT",
        },
      );
      csrfManager.invalidate("profile");
    }

    const errorText = await response.text();
    console.error("Profile update failed:", {
      status: response.status,
      statusText: response.statusText,
      body: errorText,
    });

    if (response.status === 401) {
      throw new Error("Unauthorized: Invalid or expired token");
    }
    throw new Error(
      `Failed to update profile: ${response.status} ${response.statusText}`,
    );
  }

  const data = await response.json();
  console.log("Profile updated successfully:", data);

  // Обрабатываем новый формат ответа { success: true, data: ... }
  if (data.success && data.data) {
    return data.data;
  }

  // Поддерживаем старый формат для совместимости
  return data;
};

/**
 * Смена пароля пользователя
 * Использует стандартизированный endpoint с CSRF защитой
 */
export const changeUserPassword = async (
  passwordData: ChangePasswordData,
): Promise<ChangePasswordResponse> => {
  // Подготавливаем данные для API бэкенда
  const requestData = {
    old_password: passwordData.old_password,
    new_password: passwordData.new_password,
  };

  console.log("Sending password change request:", {
    url: "/api/backend/auth/change-password",
    method: "PUT",
    data: requestData,
  });

  const response = await secureFetch("/api/backend/auth/change-password", {
    method: "PUT",
    body: JSON.stringify(requestData),
    csrfScope: "auth.change-password",
    headers: {
      "Content-Type": "application/json",
    },
  });

  console.log("Password change response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // При ошибке смены пароля сбрасываем CSRF токены авторизации
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен смены пароля после ошибки", {
        scope: "auth.change-password",
        status: response.status,
        endpoint: "/api/backend/auth/change-password",
        method: "PUT",
      });
      csrfManager.invalidate("auth.change-password");
    }

    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const errorData = (await response.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      console.error("Password change failed:", {
        status: response.status,
        statusText: response.statusText,
        body: errorData,
      });

      const nestedError =
        typeof errorData.error === "object" && errorData.error !== null
          ? (errorData.error as Record<string, unknown>)
          : null;

      const extractString = (value: unknown): string | undefined =>
        typeof value === "string" ? value : undefined;

      const payloadMessage =
        extractString(errorData.detail) ||
        extractString(errorData.message) ||
        extractString(errorData.error) ||
        (nestedError
          ? extractString(nestedError.detail) ||
            extractString(nestedError.message) ||
            extractString(nestedError.error)
          : undefined);

      if (payloadMessage) {
        errorMessage = payloadMessage;
      }
    } catch (parseError) {
      console.error("Failed to parse error response:", parseError);
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Password changed successfully:", data);
  return data;
};

/**
 * Завершение активной сессии интервью
 * Отправляет PUT-запрос к /api/backend/session/complete
 */
export const completeInterviewSession = async (
  sessionId: string,
): Promise<CompleteSessionResponse> => {
  console.log("Sending session complete request:", {
    url: "/api/backend/session/complete",
    method: "PUT",
    sessionId,
  });

  const response = await secureFetch("/api/backend/session/complete", {
    method: "PUT",
    csrfScope: "session.complete",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ session_id: sessionId }),
  });

  console.log("Session complete response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Любая ошибка с CSRF очищает область, чтобы исключить повторное использование.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен завершения сессии после ошибки", {
        scope: "session.complete",
        status: response.status,
        endpoint: "/api/backend/session/complete",
        method: "PUT",
      });
      csrfManager.invalidate("session.complete");
    }
    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const responseText = await response.text();
      console.error("Session complete failed:", {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
      });

      try {
        const errorData = JSON.parse(responseText);
        console.log("Parsed error data:", errorData);

        if (errorData.detail) {
          if (Array.isArray(errorData.detail)) {
            const messages = errorData.detail.map((err: unknown) => {
              if (err && typeof err === "object") {
                const errorObj = err as Record<string, unknown>;
                if (errorObj.msg) return String(errorObj.msg);
                if (errorObj.message) return String(errorObj.message);
              }
              return JSON.stringify(err);
            });
            errorMessage = messages.join("; ");
          } else if (typeof errorData.detail === "string") {
            errorMessage = errorData.detail;
          } else {
            errorMessage = JSON.stringify(errorData.detail);
          }
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else {
          errorMessage = JSON.stringify(errorData);
        }
      } catch (parseError) {
        console.error("Failed to parse error JSON:", parseError);
        if (responseText) {
          errorMessage = responseText;
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Session completed successfully:", data);
  return data;
};

/**
 * Получение всех активных сессий пользователя
 * Отправляет GET-запрос к /api/backend/session/active
 */
export const getActiveSessions = async (): Promise<ActiveSessionsResponse> => {
  console.log("Sending get active sessions request:", {
    url: "/api/backend/session/active",
    method: "GET",
  });

  const response = await secureFetch("/api/backend/session/active", {
    method: "GET",
    csrfScope: "session.active",
    headers: {
      "Content-Type": "application/json",
    },
  });

  console.log("Get active sessions response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Сброс области гарантирует получение валидного CSRF токена для дашборда.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен активных сессий после ошибки", {
        scope: "session.active",
        status: response.status,
        endpoint: "/api/backend/session/active",
        method: "GET",
      });
      csrfManager.invalidate("session.active");
    }
    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const responseText = await response.text();
      console.error("Get active sessions failed:", {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
      });

      try {
        const errorData = JSON.parse(responseText);
        console.log("Parsed error data:", errorData);

        if (errorData.detail) {
          if (Array.isArray(errorData.detail)) {
            const messages = errorData.detail.map((err: unknown) => {
              if (err && typeof err === "object") {
                const errorObj = err as Record<string, unknown>;
                if (errorObj.msg) return String(errorObj.msg);
                if (errorObj.message) return String(errorObj.message);
              }
              return JSON.stringify(err);
            });
            errorMessage = messages.join("; ");
          } else if (typeof errorData.detail === "string") {
            errorMessage = errorData.detail;
          } else {
            errorMessage = JSON.stringify(errorData.detail);
          }
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else {
          errorMessage = JSON.stringify(errorData);
        }
      } catch (parseError) {
        console.error("Failed to parse error JSON:", parseError);
        if (responseText) {
          errorMessage = responseText;
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Active sessions retrieved successfully:", data);
  return data;
};

/**
 * Преобразует данные активных сессий с бэкенда в формат InterviewSession
 */
export const transformActiveSessionsToInterviewSessions = (
  apiResponse:
    | ActiveSessionsResponse
    | { success: true; data: ActiveSessionsResponse },
) => {
  // Обрабатываем новый формат ответа с обёрткой success/data
  const sessionData = "success" in apiResponse ? apiResponse.data : apiResponse;

  // Проверяем, что у нас есть active_sessions и это массив
  if (
    !sessionData ||
    !sessionData.active_sessions ||
    !Array.isArray(sessionData.active_sessions)
  ) {
    console.warn(
      "transformActiveSessionsToInterviewSessions: нет данных сессий или неверный формат:",
      sessionData,
    );
    return [];
  }

  return sessionData.active_sessions.map(
    (
      session,
    ): import("../components/dashboard/types/profile").InterviewSession => ({
      id: session.id.toString(),
      position: session.position,
      goal: session.goal,
      duration: session.duration_minutes,
      status: "active",
      createdAt: new Date(session.created_at),
    }),
  );
};

/**
 * Досрочное закрытие активной сессии интервью
 * Отправляет DELETE-запрос к /api/backend/session/{session_id}
 */
export const closeInterviewSession = async (
  sessionId: string | number,
): Promise<CloseSessionResponse> => {
  console.log("Sending session close request:", {
    url: `/api/backend/session/${sessionId}`,
    method: "DELETE",
    sessionId,
  });

  const response = await secureFetch(`/api/backend/session/${sessionId}`, {
    method: "DELETE",
    csrfScope: "session.close",
    headers: {
      "Content-Type": "application/json",
    },
  });

  console.log("Session close response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Очищаем область закрытия, чтобы ретраи не использовали компрометированный токен.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен закрытия сессии после ошибки", {
        scope: "session.close",
        status: response.status,
        endpoint: "/api/backend/session/close",
        method: "PUT",
      });
      csrfManager.invalidate("session.close");
    }

    // Проверка на 504 Gateway Timeout и другие HTML ответы
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("text/html")) {
      console.error(
        "❌ Получен HTML вместо JSON (возможно 504 Gateway Timeout):",
        {
          status: response.status,
          statusText: response.statusText,
          contentType,
        },
      );
      throw new Error(
        `Сервер временно недоступен (${response.status}). Сессия закрыта локально, синхронизация с сервером будет выполнена позже.`,
      );
    }

    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const responseText = await response.text();
      console.error("Session close failed:", {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
      });

      try {
        const errorData = JSON.parse(responseText);
        console.log("Parsed error data:", errorData);

        if (errorData.detail) {
          if (Array.isArray(errorData.detail)) {
            const messages = errorData.detail.map((err: unknown) => {
              if (err && typeof err === "object") {
                const errorObj = err as Record<string, unknown>;
                if (errorObj.msg) return String(errorObj.msg);
                if (errorObj.message) return String(errorObj.message);
              }
              return JSON.stringify(err);
            });
            errorMessage = messages.join("; ");
          } else if (typeof errorData.detail === "string") {
            errorMessage = errorData.detail;
          } else {
            errorMessage = JSON.stringify(errorData.detail);
          }
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else {
          errorMessage = JSON.stringify(errorData);
        }
      } catch (parseError) {
        console.error("Failed to parse error JSON:", parseError);
        if (responseText) {
          errorMessage = responseText;
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
    }

    throw new Error(errorMessage);
  }

  // Проверка заголовка Content-Type даже для успешных ответов
  const contentType = response.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    console.warn("⚠️ Успешный ответ, но Content-Type не JSON:", contentType);
    // Все равно пытаемся распарсить, но логируем предупреждение
  }

  const data = await response.json();
  console.log("Session closed successfully:", data);
  return data;
};

/**
 * Получение истории всех завершенных сессий пользователя
 * Отправляет GET-запрос к /api/backend/session/history
 */
export const getSessionHistory = async (): Promise<ClosedSessionsResponse> => {
  console.log("Sending get session history request:", {
    url: "/api/backend/session/history",
    method: "GET",
  });

  const response = await secureFetch("/api/backend/session/history", {
    method: "GET",
    csrfScope: "session.history",
    headers: {
      "Content-Type": "application/json",
    },
  });

  console.log("Get session history response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");
    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;
    if (response.status === 522) {
      errorMessage =
        "Сервер подготовки не ответил (ошибка 522). Попробуйте повторить попытку через пару минут.";
    }

    let responseText: string | null = null;

    try {
      responseText = await response.text();
      console.error("Get session history failed:", {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
      });

      if (isJson && responseText) {
        try {
          const errorData = JSON.parse(responseText);
          console.log("Parsed error data:", errorData);

          if (errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              const messages = errorData.detail.map((err: unknown) => {
                if (err && typeof err === "object") {
                  const errorObj = err as Record<string, unknown>;
                  if (errorObj.msg) return String(errorObj.msg);
                  if (errorObj.message) return String(errorObj.message);
                }
                return JSON.stringify(err);
              });
              errorMessage = messages.join("; ");
            } else if (typeof errorData.detail === "string") {
              errorMessage = errorData.detail;
            } else {
              errorMessage = JSON.stringify(errorData.detail);
            }
          } else if (errorData.message) {
            errorMessage = errorData.message;
          } else if (response.status !== 522) {
            errorMessage = JSON.stringify(errorData);
          }
        } catch (parseError) {
          console.error("Failed to parse error JSON:", parseError);
        }
      } else if (responseText && response.status !== 522) {
        const sanitized = responseText
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (sanitized.length > 0) {
          errorMessage =
            sanitized.length > 240
              ? `${sanitized.slice(0, 237)}...`
              : sanitized;
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
      if (!responseText && response.status === 522) {
        // Оставляем текст по умолчанию для таймаута
      }
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Session history retrieved successfully:", data);
  return data;
};

/**
 * Преобразует данные истории сессий с бэкенда в формат InterviewSession
 */
export const transformClosedSessionsToInterviewSessions = (
  apiResponse:
    | ClosedSessionsResponse
    | { success: true; data: ClosedSessionsResponse },
) => {
  // Обрабатываем новый формат ответа с обёрткой success/data
  const sessionData = "success" in apiResponse ? apiResponse.data : apiResponse;

  // Проверяем, что у нас есть closed_sessions и это массив
  if (
    !sessionData ||
    !sessionData.closed_sessions ||
    !Array.isArray(sessionData.closed_sessions)
  ) {
    console.warn(
      "transformClosedSessionsToInterviewSessions: нет данных сессий или неверный формат:",
      sessionData,
    );
    return [];
  }

  return sessionData.closed_sessions.map(
    (
      session,
    ): import("../components/dashboard/types/profile").InterviewSession => ({
      id: session.id.toString(),
      position: session.position,
      goal: session.goal,
      duration: session.duration_minutes,
      status: "completed",
      createdAt: new Date(session.created_at),
      completedAt: new Date(session.closed_at),
      vacancyUrl: session.vacancy_url || undefined,
      linkedProject: session.linked_project
        ? {
            projectId: String(session.linked_project.project_id),
            projectTitle: session.linked_project.project_title,
            stageName: session.linked_project.stage_name,
          }
        : null,
    }),
  );
};

/**
 * Возобновление закрытой сессии с восстановлением Gemini контекста
 * Отправляет POST-запрос к /api/backend/session/{session_id}/reopen
 */
export const reopenInterviewSession = async (
  sessionId: string | number,
): Promise<ReopenSessionResponse> => {
  console.log("Sending session reopen request:", {
    url: `/api/backend/session/${sessionId}/reopen`,
    method: "POST",
    sessionId,
  });

  const response = await secureFetch(
    `/api/backend/session/${sessionId}/reopen`,
    {
      method: "POST",
      csrfScope: "session.reopen",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  console.log("Session reopen response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Гарантируем обновление области повторного открытия перед следующим ретраем.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn(
        "Сбрасываем CSRF токен переоткрытия сессии после ошибки",
        {
          scope: "session.reopen",
          status: response.status,
          endpoint: "/api/backend/session/reopen",
          method: "POST",
        },
      );
      csrfManager.invalidate("session.reopen");
    }
    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const responseText = await response.text();
      console.error("Session reopen error response:", responseText);

      if (responseText) {
        try {
          const errorData = JSON.parse(responseText);

          if (errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              const messages = errorData.detail.map((err: unknown) => {
                if (typeof err === "string") {
                  return err;
                }
                if (typeof err === "object" && err !== null) {
                  const typedErr = err as {
                    msg?: string;
                    message?: string;
                    type?: string;
                  };
                  return (
                    typedErr.msg || typedErr.message || JSON.stringify(err)
                  );
                }
                return JSON.stringify(err);
              });
              errorMessage = messages.join("; ");
            } else if (typeof errorData.detail === "string") {
              errorMessage = errorData.detail;
            } else {
              errorMessage = JSON.stringify(errorData.detail);
            }
          } else if (errorData.message) {
            errorMessage = errorData.message;
          } else {
            errorMessage = JSON.stringify(errorData);
          }
        } catch (parseError) {
          console.error("Failed to parse error JSON:", parseError);
          if (responseText) {
            errorMessage = responseText;
          }
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Session reopened successfully:", data);
  return data;
};

/**
 * Связывание сессии интервью с проектом подготовки
 * Отправляет POST-запрос к /api/backend/session/link-project
 */
export const linkSessionToProject = async (
  sessionId: number,
  projectId: number,
): Promise<LinkSessionToProjectResponse> => {
  console.log("🔗 Связываем сессию с проектом:", { sessionId, projectId });

  const response = await secureFetch("/api/backend/session/link-project", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session_id: sessionId,
      project_id: projectId,
    }),
    csrfScope: "session.link",
  });

  console.log("📡 Ответ при связывании сессии:", {
    status: response.status,
    statusText: response.statusText,
  });

  if (!response.ok) {
    const errorData = await response
      .json()
      .catch(() => ({ detail: "Неизвестная ошибка" }));
    console.error("❌ Failed to link session:", errorData);
    throw new Error(errorData.detail || "Ошибка связывания сессии с проектом");
  }

  const payload = await response.json();
  const result =
    payload && typeof payload === "object" && "data" in payload && payload.data
      ? (payload as { data: LinkSessionToProjectResponse }).data
      : (payload as LinkSessionToProjectResponse);

  console.log("✅ Связывание сессии завершено:", {
    payload,
    result,
  });

  return result;
};

/**
 * Отвязывание сессии интервью от проекта подготовки
 * Отправляет POST-запрос к /api/backend/session/unlink-project
 */
export const unlinkSessionFromProject = async (
  sessionId: number,
): Promise<UnlinkSessionFromProjectResponse> => {
  console.log("🔻 Отвязываем сессию от проекта:", { sessionId });

  const response = await secureFetch("/api/backend/session/unlink-project", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session_id: sessionId,
    }),
    csrfScope: "session.unlink",
  });

  console.log("📡 Ответ при отвязке сессии:", {
    status: response.status,
    statusText: response.statusText,
  });

  if (!response.ok) {
    const fallbackMessage = `Ошибка ${response.status}: ${response.statusText}`;
    try {
      const errorData = await response.json();
      console.error("❌ Failed to unlink session:", errorData);
      throw new Error(errorData.detail || errorData.message || fallbackMessage);
    } catch (parseError) {
      console.error("❌ Failed to parse unlink error JSON:", parseError);
      throw new Error(fallbackMessage);
    }
  }

  const payload = await response.json();
  const result =
    payload && typeof payload === "object" && "data" in payload && payload.data
      ? (payload as { data: UnlinkSessionFromProjectResponse }).data
      : (payload as UnlinkSessionFromProjectResponse);

  console.log("✅ Отвязка сессии завершена:", {
    payload,
    result,
  });

  return result;
};

/**
 * Получение детальной истории конкретной сессии интервью
 * Отправляет GET-запрос к /api/backend/session/{session_id}/history
 */
export const getSessionDetailedHistory = async (
  sessionId: string | number,
): Promise<SessionHistoryResponse> => {
  console.log("Sending session history request:", {
    url: `/api/backend/session/${sessionId}/history`,
    method: "GET",
    sessionId,
  });

  const response = await secureFetch(
    `/api/backend/session/${sessionId}/history`,
    {
      method: "GET",
      csrfScope: "session.history.detail",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  console.log("Session history response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Сбрасываем область истории, чтобы следующие запросы не использовали устаревший CSRF.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен детальной истории после ошибки", {
        scope: "session.history.detail",
        status: response.status,
        endpoint: "/api/backend/session/history",
        method: "GET",
      });
      csrfManager.invalidate("session.history.detail");
    }
    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const responseText = await response.text();
      console.error("Session history error response:", responseText);

      if (responseText) {
        try {
          const errorData = JSON.parse(responseText);

          if (errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              const messages = errorData.detail.map((err: unknown) => {
                if (typeof err === "string") {
                  return err;
                }
                if (typeof err === "object" && err !== null) {
                  const typedErr = err as {
                    msg?: string;
                    message?: string;
                    type?: string;
                  };
                  return (
                    typedErr.msg || typedErr.message || JSON.stringify(err)
                  );
                }
                return JSON.stringify(err);
              });
              errorMessage = messages.join("; ");
            } else if (typeof errorData.detail === "string") {
              errorMessage = errorData.detail;
            } else {
              errorMessage = JSON.stringify(errorData.detail);
            }
          } else if (errorData.message) {
            errorMessage = errorData.message;
          } else {
            errorMessage = JSON.stringify(errorData);
          }
        } catch (parseError) {
          console.error("Failed to parse error JSON:", parseError);
          if (responseText) {
            errorMessage = responseText;
          }
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Session history retrieved successfully:", data);
  return data;
};

/**
 * Продление активности сессии интервью
 * Отправляет POST-запрос к /api/backend/session/{session_id}/keep-alive
 */
export const keepSessionAlive = async (
  sessionId: string | number,
): Promise<KeepAliveResponse> => {
  console.log("Sending session keep-alive request:", {
    url: `/api/backend/session/${sessionId}/keep-alive`,
    method: "POST",
    sessionId,
  });

  const response = await secureFetch(
    `/api/backend/session/${sessionId}/keep-alive`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "continue_session",
      }),
    },
  );

  console.log("Session keep-alive response:", {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
  });

  if (!response.ok) {
    // Если keep-alive падает из-за авторизации, сбрасываем токен и даём таймеру повторить запрос.
    if (response.status === 403 || response.status === 401) {
      csrfLogger.warn("Сбрасываем CSRF токен keep-alive после ошибки", {
        scope: "session.keepAlive",
        status: response.status,
        endpoint: "/api/backend/session/keep-alive",
        method: "POST",
      });
      csrfManager.invalidate("session.keepAlive");
    }
    let errorMessage = `Ошибка ${response.status}: ${response.statusText}`;

    try {
      const responseText = await response.text();
      console.error("Session keep-alive error response:", responseText);

      if (responseText) {
        try {
          const errorData = JSON.parse(responseText);

          if (errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              const messages = errorData.detail.map((err: unknown) => {
                if (typeof err === "string") {
                  return err;
                }
                if (typeof err === "object" && err !== null) {
                  const typedErr = err as {
                    msg?: string;
                    message?: string;
                    type?: string;
                  };
                  return (
                    typedErr.msg || typedErr.message || JSON.stringify(err)
                  );
                }
                return JSON.stringify(err);
              });
              errorMessage = messages.join("; ");
            } else if (typeof errorData.detail === "string") {
              errorMessage = errorData.detail;
            } else {
              errorMessage = JSON.stringify(errorData.detail);
            }
          } else if (errorData.message) {
            errorMessage = errorData.message;
          } else {
            errorMessage = JSON.stringify(errorData);
          }
        } catch (parseError) {
          console.error("Failed to parse error JSON:", parseError);
          if (responseText) {
            errorMessage = responseText;
          }
        }
      }
    } catch (readError) {
      console.error("Failed to read error response:", readError);
    }

    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("Session keep-alive successful:", data);
  return data;
};
