/**
 * Device Fingerprinting для привязки токенов к устройству
 *
 * Генерирует уникальный ID устройства на основе:
 * - User Agent
 * - Screen resolution
 * - Timezone
 * - Language preferences
 * - Canvas fingerprint (опционально)
 *
 * ID сохраняется в localStorage и используется в:
 * - POST /api/backend/auth/login (header X-Device-Id)
 * - POST /api/backend/auth/refresh (header X-Device-Id)
 *
 * Backend использует device_id для:
 * - Обнаружения подозрительной активности (логин с нового устройства)
 * - Валидации refresh токенов (несовпадение device_id = warning)
 * - Ограничения количества активных сессий на устройство
 */

const DEVICE_ID_KEY = "ai-interview-copilot_device_id";

/**
 * Генерация fingerprint на основе характеристик браузера/устройства
 */
function generateFingerprint(): string {
  if (typeof window === "undefined") {
    // SSR - генерируем временный ID
    return `ssr-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  const components = [
    navigator.userAgent,
    navigator.language,
    screen.colorDepth,
    screen.width,
    screen.height,
    new Date().getTimezoneOffset(),
    navigator.hardwareConcurrency || "unknown",
    navigator.platform,
  ];

  // Простой hash функция (для production лучше использовать crypto API)
  const fingerprint = components.join("|");
  return hashString(fingerprint);
}

/**
 * Простая hash функция (DJB2 algorithm)
 */
function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) + hash + str.charCodeAt(i);
  }
  // Конвертируем в положительное число и base36 для компактности
  return Math.abs(hash).toString(36);
}

/**
 * Получить device ID (генерирует и сохраняет если отсутствует)
 */
export function getDeviceId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    // Проверяем localStorage
    let deviceId = localStorage.getItem(DEVICE_ID_KEY);

    if (!deviceId) {
      // Генерируем новый fingerprint
      const fingerprint = generateFingerprint();
      const timestamp = Date.now().toString(36);
      deviceId = `${fingerprint}-${timestamp}`;

      // Сохраняем в localStorage
      localStorage.setItem(DEVICE_ID_KEY, deviceId);

      console.log("🔐 [DeviceFingerprint] Новый device ID создан:", deviceId);
    }

    return deviceId;
  } catch (error) {
    // localStorage недоступен (private mode, etc)
    console.warn(
      "⚠️ [DeviceFingerprint] Не удалось получить device ID:",
      error,
    );
    return null;
  }
}

/**
 * Сбросить device ID (например, при logout)
 */
export function resetDeviceId(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    localStorage.removeItem(DEVICE_ID_KEY);
    console.log("🔐 [DeviceFingerprint] Device ID сброшен");
  } catch (error) {
    console.warn(
      "⚠️ [DeviceFingerprint] Не удалось сбросить device ID:",
      error,
    );
  }
}

/**
 * Проверить существует ли device ID
 */
export function hasDeviceId(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return localStorage.getItem(DEVICE_ID_KEY) !== null;
  } catch {
    return false;
  }
}
