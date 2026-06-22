import { useState, useEffect, useCallback } from "react";
import {
  getUserProfile,
  type UserProfileResponse,
} from "../services/profileApi";
import { csrfManager } from "@/lib/csrfManager";
import { csrfLogger } from "@/lib/loggers/csrfLogger";

interface User {
  id: string;
  email: string;
  name: string;
}

// Используем тип из profileApi для совместимости
type FullProfileData = UserProfileResponse;

interface UseAuthResult {
  user: User | null;
  profile: FullProfileData | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  checkAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

/**
 * Centralised auth hook that reuses the CSRF-aware profile API and exposes basic auth state.
 */
export const useAuth = (): UseAuthResult => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [profile, setProfile] = useState<FullProfileData | null>(null);

  const checkAuth = useCallback(async () => {
    try {
      setIsLoading(true);

      // Delegate to the profile API which already handles CSRF tokens automatically.
      console.log("� Запрашиваем профиль через profileApi с CSRF защитой");
      const profileData = await getUserProfile();

      // Устанавливаем данные профиля
      setProfile(profileData);

      // Извлекаем user ID с поддержкой разных полей от бэкенда
      const derivedId = ((): string => {
        // Приоритет: user_guid > guid > id (для обратной совместимости)
        if (profileData.user_guid) return String(profileData.user_guid);
        if (profileData.guid) return String(profileData.guid);
        if (profileData.id !== undefined && profileData.id !== null)
          return String(profileData.id);
        return "";
      })();

      console.log("👤 [USEAUTH] Извлечен user ID:", {
        derivedId,
        user_guid: profileData.user_guid,
        guid: profileData.guid,
        id: profileData.id,
      });

      setUser({
        id: derivedId,
        email: profileData.email || "",
        name: profileData.name || profileData.email || "",
      });
      setIsAuthenticated(true);

      console.log("✅ Профиль успешно загружен через profileApi");
    } catch (error) {
      console.error("❌ Ошибка загрузки профиля:", error);
      // Ensure we drop potentially bad CSRF tokens before the next attempt.
      csrfLogger.warn("Сбрасываем CSRF токен профиля после ошибки загрузки", {
        scope: "profile",
        error,
      });
      csrfManager.invalidate("profile");
      setUser(null);
      setProfile(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    // Optimistically reset local state before awaiting async cleanup.
    setUser(null);
    setIsAuthenticated(false);
    const { secureLogout } = await import("@/lib/secureAuth");
    await secureLogout();
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return {
    user,
    profile,
    isLoading,
    isAuthenticated,
    checkAuth,
    logout,
  };
};
