import React from "react";

const DocumentUpload: React.FC = () => {
  return (
    <div className="bg-slate-800 rounded-lg p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-cyan-500 rounded-lg flex items-center justify-center text-white font-bold text-lg">
          S2
        </div>
        <div>
          <h3 className="text-cyan-400 text-lg font-semibold">
            Загрузка документов
          </h3>
          <p className="text-gray-400 text-sm">
            Загрузите документы для персонализированных ответов
          </p>
        </div>
      </div>
    </div>
  );
};

export default DocumentUpload;
