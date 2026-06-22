"use client";

import React, { useState, useEffect } from "react";
import ServerErrorModal from "./ServerErrorModal";
import { setServerErrorModalHandler } from "@/lib/apiInterceptor";

/**
 * Провайдер для глобального отображения ошибок сервера (5xx)
 * Интегрируется с apiInterceptor для автоматического показа модалок
 */
export default function ServerErrorProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [errorState, setErrorState] = useState<{
    isOpen: boolean;
    errorCode?: number;
    errorMessage?: string;
  }>({
    isOpen: false,
  });

  useEffect(() => {
    // Регистрируем обработчик для apiInterceptor
    setServerErrorModalHandler((errorCode?: number, errorMessage?: string) => {
      setErrorState({
        isOpen: true,
        errorCode,
        errorMessage,
      });
    });

    // Cleanup при размонтировании
    return () => {
      setServerErrorModalHandler(() => {
        // No-op
      });
    };
  }, []);

  const handleRetry = () => {
    setErrorState({ isOpen: false });
    // Перезагружаем страницу для повтора запроса
    window.location.reload();
  };

  const handleClose = () => {
    setErrorState({ isOpen: false });
  };

  return (
    <>
      {children}
      <ServerErrorModal
        isOpen={errorState.isOpen}
        errorCode={errorState.errorCode}
        errorMessage={errorState.errorMessage}
        onRetry={handleRetry}
        onClose={handleClose}
      />
    </>
  );
}
