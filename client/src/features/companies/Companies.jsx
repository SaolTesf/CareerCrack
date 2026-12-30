import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { companyService } from "./companyService";
import { contactService } from "../contacts/contactService";
import { toApiBody, formatInstant } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  FieldError,
  Modal,
  Pagination,
  Spinner,
} from "../../shared/ui/Shared";
import { CompanyPicker } from "./CompanyPicker";
import "../../shared/ui/tracker.css";

const emptyCompany = {
  name: "",
  website: "",
  industry: "",
  location: "",
  notes: "",
};
const emptyContact = {
  companyId: null,
  name: "",
  contactRole: "",
  email: "",
  phone: "",
  linkedinUrl: "",
  notes: "",
};
const errorMessage = (error) =>
  error?.message || "Something went wrong. Please try again.";
const safeUrl = (value) => /^https?:\/\//i.test(value || "");
const companyBody = ({ name, website, industry, location, notes }) =>
  toApiBody({ name, website, industry, location, notes });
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

function CompanyForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState({ ...emptyCompany, ...initial });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(companyBody(form));
      onClose();
    } catch (error) {
      if (error.status === 409) setErrors({ name: error.message });
      else if (error.fieldErrors) setErrors(error.fieldErrors);
      else window.alert(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      {[
        ["name", "Company name", true],
        ["website", "Website"],
        ["industry", "Industry"],
        ["location", "Location"],
      ].map(([key, label, required]) => (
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

function ContactForm({ companyId, initial = emptyContact, onSave, onClose }) {
  const [form, setForm] = useState({
    ...emptyContact,
    ...initial,
    companyId: companyId ?? initial.companyId,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(contactBody(form));
      onClose();
    } catch (error) {
      setErrors(error.fieldErrors || {});
      if (!error.fieldErrors) window.alert(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      {!companyId && (
        <label>
          Company
          <CompanyPicker
            value={{
              companyId: form.companyId,
              companyName: initial.companyName,
            }}
            onChange={(v) =>
              setForm((f) => ({ ...f, companyId: v.companyId || null }))
            }
            error={errors.companyId}
          />
          <FieldError errors={errors} name="companyId" />
        </label>
      )}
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
            type={key === "email" ? "email" : "text"}
            required={required}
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
        <button className="cc-button" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary" disabled={saving}>
          {saving ? "Saving…" : "Save contact"}
        </button>
      </div>
    </form>
  );
}

export default function Companies() {
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(null);
  const [params, setParams] = useState({
    page: 0,
    size: 20,
    sortBy: "name",
    ascending: true,
  });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    companyService
      .list(params)
      .then(setPage)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [params]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const companyId = searchParams.get("companyId");
    if (companyId)
      companyService
        .getById(companyId)
        .then(setSelected)
        .catch((e) => setError(errorMessage(e)));
  }, [searchParams]);
  const loadContacts = useCallback(
    (id) =>
      companyService
        .getContacts(id)
        .then(setContacts)
        .catch((e) => setError(errorMessage(e))),
    [],
  );
  useEffect(() => {
    setContacts([]);
    if (selected?.id) loadContacts(selected.id);
  }, [selected?.id, loadContacts]);

  const sort = (key) =>
    setParams((p) => ({
      ...p,
      page: 0,
      sortBy: key,
      ascending: p.sortBy === key ? !p.ascending : true,
    }));
  const rows = (page?.content || []).filter(
    (company) =>
      !filter ||
      `${company.name} ${company.industry || ""} ${company.location || ""}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const saveCompany = async (body, id) => {
    const saved = await (id
      ? companyService.update(id, body)
      : companyService.create(body));
    if (id && selected?.id === id && saved) setSelected(saved);
    load();
  };
  const saveContact = async (body, id) => {
    await (id ? contactService.update(id, body) : contactService.create(body));
    if (selected?.id) loadContacts(selected.id);
  };

  return (
    <main className="co-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Companies</h1>
          <p>Keep a directory of organizations and their people.</p>
        </div>
        <button
          className="cc-button primary"
          onClick={() => setModal({ type: "company" })}
        >
          Add company
        </button>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      <div className="tr-toolbar">
        <input
          className="cc-input"
          placeholder="Search this page"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      {loading ? (
        <Spinner label="Loading companies…" />
      ) : (
        <div className="tr-table-wrap">
          <table className="tr-table">
            <thead>
              <tr>
                {[
                  ["name", "Name"],
                  ["industry", "Industry"],
                  ["location", "Location"],
                  ["website", "Website"],
                  ["updatedAt", "Updated"],
                ].map(([key, label]) => (
                  <th key={key} onClick={() => key !== "website" && sort(key)}>
                    {label}
                    {params.sortBy === key
                      ? params.ascending
                        ? " ▲"
                        : " ▼"
                      : ""}
                  </th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((company) => (
                <tr
                  key={company.id}
                  onClick={() => setSelected(company)}
                  className="tr-click-row"
                >
                  <td>
                    <strong>{company.name}</strong>
                  </td>
                  <td>{company.industry || "—"}</td>
                  <td>{company.location || "—"}</td>
                  <td>
                    {safeUrl(company.website) ? (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {company.website}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{formatInstant(company.updatedAt)}</td>
                  <td className="tr-row-actions">
                    <button
                      className="cc-button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setModal({ type: "company", company });
                      }}
                    >
                      Edit
                    </button>
                    <ConfirmButton
                      onConfirm={async () => {
                        try {
                          await companyService.remove(company.id);
                          load();
                          if (selected?.id === company.id) setSelected(null);
                        } catch (e) {
                          setError(errorMessage(e));
                        }
                      }}
                      message="Delete this company?"
                    />
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan="6">
                    <EmptyState
                      title={
                        filter ? "No matching companies" : "No companies yet"
                      }
                    />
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

      {selected && (
        <aside className="tr-drawer">
          <div className="tr-drawer-head">
            <div>
              <h2>{selected.name}</h2>
              <p>{selected.industry || "Company details"}</p>
            </div>
            <button
              className="cc-icon-button"
              onClick={() => setSelected(null)}
              aria-label="Close details"
            >
              ×
            </button>
          </div>
          <dl className="tr-details">
            <dt>Location</dt>
            <dd>{selected.location || "—"}</dd>
            <dt>Website</dt>
            <dd>
              {safeUrl(selected.website) ? (
                <a
                  href={selected.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {selected.website}
                </a>
              ) : (
                "—"
              )}
            </dd>
            <dt>Notes</dt>
            <dd className="tr-pre">{selected.notes || "—"}</dd>
          </dl>
          <div className="tr-section-head">
            <h3>Contacts</h3>
            <button
              className="cc-button primary"
              onClick={() =>
                setModal({ type: "contact", companyId: selected.id })
              }
            >
              Add contact
            </button>
          </div>
          {contacts.map((contact) => (
            <div className="tr-contact-row" key={contact.id}>
              <div>
                <strong>{contact.name}</strong>
                <small>
                  {contact.contactRole || "Contact"}
                  {contact.email ? ` · ${contact.email}` : ""}
                </small>
              </div>
              <button
                className="cc-button"
                onClick={() =>
                  setModal({ type: "contact", companyId: selected.id, contact })
                }
              >
                Edit
              </button>
              <ConfirmButton
                onConfirm={async () => {
                  try {
                    await contactService.remove(contact.id);
                    loadContacts(selected.id);
                  } catch (e) {
                    setError(errorMessage(e));
                  }
                }}
                message="Delete this contact?"
              />
            </div>
          ))}
          {!contacts.length && (
            <EmptyState title="No contacts at this company" />
          )}
        </aside>
      )}
      {modal?.type === "company" && (
        <Modal
          title={modal.company ? "Edit company" : "Add company"}
          onClose={() => setModal(null)}
        >
          <CompanyForm
            initial={modal.company || emptyCompany}
            onSave={(body) => saveCompany(body, modal.company?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.type === "contact" && (
        <Modal
          title={modal.contact ? "Edit contact" : "Add contact"}
          onClose={() => setModal(null)}
        >
          <ContactForm
            companyId={modal.companyId}
            initial={
              modal.contact || { ...emptyContact, companyId: modal.companyId }
            }
            onSave={(body) => saveContact(body, modal.contact?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </main>
  );
}
