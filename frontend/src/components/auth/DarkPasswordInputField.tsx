"use client";

import { forwardRef, useState } from "react";
import { UseFormRegisterReturn } from "react-hook-form";

interface DarkPasswordInputFieldProps {
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  autoFocus?: boolean;
  hasError?: boolean;
  onKeyPress?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  name?: string;
  registerProps?: UseFormRegisterReturn;
}

const DarkPasswordInputField = forwardRef<
  HTMLInputElement,
  DarkPasswordInputFieldProps
>(
  (
    {
      placeholder = "Пароль",
      disabled = false,
      className = "",
      autoFocus = false,
      hasError = false,
      onKeyPress,
      onFocus,
      onChange,
      onBlur,
      name,
      registerProps,
    },
    ref,
  ) => {
    const [showPassword, setShowPassword] = useState(false);

    const baseInputClassName = `w-full px-4 py-3 pr-16 bg-slate-700/50 border rounded-lg text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
      hasError
        ? "border-red-500 focus:ring-red-400 focus:border-red-400"
        : "border-slate-600 focus:ring-cyan-400 focus:border-cyan-400"
    }`;

    return (
      <div className="relative">
        <input
          {...(registerProps || {})}
          ref={ref}
          type={showPassword ? "text" : "password"}
          placeholder={placeholder}
          className={`${baseInputClassName} ${className}`}
          disabled={disabled}
          autoFocus={autoFocus}
          name={name || registerProps?.name}
          onChange={onChange || registerProps?.onChange}
          onBlur={onBlur || registerProps?.onBlur}
          onKeyPress={onKeyPress}
          onFocus={onFocus}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-4 top-1/2 transform -translate-y-1/2 text-slate-300 hover:text-cyan-400 transition-colors focus:outline-none focus:text-cyan-400"
          tabIndex={-1}
          disabled={disabled}
          aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
        >
          {showPassword ? (
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21M12 9a3 3 0 013 3m-3-3a3 3 0 00-3 3m3-3v.01M9 12a3 3 0 003 3m3-3a3 3 0 003 3m-3-3v.01"
              />
            </svg>
          ) : (
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          )}
        </button>
      </div>
    );
  },
);

DarkPasswordInputField.displayName = "DarkPasswordInputField";

export default DarkPasswordInputField;
