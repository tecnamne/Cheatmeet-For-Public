"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  clearAllAuthData,
  isTokenValid,
  isTokenVersionCompatible,
  getTokenFromCookies,
} from "../lib/token";

/**
 * Компонент для обработки состояния авторизации после деплоя
 * Проверяет и очищает устаревшие токены
 */
export const AuthStateHandler: React.FC = () => {
  const router = useRouter();

  useEffect(() => {
    const checkAuthState = () => {
      const token = getTokenFromCookies();
      const currentPath = window.location.pathname;

      // Пропускаем проверку на страницах авторизации - пусть useAuthSync обработает
      if (
        currentPath.startsWith("/login") ||
        currentPath.startsWith("/register")
      ) {
        return;
      }

      if (token) {
        // Проверяем валидность токена (только если он вообще виден — значит не HttpOnly)
        if (!isTokenValid(token) || !isTokenVersionCompatible(token)) {
          console.log(
            "Invalid or incompatible token detected (non-HttpOnly), clearing auth data",
          );
          clearAllAuthData();
          const protectedPaths = ["/dashboard", "/interview", "/profile"];
          if (protectedPaths.some((path) => currentPath.startsWith(path))) {
            router.push("/login");
          }
        }
      } else {
        // Вариант: токен HttpOnly (невиден в document.cookie) ИЛИ его реально нет.
        // Не делаем немедленный redirect. Окончательное решение принимает useAuth (через /api/profile) + глобальный 401 interceptor.
        // Чтобы не было лишнего шума:
        // console.log('AuthStateHandler: token not visible (likely HttpOnly); skip client-side redirect')
      }
    };

    // Небольшая задержка чтобы дать время useAuthSync синхронизировать токен
    const timeoutId = setTimeout(checkAuthState, 500);

    // Проверяем при фокусе на окно (пользователь вернулся на сайт)
    const handleFocus = () => {
      // Также даем время на синхронизацию при фокусе
      setTimeout(checkAuthState, 200);
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [router]);

  return null; // Этот компонент ничего не рендерит
};

export default AuthStateHandler;
