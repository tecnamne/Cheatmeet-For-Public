"use client";

import { useEffect } from "react";
import { enableGlobalFetchInterceptor } from "../lib/apiInterceptor";

/**
 * Компонент для инициализации глобального перехватчика API запросов
 * Автоматически обрабатывает 401 ошибки и выполняет logout
 */
export function ApiInterceptorProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    // Активируем глобальный перехватчик fetch при загрузке приложения
    enableGlobalFetchInterceptor();
  }, []);

  return <>{children}</>;
}
