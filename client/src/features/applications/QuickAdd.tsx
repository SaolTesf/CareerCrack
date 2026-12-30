import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { errorMessage } from "../../shared/errorText";
import { toApiBody } from "../../shared/formatters";
import { FieldError } from "../../shared/ui/Shared";
import { CompanyPicker } from "../companies/CompanyPicker";
import type { ApplicationBody } from "./api";

export const QuickAdd = ({
  status,
  onSave,
  onClose,
}: {
  status: string;
  onSave: (body: ApplicationBody) => Promise<unknown>;
  onClose: () => void;
}) => {
  const [form, setForm] = useState<{
    companyId: number | null;
    companyName: string;
    roleTitle: string;
  }>({ companyId: null, companyName: "", roleTitle: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...toApiBody({
          ...form,
          companyId: form.companyId ? Number(form.companyId) : null,
        }),
        status,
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
    <form className="tr-form tr-quick-form" onSubmit={submit}>
      <label className="tr-span">
        Company
        <CompanyPicker
          value={form}
          onChange={(v) => setForm((f) => ({ ...f, ...v }))}
          error={errors.companyName}
        />
        <FieldError errors={errors} name="companyName" />
      </label>
      <label className="tr-span">
        Role title
        <input
          autoFocus
          className="cc-input"
          required
          value={form.roleTitle}
          onChange={(e) =>
            setForm((f) => ({ ...f, roleTitle: e.target.value }))
          }
        />
        <FieldError errors={errors} name="roleTitle" />
      </label>
      <div className="tr-actions tr-span">
        <button className="cc-button" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary" disabled={saving}>
          {saving ? "Creating…" : "Create"}
        </button>
      </div>
    </form>
  );
};
