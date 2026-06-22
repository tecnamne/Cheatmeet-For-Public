import React, { useState } from "react";
import { useRouter } from "next/navigation";
import ChangePasswordForm from "../tools/ChangePasswordForm";
import { changeUserPassword } from "@/services/profileApi";

const ChangePasswordContent: React.FC = () => {
  const router = useRouter();
  const [isSuccess, setIsSuccess] = useState(false);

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

      // Show success state
      setIsSuccess(true);

      // Auto redirect after 3 seconds
      setTimeout(() => {
        router.push("/dashboard");
      }, 3000);
    } catch (error) {
      // Пробрасываем ошибку в форму для отображения
      throw error;
    }
  };

  const handleCancel = () => {
    router.push("/dashboard");
  };

  if (isSuccess) {
    return (
      <div className="space-y-6">
        <div className="bg-slate-800 rounded-lg p-6">
          {" "}
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center text-white">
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
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-green-400 text-lg font-semibold">
                Пароль изменен
              </h3>
              <p className="text-gray-400 text-sm">
                Ваш пароль успешно обновлен
              </p>
            </div>
          </div>
          <div className="bg-green-900/20 border border-green-500/20 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-green-400 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <p className="text-green-400 text-sm">
                Пароль успешно изменен! Вы будете перенаправлены на главную
                страницу через несколько секунд.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-slate-800 rounded-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center text-white">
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
                d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-blue-400 text-lg font-semibold">
              Смена пароля
            </h3>
            <p className="text-gray-400 text-sm">
              Измените пароль для входа в систему
            </p>
          </div>
        </div>

        <ChangePasswordForm
          onSubmit={handleChangePassword}
          onCancel={handleCancel}
        />
      </div>
    </div>
  );
};

export default ChangePasswordContent;
