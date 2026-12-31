import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { errorMessage } from "../../shared/errorText";
import { toApiBody } from "../../shared/formatters";
import { FieldError } from "../../shared/ui/Shared";
import type { Company } from "./api";
import { useSaveCompany } from "./queries";

interface Fields {
  name: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  notes: string | null;
}

const blank: Fields = {
  name: "",
  website: "",
  industry: "",
  location: "",
  notes: "",
};

const inputs: [
  key: "name" | "website" | "industry" | "location",
  label: string,
  required?: boolean,
][] = [
  ["name", "Company name", true],
  ["website", "Website"],
  ["industry", "Industry"],
  ["location", "Location"],
];

const companyBody = ({ name, website, industry, location, notes }: Fields) =>
  toApiBody({ name, website, industry, location, notes });

export function CompanyForm({
  company,
  onClose,
}: {
  // the company being edited, if it is not a new one
  company?: Company;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Fields>({ ...blank, ...company });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const saveCompany = useSaveCompany();
  const set =
    (key: keyof Fields) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveCompany.mutateAsync({
        id: company?.id,
        body: companyBody(form),
      });
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409)
        setErrors({ name: error.message });
      else if (error instanceof ApiError && error.fieldErrors)
        setErrors(error.fieldErrors);
      else window.alert(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      {inputs.map(([key, label, required]) => (
        <label key={key}>
          {label}
          <input
            className="cc-input"
            required={required}
            value={form[key] || ""}
            onChange={set(key)}
          />
          <FieldError errors={errors} name={key} />
        </label>
      ))}
      <label>
        Notes
        <textarea
          className="cc-textarea"
          value={form.notes || ""}
          onChange={set("notes")}
        />
        <FieldError errors={errors} name="notes" />
      </label>
      <div className="tr-actions">
        <button className="cc-button" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary" disabled={saving}>
          {saving ? "Saving…" : "Save company"}
        </button>
      </div>
    </form>
  );
}
