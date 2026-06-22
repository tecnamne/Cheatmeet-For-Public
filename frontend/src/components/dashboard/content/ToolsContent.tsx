import React, { useState } from "react";
import { useRouter } from "next/navigation";
import ChangePasswordForm from "../tools/ChangePasswordForm";
import LinkEmailForm from "../tools/LinkEmailForm";
import { changeUserPassword } from "@/services/profileApi";
import { AlertDialog, AppDialog, ConfirmDialog } from "@/components/modals";
import { secureLogout } from "@/lib/secureAuth";

interface ToolsContentProps {
  userProfile?: {
    name: string;
    email: string;
  };
}

const ToolsContent: React.FC<ToolsContentProps> = ({ userProfile }) => {
  const router = useRouter();
  const [activeModal, setActiveModal] = useState<
    "password" | "email" | "logout" | null
  >(null);

  // Состояние для модального окна успеха
  const [successModal, setSuccessModal] = useState({
    isOpen: false,
    message: "",
  });

  const handleChangePassword = async (
    oldPassword: string,
    newPassword: string,
  ) => {
    try {
      console.log("Changing password...");

      // Вызываем API смены пароля
      await changeUserPassword({
        old_password: oldPassword,
        new_password: newPassword,
      });

      // Show success and close modal
      setSuccessModal({ isOpen: true, message: "Пароль успешно изменен!" });
      setActiveModal(null);
    } catch (error) {
      console.error("Password change error:", error);
      // Пробрасываем ошибку в форму для отображения
      throw error;
    }
  };

  const handleLinkEmail = async (email: string, password: string) => {
    // TODO: Implement email linking API call
    console.log("Linking email...", {
      email,
      password: password.length > 0 ? "***" : "",
    });

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // For now, just show success and close modal
    setSuccessModal({
      isOpen: true,
      message: "Email успешно привязан! Проверьте почту для подтверждения.",
    });
    setActiveModal(null);
  };

  const handleLogout = async () => {
    try {
      // Используем безопасный logout
      await secureLogout();
      // Перенаправляем на главную страницу после успешного logout
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
      // Fallback для совместимости
      localStorage.removeItem("dashboard-active-tab");
      router.push("/");
    }
  };

  const closeModal = () => setActiveModal(null);

  return (
    <div className="space-y-6">
      {/* Account Tools */}
      <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center text-white font-bold text-lg">
            🔐
          </div>
          <div>
            <h3 className="text-blue-400 text-lg font-semibold">
              Безопасность аккаунта
            </h3>
            <p className="text-gray-400 text-sm">
              Управление паролем и привязкой почты
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => setActiveModal("password")}
            className="w-full bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white py-3 px-4 rounded-lg text-left transition-colors flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-blue-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium">Сменить пароль</div>
                <div className="text-sm text-gray-400">
                  Изменить пароль для входа в систему
                </div>
              </div>
            </div>
            <span className="text-gray-400">→</span>
          </button>

          <button
            onClick={() => setActiveModal("email")}
            className="w-full bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white py-3 px-4 rounded-lg text-left transition-colors flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-green-500/20 rounded-lg flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-green-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium">Привязать почту</div>
                <div className="text-sm text-gray-400">
                  {userProfile?.email
                    ? `Текущий: ${userProfile.email}`
                    : "Добавить email к аккаунту"}
                </div>
              </div>
            </div>
            <span className="text-gray-400">→</span>
          </button>
        </div>
      </div>

      {/* System Tools */}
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
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-red-400 text-lg font-semibold">
              Системные функции
            </h3>
            <p className="text-gray-400 text-sm">
              Управление сессией и выход из системы
            </p>
          </div>
        </div>

        <button
          onClick={() => setActiveModal("logout")}
          className="w-full bg-red-900/20 hover:bg-red-900/30 border border-red-500/20 text-white py-3 px-4 rounded-lg text-left transition-colors flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-red-500/20 rounded-lg flex items-center justify-center">
              <svg
                className="w-4 h-4 text-red-400"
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
              <div className="font-medium text-red-400">Выйти из системы</div>
              <div className="text-sm text-gray-400">
                Завершить текущую сессию
              </div>
            </div>
          </div>
          <span className="text-gray-400">→</span>
        </button>
      </div>

      {/* Modals */}
      <AppDialog
        isOpen={activeModal === "password"}
        onClose={closeModal}
        title="Смена пароля"
        subtitle="Измените пароль для входа в систему"
        tone="info"
        maxWidth="sm"
      >
        <ChangePasswordForm
          onSubmit={handleChangePassword}
          onCancel={closeModal}
        />
      </AppDialog>

      <AppDialog
        isOpen={activeModal === "email"}
        onClose={closeModal}
        title="Привязка email"
        subtitle="Добавьте или замените email для аккаунта"
        tone="info"
        maxWidth="sm"
      >
        <LinkEmailForm
          currentEmail={userProfile?.email || undefined}
          onSubmit={handleLinkEmail}
          onCancel={closeModal}
        />
      </AppDialog>

      <ConfirmDialog
        isOpen={activeModal === "logout"}
        onClose={closeModal}
        onConfirm={handleLogout}
        title="Выход из системы"
        message={
          <div className="space-y-3">
            <p className="text-sm text-[color:var(--color-text-secondary)]">
              {userProfile?.name
                ? `Вы действительно хотите выйти из аккаунта ${userProfile.name}?`
                : "Вы действительно хотите выйти из системы?"}
            </p>
            <div className="rounded-lg border border-[color:var(--color-border-warning)] bg-[color:var(--color-surface-warning)] p-3 text-sm text-[color:var(--color-text-warning)]">
              Все несохраненные данные будут потеряны
            </div>
          </div>
        }
        confirmText="Выйти"
        cancelText="Отмена"
        tone="warning"
      />

      {/* Модальное окно успеха */}
      <AlertDialog
        isOpen={successModal.isOpen}
        onClose={() => setSuccessModal({ isOpen: false, message: "" })}
        message={successModal.message}
        tone="success"
      />
    </div>
  );
};

export default ToolsContent;
