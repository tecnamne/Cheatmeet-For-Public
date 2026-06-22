import React from "react";

const PersonalInfoSkeleton: React.FC = () => {
  return (
    <div className="space-y-4">
      {/* Имя */}
      <div>
        <div className="h-4 bg-slate-700/50 rounded animate-pulse w-16 mb-2"></div>
        <div className="h-12 bg-slate-700/30 rounded animate-pulse"></div>
      </div>

      {/* Email */}
      <div>
        <div className="h-4 bg-slate-700/50 rounded animate-pulse w-16 mb-2"></div>
        <div className="h-12 bg-slate-700/30 rounded animate-pulse"></div>
      </div>

      {/* Опыт работы */}
      <div>
        <div className="h-4 bg-slate-700/50 rounded animate-pulse w-24 mb-2"></div>
        <div className="h-32 bg-slate-700/30 rounded animate-pulse"></div>
      </div>

      {/* Кнопка сохранить */}
      <div className="flex justify-end">
        <div className="h-12 bg-slate-700 rounded animate-pulse w-32"></div>
      </div>
    </div>
  );
};

export default PersonalInfoSkeleton;
