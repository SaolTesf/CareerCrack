import type { InputHTMLAttributes, ReactNode } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  icon: ReactNode;
  error?: string;
};

// one field of the sign-in and sign-up forms, with its icon and what the server said about it
export const TextField = ({ icon, error, ...inputProps }: Props) => (
  <div className={`input ${error ? "has-error" : ""}`}>
    {icon}
    <input aria-invalid={!!error} {...inputProps} />
    {error && (
      <span className="field-error" role="alert">
        {error}
      </span>
    )}
  </div>
);
