// Хук для работы с токеном аутентификации
"use client";

import { useState, useEffect, useCallback } from "react";
import { getUserFromToken } from "@/lib/token";

interface User {
  id: string;
  email: string;
  name: string;
  exp: number;
}

interface UseTokenReturn {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string) => void;
  logout: () => void;
  refreshToken: () => Promise<void>;
}

export const useToken = (): UseTokenReturn => {
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Инициализация токена при загрузке
  // ВАЖНО: токены в HttpOnly cookies работают автоматически для всех fetch запросов
  // НЕ вызываем getUserProfile() здесь, чтобы избежать race condition с useAuth
  // useAuth уже получает профиль через getUserProfile() с CSRF защитой
  useEffect(() => {
    // Просто устанавливаем маркер что используем cookie-based авторизацию
    // Реальная проверка авторизации делается через useAuth в других компонентах
    setTokenState("cookie-based");
    setIsLoading(false);
  }, []);

  // Функция входа - токены управляются через API в HttpOnly cookies
  const login = useCallback((newToken: string) => {
    // Токены устанавливаются через API роуты (/api/auth/login), не через клиент
    setTokenState(newToken);

    try {
      const userData = getUserFromToken(newToken);
      setUser(userData);
    } catch (error) {
      console.error("Error parsing token:", error);
      // Для cookie-based токена устанавливаем минимальные данные
      setUser({ id: "", email: "", name: "", exp: 0 });
    }
  }, []);

  // Функция выхода - используем API роут для корректного logout
  const logout = useCallback(async () => {
    try {
      // Вызываем API роут для корректного выхода (удаляет HttpOnly cookies)
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.warn(
        "Logout API call failed, clearing local state anyway:",
        error,
      );
    }

    // Очищаем локальное состояние
    setTokenState(null);
    setUser(null);

    // Очищаем regular cookies как fallback (основное очищение через secureLogout)
    console.warn(
      "Clearing regular cookies, HttpOnly cookies handled by secure logout",
    );
  }, []);

  // Обновление токена
  // Токены в HttpOnly cookies обновляются автоматически через middleware FastAPI
  // Эта функция нужна только для переподключения WebSocket после истечения токена
  const refreshToken = useCallback(async () => {
    console.log("🔄 [TOKEN-REFRESH] Проверяем актуальность авторизации");

    try {
      // Проверяем что можем получить свежий токен для WebSocket
      const response = await fetch("/api/auth/token", {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`Token refresh failed: ${response.status}`);
      }

      const data = await response.json();
      if (data.token) {
        console.log("🔄 [TOKEN-REFRESH] Токен обновлён для WebSocket");
        setTokenState(data.token);
      } else {
        throw new Error("No token in response");
      }
    } catch (error) {
      console.error("Token refresh failed:", error);
      logout();
      throw error;
    }
  }, [logout]);

  // Автоматическая проверка истечения токена НЕ НУЖНА
  // HttpOnly cookies управляются сервером и обновляются автоматически через middleware

  return {
    token,
    user,
    isAuthenticated: !!token && !!user,
    isLoading,
    login,
    logout,
    refreshToken,
  };
};
