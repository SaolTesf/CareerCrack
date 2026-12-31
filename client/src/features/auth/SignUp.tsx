import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { FaUser, FaIdCard, FaAt, FaLock } from "react-icons/fa";
import { MdEmail } from "react-icons/md";
import type { FieldErrors } from "../../api/client";
import type { Registration } from "./api";
import { TextField } from "./TextField";

export const SignUp = ({
  onSubmit,
  loading,
  fieldErrors = {},
}: {
  onSubmit: (userData: Registration) => Promise<void>;
  loading: boolean;
  fieldErrors?: FieldErrors | null;
}) => {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    plainPassword: "",
    username: "",
  });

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
        id="first-name"
        name="firstName"
        type="text"
        placeholder="first name"
        value={formData.firstName}
        onChange={handleChange}
        error={fieldErrors?.firstName}
      />
      <TextField
        icon={<FaIdCard />}
        id="last-name"
        name="lastName"
        type="text"
        placeholder="last name"
        value={formData.lastName}
        onChange={handleChange}
        error={fieldErrors?.lastName}
      />
      <TextField
        icon={<MdEmail />}
        id="email"
        name="email"
        type="email"
        placeholder="email"
        value={formData.email}
        onChange={handleChange}
        error={fieldErrors?.email}
      />
      <TextField
        icon={<FaLock />}
        id="plain-password"
        name="plainPassword"
        type="password"
        placeholder="password"
        value={formData.plainPassword}
        onChange={handleChange}
        error={fieldErrors?.plainPassword}
      />
      <TextField
        icon={<FaAt />}
        id="username"
        name="username"
        type="text"
        placeholder="username"
        value={formData.username}
        onChange={handleChange}
        error={fieldErrors?.username}
      />

      <div className="submit-container">
        <button type="submit" className="submit" disabled={loading}>
          Sign Up
        </button>
      </div>
    </form>
  );
};
