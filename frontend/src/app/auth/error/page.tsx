"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  const getErrorMessage = (error: string | null) => {
    switch (error) {
      case "Configuration":
        return "Ошибка конфигурации сервера. Пожалуйста, обратитесь к администратору.";
      case "AccessDenied":
        return "Доступ запрещен. Вы отменили авторизацию.";
      case "Verification":
        return "Токен истек или недействителен. Попробуйте снова.";
      case "BackendUnavailable":
        return "Сервер авторизации временно недоступен. Попробуйте позже.";
      case "InvalidState":
        return "Ошибка безопасности. Попробуйте снова.";
      case "BackendError":
        return "Ошибка сервера при обработке авторизации. Попробуйте позже.";
      case "InvalidResponse":
        return "Некорректный ответ сервера. Попробуйте позже.";
      case "ProcessingError":
        return "Ошибка обработки данных авторизации. Попробуйте снова.";
      default:
        return "Произошла ошибка при авторизации. Попробуйте снова.";
    }
  };

  const getErrorDetails = () => {
    const details = searchParams.get("details");
    if (details && process.env.NODE_ENV === "development") {
      return (
        <div className="mt-4 p-3 bg-gray-50 rounded text-sm text-gray-700">
          <strong>Детали ошибки (только в dev режиме):</strong>
          <br />
          {decodeURIComponent(details)}
        </div>
      );
    }
    return null;
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="bg-white shadow-md rounded-lg p-8 w-full max-w-md text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">
            Ошибка авторизации
          </h1>
          <p className="text-gray-600 mb-6">{getErrorMessage(error)}</p>
          {getErrorDetails()}
        </div>

        <div className="space-y-3">
          <Link
            href="/login"
            className="w-full bg-blue-600 text-white py-2 px-4 rounded font-medium hover:bg-blue-700 transition inline-block"
          >
            Попробовать снова
          </Link>

          <Link
            href="/"
            className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded font-medium hover:bg-gray-200 transition inline-block"
          >
            На главную
          </Link>
        </div>

        {error && (
          <div className="mt-6 p-3 bg-gray-50 rounded text-sm text-gray-500">
            Код ошибки: {error}
          </div>
        )}
      </div>
    </main>
  );
}

export default function AuthError() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-gray-100">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Загрузка...</p>
          </div>
        </main>
      }
    >
      <AuthErrorContent />
    </Suspense>
  );
}
