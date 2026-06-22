import React from "react";
import { FieldError } from "react-hook-form";

interface FormFieldErrorProps {
  error?: FieldError;
  className?: string;
}

/**
 * Компонент для безопасного отображения ошибок валидации формы
 * Предотвращает XSS атаки через сообщения ошибок
 */
export const FormFieldError: React.FC<FormFieldErrorProps> = ({
  error,
  className = "mt-1 text-sm text-red-400",
}) => {
  if (!error?.message) return null;

  // Дополнительная санитизация сообщения об ошибке для предотвращения XSS
  const sanitizedMessage = error.message
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/&/g, "&amp;");

  return (
    <p className={className} role="alert" aria-live="polite">
      {sanitizedMessage}
    </p>
  );
};

export default FormFieldError;
