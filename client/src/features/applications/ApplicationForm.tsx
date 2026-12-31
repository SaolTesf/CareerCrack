import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { APPLICATION_STATUSES, WORK_MODES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { toApiBody } from "../../shared/formatters";
import { FieldError } from "../../shared/ui/Shared";
import { CompanyPicker } from "../companies/CompanyPicker";
import type { ApplicationBody } from "./api";

interface Fields {
  companyId: number | null;
  companyName: string | null;
  roleTitle: string;
  status: string;
  salaryMin: number | string | null;
  salaryMax: number | string | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  location: string | null;
  workMode: string | null;
  jobUrl: string | null;
  jobDescription: string | null;
  postingDate: string | null;
  appliedDate: string | null;
  source: string | null;
  notes: string | null;
}

const blank: Fields = {
  companyId: null,
  companyName: "",
  roleTitle: "",
  status: "BOOKMARKED",
  salaryMin: "",
  salaryMax: "",
  salaryCurrency: "USD",
  salaryPeriod: "YEARLY",
  location: "",
  workMode: "",
  jobUrl: "",
  jobDescription: "",
  postingDate: "",
  appliedDate: "",
  source: "",
  notes: "",
};

const numberOrNull = (value: number | string | null) =>
  value == null || value === "" ? null : Number(value);

export const ApplicationForm = ({
  initial,
  status,
  onSave,
  onClose,
}: {
  // the application being edited, if it is not a new one
  initial?: Partial<Fields>;
  // the stage a new one starts in
  status?: string;
  onSave: (body: ApplicationBody) => Promise<unknown>;
  onClose: () => void;
}) => {
  const [form, setForm] = useState<Fields>({
    ...blank,
    ...initial,
    status: status || initial?.status || "BOOKMARKED",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const set =
    (key: keyof Fields) =>
    (
      event: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setForm((f) => ({ ...f, [key]: event.target.value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const body = toApiBody({
      companyId: form.companyId ? Number(form.companyId) : null,
      companyName: form.companyName,
      roleTitle: form.roleTitle,
      status: form.status,
      salaryMin: numberOrNull(form.salaryMin),
      salaryMax: numberOrNull(form.salaryMax),
      salaryCurrency: form.salaryCurrency,
      salaryPeriod: form.salaryPeriod,
      location: form.location,
      workMode: form.workMode,
      jobUrl: form.jobUrl,
      jobDescription: form.jobDescription,
      postingDate: form.postingDate,
      appliedDate: form.appliedDate,
      source: form.source,
      notes: form.notes,
    });
    try {
      await onSave(body);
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
      <label className="tr-span">
        Company
        <CompanyPicker
          value={{ companyId: form.companyId, companyName: form.companyName }}
          onChange={(v) =>
            setForm((f) => ({
              ...f,
              companyId: v.companyId || null,
              companyName: v.companyName || "",
            }))
          }
          error={errors.companyName}
        />
        <FieldError errors={errors} name="companyName" />
      </label>
      <label className="tr-span">
        Role title
        <input
          className="cc-input"
          required
          maxLength={255}
          value={form.roleTitle || ""}
          onChange={set("roleTitle")}
        />
        <FieldError errors={errors} name="roleTitle" />
      </label>
      <label>
        Stage
        <select
          className="cc-select"
          value={form.status || "BOOKMARKED"}
          onChange={set("status")}
        >
          {APPLICATION_STATUSES.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
        <FieldError errors={errors} name="status" />
      </label>
      <label>
        Work mode
        <select
          className="cc-select"
          value={form.workMode || ""}
          onChange={set("workMode")}
        >
          <option value="">Not specified</option>
          {WORK_MODES.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
        <FieldError errors={errors} name="workMode" />
      </label>
      <label>
        Minimum salary
        <input
          className="cc-input"
          type="number"
          min="0"
          step="0.01"
          value={form.salaryMin ?? ""}
          onChange={set("salaryMin")}
        />
        <FieldError errors={errors} name="salaryMin" />
      </label>
      <label>
        Maximum salary
        <input
          className="cc-input"
          type="number"
          min="0"
          step="0.01"
          value={form.salaryMax ?? ""}
          onChange={set("salaryMax")}
        />
        <FieldError errors={errors} name="salaryMax" />
      </label>
      <label>
        Currency
        <input
          className="cc-input"
          maxLength={3}
          value={form.salaryCurrency || ""}
          onChange={set("salaryCurrency")}
        />
        <FieldError errors={errors} name="salaryCurrency" />
      </label>
      <label>
        Pay period
        <select
          className="cc-select"
          value={form.salaryPeriod || "YEARLY"}
          onChange={set("salaryPeriod")}
        >
          <option value="YEARLY">Per year</option>
          <option value="HOURLY">Per hour</option>
        </select>
      </label>
      <label>
        Location
        <input
          className="cc-input"
          value={form.location || ""}
          onChange={set("location")}
        />
        <FieldError errors={errors} name="location" />
      </label>
      <label>
        Job URL
        <input
          className="cc-input"
          type="url"
          placeholder="https://"
          value={form.jobUrl || ""}
          onChange={set("jobUrl")}
        />
        <FieldError errors={errors} name="jobUrl" />
      </label>
      <label>
        Posting date
        <input
          className="cc-input"
          type="date"
          value={form.postingDate || ""}
          onChange={set("postingDate")}
        />
        <FieldError errors={errors} name="postingDate" />
      </label>
      <label>
        Applied date
        <input
          className="cc-input"
          type="date"
          value={form.appliedDate || ""}
          onChange={set("appliedDate")}
        />
        <FieldError errors={errors} name="appliedDate" />
      </label>
      <label>
        Source
        <input
          className="cc-input"
          value={form.source || ""}
          onChange={set("source")}
        />
        <FieldError errors={errors} name="source" />
      </label>
      <label className="tr-span">
        Job description
        <textarea
          className="cc-textarea"
          value={form.jobDescription || ""}
          onChange={set("jobDescription")}
        />
        <FieldError errors={errors} name="jobDescription" />
      </label>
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
          {saving ? "Saving…" : "Save application"}
        </button>
      </div>
    </form>
  );
};
