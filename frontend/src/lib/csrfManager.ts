import {
  CSRF_ENDPOINTS,
  csrfConfig,
  type CsrfFetchMode,
  type CsrfScope,
} from "./csrfConfig";
import { csrfLogger } from "./loggers/csrfLogger";

/**
 * Buffer window used to eagerly refresh tokens before backend considers them expired.
 */
const SAFETY_WINDOW_MS = 30_000;

/** Shape returned by the backend proxy when issuing a CSRF token. */
interface BackendCsrfResponse {
  csrf_token: string;
  expires_at?: number;
  expires_in?: number;
  user_guid?: string;
  session_id?: string;
}

/** Cached token enriched with metadata required by the manager. */
interface CachedTokenEntry {
  token: string;
  expiresAt: number;
  scope: CsrfScope;
  fetchMode: CsrfFetchMode;
}

interface GetTokenOptions {
  forceRefresh?: boolean;
}

/** We only persist to storage when executing in the browser. */
const isBrowser = (): boolean => typeof window !== "undefined";

/** Compose storage keys so each scope gets its own slot. */
const storageKey = (scope: CsrfScope): string => `csrf:${scope}`;

const readPersistedEntry = (scope: CsrfScope): CachedTokenEntry | null => {
  if (!isBrowser()) {
    return null;
  }

  try {
    const raw = sessionStorage.getItem(storageKey(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTokenEntry;
    if (!parsed || typeof parsed.token !== "string") return null;
    return parsed;
  } catch (error) {
    csrfLogger.warn("Не удалось прочитать CSRF токен из sessionStorage", {
      scope,
      error,
    });
    return null;
  }
};

const persistEntry = (entry: CachedTokenEntry): void => {
  if (!isBrowser()) {
    return;
  }

  try {
    sessionStorage.setItem(storageKey(entry.scope), JSON.stringify(entry));
  } catch (error) {
    csrfLogger.warn("Не удалось сохранить CSRF токен в sessionStorage", {
      scope: entry.scope,
      error,
    });
  }
};

const removePersistedEntry = (scope: CsrfScope): void => {
  if (!isBrowser()) {
    return;
  }

  try {
    sessionStorage.removeItem(storageKey(scope));
  } catch (error) {
    csrfLogger.warn("Не удалось очистить CSRF токен из sessionStorage", {
      scope,
      error,
    });
  }
};

/**
 * Handles token lifecycle across memory and sessionStorage to minimise network traffic
 * while keeping tokens fresh on both client and server rendering contexts.
 */
class CsrfManager {
  private readonly memoryCache = new Map<CsrfScope, CachedTokenEntry>();
  // Request deduplication: если уже идет запрос токена, переиспользуем его Promise
  private readonly inflightRequests = new Map<
    string,
    Promise<CachedTokenEntry>
  >();

  async getToken(
    scope: CsrfScope,
    options: GetTokenOptions = {},
  ): Promise<string> {
    // Try cache first unless the caller explicitly demands a refresh.
    csrfLogger.debug("Запрошен CSRF токен", {
      scope,
      forceRefresh: Boolean(options.forceRefresh),
    });

    const config = csrfConfig.get(scope);

    if (!options.forceRefresh) {
      const cached = this.getCachedEntry(scope);
      if (cached) {
        csrfLogger.debug("Используем кэшированный CSRF токен", {
          scope,
          expiresAt: cached.expiresAt,
        });
        return cached.token;
      }
    }

    // Request deduplication key: scope + fetchMode
    const requestKey = `${scope}:${config.fetchMode}`;

    // Если уже идет запрос для этого scope+mode, переиспользуем его
    const inflight = this.inflightRequests.get(requestKey);
    if (inflight) {
      csrfLogger.debug("Переиспользуем текущий запрос CSRF токена", {
        scope,
        fetchMode: config.fetchMode,
      });
      const entry = await inflight;
      return entry.token;
    }

    // Создаем новый запрос и кэшируем Promise
    const fetchPromise = this.fetchFreshEntry(config.fetchMode, scope);
    this.inflightRequests.set(requestKey, fetchPromise);

    try {
      const entry = await fetchPromise;
      this.storeEntry(entry);
      csrfLogger.info("Получен обновлённый CSRF токен", {
        scope,
        expiresAt: entry.expiresAt,
      });
      return entry.token;
    } finally {
      // Удаляем из inflight после завершения (успешного или с ошибкой)
      this.inflightRequests.delete(requestKey);
    }
  }

  invalidate(scope: CsrfScope): void {
    // Remove both in-memory and persisted entry to avoid stale tokens.
    this.memoryCache.delete(scope);
    removePersistedEntry(scope);
    csrfLogger.info("CSRF токен сброшен", { scope });
  }

  invalidateAll(): void {
    this.memoryCache.clear();
    csrfLogger.info("Очистка всех CSRF токенов");
    if (!isBrowser()) return;

    // When running in the browser we also clear sessionStorage cache.
    csrfConfig.list().forEach((item) => {
      removePersistedEntry(item.scope);
    });
  }

  private getCachedEntry(scope: CsrfScope): CachedTokenEntry | null {
    const memoryEntry = this.memoryCache.get(scope);
    const entry = memoryEntry ?? readPersistedEntry(scope);

    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (entry.expiresAt > now + SAFETY_WINDOW_MS) {
      if (!memoryEntry) {
        this.memoryCache.set(scope, entry);
      }
      return entry;
    }

    // Avoid using nearly expired tokens to reduce backend rejections.
    csrfLogger.debug("CSRF токен истёк, требуется обновление", {
      scope,
      expiresAt: entry.expiresAt,
      now,
    });
    this.invalidate(scope);
    return null;
  }

  private async fetchFreshEntry(
    fetchMode: CsrfFetchMode,
    scope: CsrfScope,
  ): Promise<CachedTokenEntry> {
    const endpoint =
      fetchMode === "authenticated"
        ? CSRF_ENDPOINTS.authenticated
        : CSRF_ENDPOINTS.anonymous;

    csrfLogger.debug("Запрос нового CSRF токена у бэкенда", {
      scope,
      fetchMode,
      endpoint,
    });

    let response: Response;

    try {
      response = await fetch(endpoint, {
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });
    } catch (error) {
      csrfLogger.error("CSRF запрос завершился с ошибкой сети", {
        scope,
        fetchMode,
        endpoint,
        error,
      });
      throw error;
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");

      // 401 для authenticated режима - ожидаемая ситуация при истекших токенах
      // ApiInterceptor обработает это и выполнит logout, не нужно шуметь в логах
      if (response.status === 401 && fetchMode === "authenticated") {
        csrfLogger.info(
          "Запрос CSRF токена отклонен: токены авторизации истекли (будет выполнен logout)",
          {
            scope,
            fetchMode,
            endpoint,
            status: response.status,
          },
        );
        throw new Error(
          `Authentication required for CSRF token (${response.status})`,
        );
      }

      csrfLogger.error("Бэкенд вернул ошибку при получении CSRF токена", {
        scope,
        fetchMode,
        endpoint,
        status: response.status,
        errorText,
      });
      throw new Error(
        `Failed to fetch CSRF token (${response.status}): ${errorText}`,
      );
    }

    const rawPayload = await response.json();

    // proxyRequestWithAuth возвращает формат { success: true, data: {...} } для авторизованных запросов
    // Анонимный endpoint возвращает прямой формат { csrf_token, ... }
    const payload = (
      rawPayload && "success" in rawPayload && rawPayload.data
        ? rawPayload.data
        : rawPayload
    ) as BackendCsrfResponse;

    if (!payload || typeof payload.csrf_token !== "string") {
      csrfLogger.error("Бэкенд вернул некорректный CSRF токен", {
        scope,
        fetchMode,
        endpoint,
        payload,
        rawPayload,
      });
      throw new Error("Invalid CSRF payload received from backend proxy");
    }

    const expiresAt = this.resolveExpiresAt(payload);

    return {
      token: payload.csrf_token,
      expiresAt,
      scope,
      fetchMode,
    };
  }

  private resolveExpiresAt(payload: BackendCsrfResponse): number {
    // Prefer absolute timestamp when provided to stay aligned with backend.
    if (payload.expires_at && Number.isFinite(payload.expires_at)) {
      return payload.expires_at * 1000;
    }

    // Fallback to relative TTL when the server provides seconds.
    if (payload.expires_in && Number.isFinite(payload.expires_in)) {
      return Date.now() + payload.expires_in * 1000;
    }

    // Fallback: 10 минут жизни если бэкенд не прислал метрики
    return Date.now() + 10 * 60 * 1000;
  }

  private storeEntry(entry: CachedTokenEntry): void {
    // Always warm the in-memory cache and mirror it to sessionStorage for reloads.
    this.memoryCache.set(entry.scope, entry);
    persistEntry(entry);
  }
}

export const csrfManager = new CsrfManager();
