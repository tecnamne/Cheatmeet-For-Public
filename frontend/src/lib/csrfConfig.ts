/**
 * Declarative registry describing every backend resource protected by CSRF.
 * Each scope is consumed by both client fetch helpers and server guards to
 * ensure we request the correct token variant and apply the proper HTTP verbs.
 */
export type CsrfScope =
  | "profile"
  | "auth.logout"
  | "auth.delete-account"
  | "auth.change-password"
  | "auth.reset-password"
  | "session.history"
  | "session.active"
  | "session.keepAlive"
  | "session.reopen"
  | "session.complete"
  | "session.close"
  | "session.history.detail"
  | "session.history.analysis"
  | "session.notes"
  | "session.detail"
  | "session.link"
  | "session.unlink"
  | "user.minutes"
  | "user.tariffs"
  | "files.resume"
  | "files.upload"
  | "projects"
  | "projects.stages"
  | "session.init"
  | "session.init-gemini";

export type CsrfFetchMode = "authenticated" | "anonymous";

export interface ProtectedEndpointConfig {
  /** Logical name used to cache CSRF tokens per business capability. */
  readonly scope: CsrfScope;
  /**
   * Canonical backend route (without leading slash). For dynamic segments we
   * store the template so developers can quickly see the mapping.
   */
  readonly backendPath: string;
  /** Optional matcher used when `backendPath` contains dynamic placeholders. */
  readonly backendMatcher?: RegExp;
  /** HTTP verbs that require a CSRF token for this scope. */
  readonly methods: readonly string[];
  /** Whether token must be fetched as an authenticated user or anonymously. */
  readonly fetchMode: CsrfFetchMode;
  /**
   * Russian copy used in documentation and logs so product teams understand
   * which domain action the scope relates to.
   */
  readonly description: string;
}

/**
 * Single source of truth for CSRF guarded endpoints. When adding new backend
 * routes, extend this object so both the client wrapper and edge proxy
 * automatically recognise and protect the interaction.
 */
const PROTECTED_ENDPOINTS: Record<CsrfScope, ProtectedEndpointConfig> = {
  profile: {
    scope: "profile",
    backendPath: "backend/profile",
    methods: ["GET", "PUT"],
    fetchMode: "authenticated",
    description: "Информация о профиле пользователя и его обновление",
  },
  "auth.logout": {
    scope: "auth.logout",
    backendPath: "backend/auth/logout",
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Выход из системы с отзывом токенов",
  },
  "auth.delete-account": {
    scope: "auth.delete-account",
    backendPath: "backend/auth/delete-account",
    methods: ["DELETE"],
    fetchMode: "authenticated",
    description: "Удаление аккаунта пользователя",
  },
  "auth.change-password": {
    scope: "auth.change-password",
    backendPath: "backend/auth/change-password",
    methods: ["PUT"],
    fetchMode: "authenticated",
    description: "Изменение пароля пользователя",
  },
  "auth.reset-password": {
    scope: "auth.reset-password",
    backendPath: "backend/auth/reset-password",
    methods: ["POST"],
    fetchMode: "anonymous",
    description: "Сброс пароля через токен восстановления",
  },
  "session.history": {
    scope: "session.history",
    backendPath: "backend/session/history",
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "История собеседований пользователя",
  },
  "session.active": {
    scope: "session.active",
    backendPath: "backend/session/active",
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Список активных сессий интервью",
  },
  "session.keepAlive": {
    scope: "session.keepAlive",
    backendPath: "backend/session/:sessionId/keep-alive",
    backendMatcher: /^backend\/session\/[^/]+\/keep-alive$/,
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Поддержание активной сессии интервью",
  },
  "session.reopen": {
    scope: "session.reopen",
    backendPath: "backend/session/:sessionId/reopen",
    backendMatcher: /^backend\/session\/[^/]+\/reopen$/,
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Переоткрытие завершённой сессии интервью",
  },
  "session.complete": {
    scope: "session.complete",
    backendPath: "backend/session/complete",
    methods: ["PUT"],
    fetchMode: "authenticated",
    description: "Завершение активной сессии интервью",
  },
  "session.close": {
    scope: "session.close",
    backendPath: "backend/session/:sessionId",
    backendMatcher: /^backend\/session\/[^/]+$/,
    methods: ["DELETE"],
    fetchMode: "authenticated",
    description: "Принудительное закрытие активной сессии интервью",
  },
  "session.history.detail": {
    scope: "session.history.detail",
    backendPath: "backend/session/:sessionId/history",
    backendMatcher: /^backend\/session\/[^/]+\/history$/,
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Детальная история конкретной сессии интервью",
  },
  "session.history.analysis": {
    scope: "session.history.analysis",
    backendPath: "backend/session/:sessionId/history-analysis",
    backendMatcher: /^backend\/session\/[^/]+\/history-analysis$/,
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Анализ истории сессии интервью с AI оценкой",
  },
  "session.notes": {
    scope: "session.notes",
    backendPath: "backend/session/:sessionId/notes",
    backendMatcher: /^backend\/session\/[^/]+\/notes$/,
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Заметки конкретной сессии интервью",
  },
  "session.detail": {
    scope: "session.detail",
    backendPath: "backend/session/:sessionId",
    backendMatcher: /^backend\/session\/[^/]+$/,
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Детальная информация о сессии интервью",
  },
  "session.link": {
    scope: "session.link",
    backendPath: "backend/session/link-project",
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Связывание сессии интервью с проектом подготовки",
  },
  "session.unlink": {
    scope: "session.unlink",
    backendPath: "backend/session/unlink-project",
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Отвязка сессии интервью от проекта подготовки",
  },
  "user.minutes": {
    scope: "user.minutes",
    backendPath: "backend/user/minutes-status",
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Статистика минут пользователя",
  },
  "user.tariffs": {
    scope: "user.tariffs",
    backendPath: "backend/tariffs",
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Информация о тарифах пользователя",
  },
  "files.resume": {
    scope: "files.resume",
    backendPath: "backend/files/resume",
    methods: ["GET", "PUT", "DELETE", "POST"],
    fetchMode: "authenticated",
    description: "Работа с резюме пользователя (загрузка, замена, удаление)",
  },
  "files.upload": {
    scope: "files.upload",
    backendPath: "backend/files/upload-resume",
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Загрузка нового резюме пользователя",
  },
  projects: {
    scope: "projects",
    backendPath: "backend/projects",
    methods: ["GET", "POST", "PUT", "DELETE"],
    fetchMode: "authenticated",
    description: "Получение и создание проектов пользователя",
  },
  "projects.stages": {
    scope: "projects.stages",
    backendPath: "backend/projects/stages",
    methods: ["GET"],
    fetchMode: "authenticated",
    description: "Получение доступных этапов проектов",
  },
  "session.init": {
    scope: "session.init",
    backendPath: "backend/session/init",
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Инициализация новой сессии собеседования",
  },
  "session.init-gemini": {
    scope: "session.init-gemini",
    backendPath: "backend/session/init-gemini",
    methods: ["POST"],
    fetchMode: "authenticated",
    description: "Инициализация Gemini сессии для AI-коучинга",
  },
};

/**
 * Utility helpers consumed by client/server CSRF helpers to retrieve configs.
 */
export const csrfConfig = {
  get(scope: CsrfScope): ProtectedEndpointConfig {
    const config = PROTECTED_ENDPOINTS[scope];
    if (!config) {
      throw new Error(`CSRF config for scope "${scope}" is not defined`);
    }
    return config;
  },
  findByBackendPath(backendPath: string): ProtectedEndpointConfig | null {
    // Normalise the value because API routes typically pass paths without `/`.
    const normalized = backendPath.replace(/^\//, "");
    const entry = Object.values(PROTECTED_ENDPOINTS).find(
      (item) =>
        item.backendPath === normalized ||
        item.backendMatcher?.test(normalized),
    );
    return entry ?? null;
  },
  list(): readonly ProtectedEndpointConfig[] {
    return Object.values(PROTECTED_ENDPOINTS);
  },
};

/**
 * Well-known backend endpoints that issue CSRF tokens. Anonymous version is
 * used pre-login when the user has no authenticated session yet.
 */
export const CSRF_ENDPOINTS = {
  authenticated: "/api/backend/auth/csrf-token",
  anonymous: "/api/backend/auth/csrf-token/anonymous",
} as const;
