import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { secureLogout } from "@/lib/secureAuth";

interface LogoutContentProps {
  userProfile?: {
    name: string;
    email: string;
  };
}

const LogoutContent: React.FC<LogoutContentProps> = ({ userProfile }) => {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      // Используем безопасный logout
      await secureLogout();
      // Перенаправляем на главную страницу после успешного logout
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
      // Fallback для совместимости
      if (typeof window !== "undefined") {
        localStorage.removeItem("dashboard-active-tab");
      }
      router.push("/");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleCancel = () => {
    router.push("/dashboard");
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-800 border border-red-500/20 rounded-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center text-white">
            <svg
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-red-400 text-lg font-semibold">
              Выход из системы
            </h3>
            <p className="text-gray-400 text-sm">Завершение текущей сессии</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-slate-700 rounded-lg p-4">
            <h4 className="text-white font-medium mb-2">Информация о сессии</h4>
            <div className="text-sm text-gray-300 space-y-1">
              <div>
                <strong>Пользователь:</strong>{" "}
                {userProfile?.name || "Не указано"}
              </div>
              <div>
                <strong>Email:</strong> {userProfile?.email || "Не указано"}
              </div>
              <div>
                <strong>Способ входа:</strong> Credentials
              </div>
            </div>
          </div>

          <div className="bg-yellow-900/20 border border-yellow-500/20 rounded-lg p-4">
            <p className="text-yellow-400 text-sm">
              ⚠️ После выхода все несохраненные данные будут потеряны
            </p>
          </div>

          <div className="bg-red-900/20 border border-red-500/20 rounded-lg p-4">
            <p className="text-red-400 text-sm mb-4">
              Вы действительно хотите выйти из системы?
            </p>

            <div className="flex gap-3">
              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-red-800 disabled:opacity-50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
              >
                {isLoggingOut ? "Выход..." : "Да, выйти"}
              </button>
              <button
                onClick={handleCancel}
                disabled={isLoggingOut}
                className="flex-1 bg-slate-600 hover:bg-slate-700 disabled:opacity-50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LogoutContent;
