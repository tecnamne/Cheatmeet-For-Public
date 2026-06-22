import React, { forwardRef, useState } from "react";

interface PasswordFormInputProps {
  label: string;
  value?: string;
  placeholder?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  className?: string;
  disabled?: boolean;
  error?: string;
  name?: string;
}

const PasswordFormInput = forwardRef<HTMLInputElement, PasswordFormInputProps>(
  (
    {
      label,
      value,
      placeholder,
      onChange,
      onFocus,
      onKeyDown,
      className = "",
      disabled = false,
      error,
      name,
      ...rest
    },
    ref,
  ) => {
    const [showPassword, setShowPassword] = useState(false);

    return (
      <div className={className}>
        <label className="block text-gray-300 text-sm mb-2">{label}</label>
        <div className="relative">
          <input
            ref={ref}
            type={showPassword ? "text" : "password"}
            value={value}
            placeholder={placeholder}
            onChange={onChange}
            onFocus={onFocus}
            onKeyDown={onKeyDown}
            disabled={disabled}
            name={name}
            className={`w-full bg-slate-700 border rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
              error
                ? "border-red-500 focus:border-red-400"
                : "border-slate-600 focus:border-blue-400"
            }`}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300 transition-colors"
            tabIndex={-1}
            disabled={disabled}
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
        {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
      </div>
    );
  },
);

PasswordFormInput.displayName = "PasswordFormInput";

export default PasswordFormInput;
