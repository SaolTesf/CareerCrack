import { useCallback, useEffect, useState } from "react";
import { contactService } from "./contactService";
import { companyService } from "../companies/companyService";
import { toApiBody, formatInstant } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  FieldError,
  Modal,
  Pagination,
  Spinner,
} from "../../shared/ui/Shared";
import { CompanyPicker } from "../companies/CompanyPicker";
import "../../shared/ui/tracker.css";

const blank = {
  companyId: null,
  name: "",
  contactRole: "",
  email: "",
  phone: "",
  linkedinUrl: "",
  notes: "",
};
const errText = (error) =>
  error?.message || "Something went wrong. Please try again.";
const validUrl = (value) => /^https?:\/\//i.test(value || "");
const contactBody = ({
  companyId,
  name,
  contactRole,
  email,
  phone,
  linkedinUrl,
  notes,
}) =>
  toApiBody({
    companyId: companyId ? Number(companyId) : null,
    name,
    contactRole,
    email,
    phone,
    linkedinUrl,
    notes,
  });

function ContactEditor({ initial, onSave, onClose }) {
  const [form, setForm] = useState({ ...blank, ...initial });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) =>
    setForm((f) => ({ ...f, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(contactBody(form));
      onClose();
    } catch (error) {
      setErrors(error.fieldErrors || {});
      if (!error.fieldErrors) window.alert(errText(error));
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
          error={errors.companyId || errors.companyName}
        />
        <FieldError errors={errors} name="companyId" />
      </label>
      {[
        ["name", "Name", true],
        ["contactRole", "Role"],
        ["email", "Email"],
        ["phone", "Phone"],
        ["linkedinUrl", "LinkedIn URL"],
      ].map(([key, label, required]) => (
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

export default function Contacts() {
  const [params, setParams] = useState({
    page: 0,
    size: 20,
    sortBy: "name",
    ascending: true,
  });
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    contactService
      .list(params)
      .then(async (data) => {
        const companies = await Promise.all(
          (data.content || []).map((row) =>
            row.companyName
              ? Promise.resolve(row.companyName)
              : companyService
                  .getById(row.companyId)
                  .then((c) => c.name)
                  .catch(() => ""),
          ),
        );
        setPage({
          ...data,
          content: (data.content || []).map((row, i) => ({
            ...row,
            companyName: row.companyName || companies[i],
          })),
        });
      })
      .catch((e) => setError(errText(e)))
      .finally(() => setLoading(false));
  }, [params]);
  useEffect(() => {
    load();
  }, [load]);
  const sort = (key) =>
    setParams((p) => ({
      ...p,
      page: 0,
      sortBy: key,
      ascending: p.sortBy === key ? !p.ascending : true,
    }));
  const save = async (body, id) => {
    await (id ? contactService.update(id, body) : contactService.create(body));
    load();
  };
  return (
    <main className="co-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Contacts</h1>
          <p>
            Stay connected with recruiters, hiring managers and interviewers.
          </p>
        </div>
        <button className="cc-button primary" onClick={() => setModal({})}>
          Add contact
        </button>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      {loading ? (
        <Spinner label="Loading contacts…" />
      ) : (
        <div className="tr-table-wrap">
          <table className="tr-table">
            <thead>
              <tr>
                {[
                  ["name", "Name"],
                  ["contactRole", "Role"],
                  ["company.name", "Company"],
                  ["email", "Email"],
                  ["phone", "Phone"],
                  ["updatedAt", "Updated"],
                ].map(([key, label]) => (
                  <th key={key} onClick={() => sort(key)}>
                    {label}
                    {params.sortBy === key
                      ? params.ascending
                        ? " ▲"
                        : " ▼"
                      : ""}
                  </th>
                ))}
                <th>LinkedIn</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(page?.content || []).map((contact) => (
                <tr key={contact.id}>
                  <td>
                    <strong>{contact.name}</strong>
                  </td>
                  <td>{contact.contactRole || "—"}</td>
                  <td>{contact.companyName || "—"}</td>
                  <td>{contact.email || "—"}</td>
                  <td>{contact.phone || "—"}</td>
                  <td>{formatInstant(contact.updatedAt)}</td>
                  <td>
                    {validUrl(contact.linkedinUrl) ? (
                      <a
                        href={contact.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Profile
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="tr-row-actions">
                    <button
                      className="cc-button"
                      onClick={() => setModal({ contact })}
                    >
                      Edit
                    </button>
                    <ConfirmButton
                      onConfirm={async () => {
                        try {
                          await contactService.remove(contact.id);
                          load();
                        } catch (e) {
                          setError(errText(e));
                        }
                      }}
                      message="Delete this contact?"
                    />
                  </td>
                </tr>
              ))}
              {!page?.content?.length && (
                <tr>
                  <td colSpan="8">
                    <EmptyState title="No contacts yet" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={page}
        onPageChange={(p) => setParams((v) => ({ ...v, page: p }))}
        onSizeChange={(size) => setParams((v) => ({ ...v, page: 0, size }))}
      />
      {modal && (
        <Modal
          title={modal.contact ? "Edit contact" : "Add contact"}
          onClose={() => setModal(null)}
        >
          <ContactEditor
            initial={modal.contact || blank}
            onSave={(body) => save(body, modal.contact?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </main>
  );
}
