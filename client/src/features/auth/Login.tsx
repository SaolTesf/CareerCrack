import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { FaUser, FaLock } from "react-icons/fa";
import type { FieldErrors } from "../../api/client";
import type { Credentials } from "./api";
import { TextField } from "./TextField";

export const Login = ({
  onSubmit,
  loading,
  fieldErrors = {},
}: {
  onSubmit: (credentials: Credentials) => Promise<void>;
  loading: boolean;
  fieldErrors?: FieldErrors | null;
}) => {
  const [formData, setFormData] = useState({ identifier: "", password: "" });

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit(formData);
  };

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <TextField
        icon={<FaUser />}
        id="username-email"
        name="identifier"
        type="text"
        placeholder="username/email"
        value={formData.identifier}
        onChange={handleChange}
        error={fieldErrors?.identifier}
      />
      <TextField
        icon={<FaLock />}
        id="password"
        name="password"
        type="password"
        placeholder="password"
        value={formData.password}
        onChange={handleChange}
        error={fieldErrors?.password}
      />

      <div className="submit-container">
        <button type="submit" className="submit" disabled={loading}>
          Log In
        </button>
      </div>
    </form>
  );
};
