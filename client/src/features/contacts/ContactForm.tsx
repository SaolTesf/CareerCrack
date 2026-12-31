import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { errorMessage } from "../../shared/errorText";
import { toApiBody } from "../../shared/formatters";
import { FieldError } from "../../shared/ui/Shared";
import { CompanyPicker } from "../companies/CompanyPicker";
import type { Contact } from "./api";
import { useSaveContact } from "./queries";

interface Fields {
  companyId: number | null;
  companyName: string | null;
  name: string;
  contactRole: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  notes: string | null;
}

const blank: Fields = {
  companyId: null,
  companyName: "",
  name: "",
  contactRole: "",
  email: "",
  phone: "",
  linkedinUrl: "",
  notes: "",
};

const inputs: [
  key: "name" | "contactRole" | "email" | "phone" | "linkedinUrl",
  label: string,
  required?: boolean,
][] = [
  ["name", "Name", true],
  ["contactRole", "Role"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["linkedinUrl", "LinkedIn URL"],
];

const contactBody = ({
  companyId,
  name,
  contactRole,
  email,
  phone,
  linkedinUrl,
  notes,
}: Fields) =>
  toApiBody({
    companyId: companyId ? Number(companyId) : null,
    name,
    contactRole,
    email,
    phone,
    linkedinUrl,
    notes,
  });

export function ContactForm({
  contact,
  companyId,
  onClose,
}: {
  // the contact being edited, if it is not a new one
  contact?: Contact;
  // the company the contact belongs to; the form asks for one only without it
  companyId?: number;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Fields>({
    ...blank,
    ...contact,
    companyId: companyId ?? contact?.companyId ?? null,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const saveContact = useSaveContact();
  const set =
    (key: keyof Fields) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: event.target.value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveContact.mutateAsync({
        id: contact?.id,
        body: contactBody(form),
      });
      onClose();
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : null;
      setErrors(fieldErrors || {});
      if (!fieldErrors) window.alert(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      {!companyId && (
        <label className="tr-span">
          Company
          <CompanyPicker
            value={{
              companyId: form.companyId,
              companyName: form.companyName,
            }}
            onChange={(v) =>
              setForm((f) => ({
                ...f,
                companyId: v.companyId || null,
                companyName: v.companyName || "",
              }))
            }
            error={errors.companyId || errors.companyName}
          />
          <FieldError errors={errors} name="companyId" />
        </label>
      )}
      {inputs.map(([key, label, required]) => (
        <label key={key}>
          {label}
          <input
            className="cc-input"
            required={required}
            type={key === "email" ? "email" : "text"}
            value={form[key] || ""}
            onChange={set(key)}
          />
          <FieldError errors={errors} name={key} />
        </label>
      ))}
      <label className="tr-span">
        Notes
        <textarea
          className="cc-textarea"
          value={form.notes || ""}
          onChange={set("notes")}
        />
        <FieldError errors={errors} name="notes" />
      </label>
      <div className="tr-actions tr-span">
        <button type="button" className="cc-button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary" disabled={saving}>
          {saving ? "Saving…" : "Save contact"}
        </button>
      </div>
    </form>
  );
}
