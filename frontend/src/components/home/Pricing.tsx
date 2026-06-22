"use client";

export default function Pricing() {
  return (
    <section
      id="pricing"
      className="relative py-16 md:py-24 px-6 lg:px-8 bg-[#0E0E11]"
    >
      <div className="max-w-7xl mx-auto">
        {/* Заголовок секции */}
        <div className="text-center mb-16">
          <div className="inline-block px-4 py-1.5 rounded-full bg-[#FA3600]/10 border border-[#FA3600]/20 text-[#FA3600] text-sm font-semibold mb-4">
            Pricing
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight-2">
            Выберите тариф с 7-дневным пробным
          </h2>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            Безопасные платежи, отмена в любой момент
          </p>
        </div>

        {/* 3 тарифные карточки */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Базовый план */}
          <div className="bg-[#18181B] border border-white/[0.08] rounded-2xl p-8">
            <h3 className="text-2xl font-bold text-white mb-2">Базовый</h3>
            <div className="mb-6">
              <span className="text-4xl font-bold text-white">0₽</span>
              <p className="text-sm text-slate-400 mt-2">Бесплатно навсегда</p>
            </div>

            <ul className="space-y-3 mb-8">
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">3 вопроса в день</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Базовые ответы</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Без резюме</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Email-поддержка</span>
              </li>
            </ul>

            <a
              href="/register"
              className="block w-full text-center border-2 border-white/[0.15] hover:border-[#FA3600] text-white font-semibold py-3 rounded-xl transition-all"
            >
              Начать бесплатно
            </a>
          </div>

          {/* Про план (популярный) */}
          <div className="bg-[#18181B] border-2 border-[#FA3600] rounded-2xl p-8 relative shadow-[0_0_40px_rgba(250,54,0,0.15)]">
            {/* Метка "Популярный" */}
            <div className="absolute -top-3 right-6">
              <span className="inline-block px-4 py-1.5 rounded-full bg-[#FA3600] text-white text-xs font-bold">
                Популярный
              </span>
            </div>

            <h3 className="text-2xl font-bold text-white mb-2">Про</h3>
            <div className="mb-6">
              <span className="text-4xl font-bold text-white">990₽</span>
              <span className="text-slate-400">/мес</span>
            </div>

            <ul className="space-y-3 mb-8">
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Безлимитные вопросы</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Live-помощник</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Умная подготовка</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">
                  Анализ всех собеседований
                </span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Поддержка резюме</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Приоритетная поддержка</span>
              </li>
            </ul>

            <a
              href="/register"
              className="block w-full text-center bg-[#FA3600] hover:bg-[#FA3600]/90 text-white font-semibold py-3 rounded-xl transition-all duration-160 hover:-translate-y-0.5"
            >
              Начать пробный период
            </a>
          </div>

          {/* Премиум план */}
          <div className="bg-[#18181B] border border-white/[0.08] rounded-2xl p-8">
            <h3 className="text-2xl font-bold text-white mb-2">Премиум</h3>
            <div className="mb-6">
              <span className="text-4xl font-bold text-white">1990₽</span>
              <span className="text-slate-400">/мес</span>
              <p className="text-sm text-slate-400 mt-2">
                Максимальная поддержка
              </p>
            </div>

            <ul className="space-y-3 mb-8">
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Все из Про</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Персональный AI-тренер</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">
                  Разбор с консультантом (1 час)
                </span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Подготовка к переговорам</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">Мок-интервью с записью</span>
              </li>
              <li className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0"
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
                <span className="text-slate-400">VIP 24/7</span>
              </li>
            </ul>

            <a
              href="/register"
              className="block w-full text-center border-2 border-white/[0.15] hover:border-[#FA3600] text-white font-semibold py-3 rounded-xl transition-all"
            >
              Связаться с нами
            </a>
          </div>
        </div>

        {/* Примечание */}
        <p className="text-center text-sm text-slate-400">
          Безопасные платежи, отмена в любой момент
        </p>
      </div>
    </section>
  );
}
