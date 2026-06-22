import React from "react";

const ResumeUploadSkeleton: React.FC = () => {
  return (
    <div className="bg-slate-800 rounded-lg p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-slate-700 rounded-lg animate-pulse"></div>
        <div>
          <div className="h-5 bg-slate-700 rounded animate-pulse w-32 mb-1"></div>
          <div className="h-4 bg-slate-700/50 rounded animate-pulse w-48"></div>
        </div>
      </div>

      {/* Блок загрузки файла */}
      <div className="border-2 border-dashed border-slate-600 rounded-lg p-8 text-center bg-slate-700/20">
        <div className="w-16 h-16 bg-slate-700 rounded-full animate-pulse mx-auto mb-4"></div>
        <div className="h-5 bg-slate-700 rounded animate-pulse w-48 mx-auto mb-2"></div>
        <div className="h-4 bg-slate-700/50 rounded animate-pulse w-64 mx-auto mb-4"></div>
        <div className="h-10 bg-slate-700 rounded animate-pulse w-32 mx-auto mb-2"></div>
        <div className="h-3 bg-slate-700/50 rounded animate-pulse w-72 mx-auto"></div>
      </div>
    </div>
  );
};

export default ResumeUploadSkeleton;
