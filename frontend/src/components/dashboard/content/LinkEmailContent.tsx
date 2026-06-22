import React, { useState } from "react";
import { useRouter } from "next/navigation";
import LinkEmailForm from "../tools/LinkEmailForm";

interface LinkEmailContentProps {
  userProfile?: {
    name: string;
    email: string;
  };
}

const LinkEmailContent: React.FC<LinkEmailContentProps> = ({ userProfile }) => {
  const router = useRouter();
  const [isSuccess, setIsSuccess] = useState(false);

  const handleLinkEmail = async (email: string, password: string) => {
    // TODO: Implement email change API call
    console.log("Changing email...", {
      email,
      password: password.length > 0 ? "***" : "",
    });

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Show success state
    setIsSuccess(true);

    // Auto redirect after 5 seconds
    setTimeout(() => {
      router.push("/dashboard");
    }, 5000);
  };

  const handleCancel = () => {
    router.push("/dashboard");
  };

  if (isSuccess) {
    return (
      <div className="space-y-6">
        <div className="bg-slate-800 rounded-lg p-6">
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
                  d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-green-400 text-lg font-semibold">
                Email изменен
              </h3>
              <p className="text-gray-400 text-sm">
                Проверьте почту для подтверждения
              </p>
            </div>
          </div>

          <div className="bg-green-900/20 border border-green-500/20 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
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
                Email успешно изменен в вашем аккаунте!
              </p>
            </div>
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-yellow-400 flex-shrink-0"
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
              <p className="text-yellow-400 text-sm">
                Мы отправили письмо с подтверждением на указанный адрес.
                Пожалуйста, перейдите по ссылке в письме для активации.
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
                d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-green-400 text-lg font-semibold">
              Смена email
            </h3>
            <p className="text-gray-400 text-sm">
              Измените текущий email адрес на новый
            </p>
          </div>
        </div>

        <LinkEmailForm
          currentEmail={userProfile?.email || undefined}
          onSubmit={handleLinkEmail}
          onCancel={handleCancel}
        />
      </div>
    </div>
  );
};

export default LinkEmailContent;
