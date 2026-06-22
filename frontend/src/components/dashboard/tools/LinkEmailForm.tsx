import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import FormInput from "../forms/FormInput";
import {
  linkEmailSchema,
  type LinkEmailFormData,
} from "@/lib/validations/auth";

interface LinkEmailFormProps {
  currentEmail?: string;
  onSubmit: (email: string, password: string) => Promise<void>;
  onCancel: () => void;
}

const LinkEmailForm: React.FC<LinkEmailFormProps> = ({
  currentEmail,
  onSubmit,
  onCancel,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError: setFieldError,
  } = useForm<LinkEmailFormData>({
    resolver: zodResolver(linkEmailSchema),
    mode: "onBlur",
  });

  const onFormSubmit = async (data: LinkEmailFormData) => {
    setError("");

    // Дополнительная проверка на совпадение с текущим email
    if (currentEmail && data.email === currentEmail) {
      setFieldError("email", {
        type: "manual",
        message: "Новый email должен отличаться от текущего",
      });
      return;
    }

    setIsLoading(true);
    try {
      await onSubmit(data.email, data.password);
      // Успешная смена - родительский компонент закроет модал
    } catch (err) {
      console.error("Email change error:", err);

      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Произошла неизвестная ошибка при смене email");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {currentEmail && (
        <div className="bg-slate-700 rounded-lg p-3">
          <p className="text-sm text-gray-300">
            <strong>Текущий email:</strong> {currentEmail}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
        {/* Общая ошибка формы */}
        {error && (
          <div className="bg-red-900/20 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        <FormInput
          label="Новый email адрес"
          type="email"
          placeholder="example@mail.com"
          disabled={isLoading}
          {...register("email")}
          error={errors.email?.message}
        />

        <div>
          <label className="block text-gray-300 text-sm mb-2">
            Подтвердите паролем
          </label>
          <input
            type="password"
            placeholder="Введите ваш пароль для подтверждения"
            disabled={isLoading}
            {...register("password")}
            className={`w-full bg-slate-700 border rounded-lg px-3 py-2 text-white placeholder-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
              errors.password
                ? "border-red-500 focus:border-red-400"
                : "border-slate-600 focus:border-blue-400"
            }`}
          />
          {errors.password?.message && (
            <p className="mt-1 text-sm text-red-400">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:opacity-50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
          >
            {isLoading ? "Изменение..." : "Изменить email"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 bg-slate-600 hover:bg-slate-700 disabled:opacity-50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
          >
            Отмена
          </button>
        </div>
      </form>
    </div>
  );
};

export default LinkEmailForm;
