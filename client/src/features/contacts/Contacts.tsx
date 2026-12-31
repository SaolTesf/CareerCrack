import { useState } from "react";
import { errorMessage } from "../../shared/errorText";
import { formatInstant } from "../../shared/formatters";
import { isWebLink } from "../../shared/links";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Pagination,
  Spinner,
} from "../../shared/ui/Shared";
import { useAlert } from "../../shared/useAlert";
import { useListParams } from "../../shared/useListParams";
import type { Contact } from "./api";
import { ContactForm } from "./ContactForm";
import { useContacts, useDeleteContact } from "./queries";
import "../../shared/ui/tracker.css";

export default function Contacts() {
  const { params, sort, goToPage, resize } = useListParams({
    page: 0,
    size: 20,
    sortBy: "name",
    ascending: true,
  });
  const { page, loading, failure } = useContacts(params);
  const [dialog, setDialog] = useState<{ contact?: Contact } | null>(null);
  const [error, setError] = useAlert(failure);
  const deleteContact = useDeleteContact();
  return (
    <main className="co-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Contacts</h1>
          <p>
            Stay connected with recruiters, hiring managers and interviewers.
          </p>
        </div>
        <button className="cc-button primary" onClick={() => setDialog({})}>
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
                    {isWebLink(contact.linkedinUrl) ? (
                      <a
                        href={contact.linkedinUrl ?? undefined}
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
                      onClick={() => setDialog({ contact })}
                    >
                      Edit
                    </button>
                    <ConfirmButton
                      onConfirm={async () => {
                        try {
                          await deleteContact.mutateAsync(contact.id);
                        } catch (e) {
                          setError(errorMessage(e));
                        }
                      }}
                      message="Delete this contact?"
                    />
                  </td>
                </tr>
              ))}
              {!page?.content?.length && (
                <tr>
                  <td colSpan={8}>
                    <EmptyState title="No contacts yet" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} onPageChange={goToPage} onSizeChange={resize} />
      {dialog && (
        <Modal
          title={dialog.contact ? "Edit contact" : "Add contact"}
          onClose={() => setDialog(null)}
        >
          <ContactForm
            contact={dialog.contact}
            onClose={() => setDialog(null)}
          />
        </Modal>
      )}
    </main>
  );
}
