import React, { forwardRef } from "react";

interface FormSelectProps {
  label: string;
  value?: string;
  options: { value: string; label: string }[];
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  className?: string;
  error?: string;
  name?: string;
  disabled?: boolean;
}

const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(
  (
    {
      label,
      value,
      options,
      onChange,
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
        <select
          ref={ref}
          value={value}
          onChange={onChange}
          name={name}
          disabled={disabled}
          className={`w-full bg-slate-700 border rounded-lg px-3 py-2 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
            error
              ? "border-red-500 focus:border-red-400"
              : "border-slate-600 focus:border-blue-400"
          }`}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
      </div>
    );
  },
);

FormSelect.displayName = "FormSelect";

export default FormSelect;
