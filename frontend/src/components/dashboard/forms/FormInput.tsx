import React, { forwardRef } from "react";

interface FormInputProps {
  label: string;
  type?: string;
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

const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  (
    {
      label,
      type = "text",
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
    return (
      <div className={className}>
        <label className="block text-gray-300 text-sm mb-2">{label}</label>
        <input
          ref={ref}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          disabled={disabled}
          name={name}
          className={`w-full bg-slate-700 border rounded-lg px-3 py-2 text-white placeholder-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
            error
              ? "border-red-500 focus:border-red-400"
              : "border-slate-600 focus:border-blue-400"
          }`}
          {...rest}
        />
        {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
      </div>
    );
  },
);

FormInput.displayName = "FormInput";

export default FormInput;
