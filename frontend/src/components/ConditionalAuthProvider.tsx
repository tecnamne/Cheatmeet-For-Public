"use client";

import { usePathname } from "next/navigation";
import AuthProvider from "./AuthProvider";
import AuthStateHandler from "./AuthStateHandler";

interface ConditionalAuthProviderProps {
  children: React.ReactNode;
}

/**
 * Условно применяет AuthProvider только на страницах, где нужна аутентификация
 */
const ConditionalAuthProvider: React.FC<ConditionalAuthProviderProps> = ({
  children,
}) => {
  const pathname = usePathname();

  // Страницы, которые НЕ требуют AuthProvider
  const publicRoutes = [
    "/",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ];

  // Проверяем, является ли текущий маршрут публичным
  const isPublicRoute = publicRoutes.some((route) => {
    if (route === "/") {
      return pathname === "/";
    }
    return pathname.startsWith(route);
  });

  // Если это публичная страница, не оборачиваем в AuthProvider
  if (isPublicRoute) {
    return <>{children}</>;
  }

  // Для всех остальных страниц используем AuthProvider
  return (
    <AuthProvider>
      <AuthStateHandler />
      {children}
    </AuthProvider>
  );
};

export default ConditionalAuthProvider;
