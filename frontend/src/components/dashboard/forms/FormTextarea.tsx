import React, { forwardRef } from "react";

interface FormTextareaProps {
  label: string;
  value?: string;
  placeholder?: string;
  rows?: number;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  className?: string;
  error?: string;
  name?: string;
  disabled?: boolean;
}

const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  (
    {
      label,
      value,
      placeholder,
      rows = 3,
      onChange,
      onFocus,
      className = "",
      error,
      name,
      disabled = false,
      ...rest
    },
    ref,
  ) => {
    return (
      <div className={className}>
        <label className="block text-gray-300 text-sm mb-2">{label}</label>
        <textarea
          ref={ref}
          value={value}
          placeholder={placeholder}
          rows={rows}
          onChange={onChange}
          onFocus={onFocus}
          name={name}
          disabled={disabled}
          className={`w-full bg-slate-700 border rounded-lg px-3 py-2 text-white placeholder-gray-500 resize-y min-h-[80px] disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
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

FormTextarea.displayName = "FormTextarea";

export default FormTextarea;
