// Типы для системы авторизации и восстановления пароля

export interface ValidationError {
  loc: string[];
  msg: string;
  type: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message: string;
}

export interface AuthErrorResponse {
  detail: string | ValidationError[];
}

// Типы для системы ограничений и очереди
export interface RegisterLimitsResponse {
  message: string;
  limits_exceeded: true;
}

export interface LoginQueueResponse {
  access_token: null;
  refresh_token: null;
  token_type: null;
  expires_in: null;
  user: null;
  message: string;
  action: "queue_notification";
}

// Объединенный тип для ответов регистрации
export interface RegisterResponse {
  success?: boolean;
  message?: string;
  user?: object;
  error?: string;
  // Поля для случая с ограничениями
  limits_exceeded?: boolean;
  // Поля для случая с автоматической авторизацией
  access_token?: string | null;
  refresh_token?: string | null;
  token_type?: string | null;
  expires_in?: number | null;
}

// Объединенный тип для ответов авторизации
export interface LoginResponse {
  access_token?: string | null;
  refresh_token?: string | null;
  token_type?: string | null;
  expires_in?: number | null;
  user?: object | null;
  message?: string;
  action?: string;
  success?: boolean;
  error?: string;
}
