import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { errorMessage } from "../../shared/errorText";
import { toApiBody } from "../../shared/formatters";
import { FieldError } from "../../shared/ui/Shared";
import type { StoredDocument } from "./api";
import { useUpdateDocument } from "./queries";

// the name and notes of one version
export function EditDocument({
  item,
  onClose,
}: {
  item: StoredDocument;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    name: item.name,
    notes: item.notes || "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const updateDocument = useUpdateDocument();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await updateDocument.mutateAsync({ id: item.id, body: toApiBody(form) });
      onClose();
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : null;
      setErrors(fieldErrors || {});
      if (!fieldErrors) window.alert(errorMessage(error));
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      <label className="tr-span">
        Name
        <input
          className="cc-input"
          maxLength={255}
          required
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <FieldError errors={errors} name="name" />
      </label>
      <label className="tr-span">
        Notes
        <textarea
          className="cc-textarea"
          maxLength={5000}
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
        <FieldError errors={errors} name="notes" />
      </label>
      <div className="tr-actions tr-span">
        <button className="cc-button" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary">Save</button>
      </div>
    </form>
  );
}
