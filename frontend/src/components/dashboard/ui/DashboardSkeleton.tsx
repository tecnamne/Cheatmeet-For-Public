import React from "react";

const DashboardSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-900 flex">
      {/* Скелет сайдбара */}
      <div className="w-80 bg-slate-800 flex flex-col">
        {/* Скелет заголовка */}
        <div className="p-6">
          <div className="h-8 bg-slate-700 rounded animate-pulse mb-2"></div>
          <div className="h-4 bg-slate-700/50 rounded animate-pulse w-3/4"></div>
        </div>

        {/* Скелет навигации */}
        <div className="flex-1 p-4 space-y-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center space-x-3 p-3 rounded-lg">
              <div className="w-6 h-6 bg-slate-700 rounded animate-pulse"></div>
              <div className="h-4 bg-slate-700 rounded animate-pulse flex-1"></div>
            </div>
          ))}
        </div>

        {/* Скелет профиля внизу */}
        <div className="p-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-slate-700 rounded-full animate-pulse"></div>
            <div className="flex-1">
              <div className="h-4 bg-slate-700 rounded animate-pulse mb-1"></div>
              <div className="h-3 bg-slate-700/50 rounded animate-pulse w-2/3"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Скелет основного контента */}
      <div className="flex-1 flex flex-col">
        {/* Скелет хедера */}
        <div className="bg-slate-800 p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="h-8 bg-slate-700 rounded animate-pulse w-48 mb-2"></div>
              <div className="h-4 bg-slate-700/50 rounded animate-pulse w-32"></div>
            </div>
            <div className="flex space-x-3">
              <div className="w-10 h-10 bg-slate-700 rounded-lg animate-pulse"></div>
              <div className="w-10 h-10 bg-slate-700 rounded-lg animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Скелет контента */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Скелет карточек */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6"
                >
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-12 h-12 bg-slate-700 rounded-lg animate-pulse"></div>
                    <div className="flex-1">
                      <div className="h-5 bg-slate-700 rounded animate-pulse mb-2"></div>
                      <div className="h-3 bg-slate-700/50 rounded animate-pulse w-2/3"></div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 bg-slate-700/50 rounded animate-pulse"></div>
                    <div className="h-3 bg-slate-700/50 rounded animate-pulse w-4/5"></div>
                    <div className="h-3 bg-slate-700/50 rounded animate-pulse w-3/4"></div>
                  </div>
                  <div className="mt-4">
                    <div className="h-10 bg-slate-700 rounded-lg animate-pulse"></div>
                  </div>
                </div>
              ))}
            </div>

            {/* Скелет таблицы */}
            <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
              <div className="h-6 bg-slate-700 rounded animate-pulse w-48 mb-4"></div>
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center space-x-4 p-3 bg-slate-700/30 rounded-lg"
                  >
                    <div className="w-8 h-8 bg-slate-700 rounded-full animate-pulse"></div>
                    <div className="flex-1">
                      <div className="h-4 bg-slate-700 rounded animate-pulse mb-1"></div>
                      <div className="h-3 bg-slate-700/50 rounded animate-pulse w-2/3"></div>
                    </div>
                    <div className="w-20 h-8 bg-slate-700 rounded animate-pulse"></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardSkeleton;
