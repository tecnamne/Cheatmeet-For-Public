"use client";

import Link from "next/link";

interface AuthLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackClick?: () => void;
}

export default function AuthLayout({
  children,
  title,
  subtitle,
  showBackButton = true,
  onBackClick,
}: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
      {/* Декоративные элементы фона */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-32 w-96 h-96 bg-gradient-to-br from-cyan-400/10 to-blue-400/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-32 w-96 h-96 bg-gradient-to-tr from-slate-700/20 to-slate-600/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-slate-800/80 backdrop-blur-sm border border-slate-700/40 rounded-2xl p-8 shadow-2xl">
          {/* Кнопка возврата на главную */}
          {showBackButton && (
            <div className="mb-6">
              <Link
                href="/"
                onClick={onBackClick}
                className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300 transition-colors text-sm font-medium"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                На главную
              </Link>
            </div>
          )}

          {/* Заголовок */}
          {title && (
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent mb-2">
                {title}
              </h1>
              {subtitle && <p className="text-slate-400">{subtitle}</p>}
            </div>
          )}

          {/* Контент страницы */}
          {children}
        </div>
      </div>
    </main>
  );
}
