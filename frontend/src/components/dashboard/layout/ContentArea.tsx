import React from "react";

interface ContentAreaProps {
  children: React.ReactNode;
  isExpanded?: boolean;
}

const ContentArea: React.FC<ContentAreaProps> = ({
  children,
  isExpanded = false,
}) => {
  return (
    <div
      className={`flex-1 min-h-screen transition-all duration-300 ${
        isExpanded ? "ml-0" : ""
      }`}
    >
      <div className="pt-6 px-6">
        {/* Описание убрано по запросу пользователя */}
        {/* {!hideDescription && (
          <div className="mb-6">
            <p className="text-gray-400 text-sm">
              Помощник для онлайн интервью. Не знаете как это работает? Посмотрите интерактивное руководство{' '}
              <Link 
                href="/mock-interview" 
                target="_blank"
                className="text-cyan-400 cursor-pointer hover:underline"
              >
                здесь
              </Link>
            </p>
          </div>
        )} */}

        {/* Основной контент */}
        {children}
      </div>
    </div>
  );
};

export default ContentArea;
