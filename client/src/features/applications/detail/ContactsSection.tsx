import { useState } from "react";
import { Link } from "react-router-dom";
import { errorMessage } from "../../../shared/errorText";
import { EmptyState } from "../../../shared/ui/Shared";
import { useCompanyContacts } from "../../companies/queries";
import type { Contact } from "../../contacts/api";
import { useAllContacts } from "../../contacts/queries";
import type { Application } from "../api";
import { useLinkContacts } from "../queries";
import { useReported } from "./useReported";

export const ContactsSection = ({
  application,
  onError,
}: {
  application: Application;
  onError: (message: string) => void;
}) => {
  const [showAll, setShowAll] = useState(false);
  // the company's contacts are offered first; if they cannot be had, none are
  const companyContacts = useCompanyContacts(
    application.companyId || undefined,
  );
  const allContacts = useAllContacts(showAll);
  useReported(allContacts.failure, onError);
  const link = useLinkContacts(application.id);
  const saving = link.isPending;
  const linked = application.contacts || [];
  const available =
    (showAll ? allContacts.contacts : companyContacts.data) ?? [];
  const toggle = (contact: Contact, checked: boolean) => {
    const ids = new Set(linked.map((item) => item.id));
    if (checked) ids.add(contact.id);
    else ids.delete(contact.id);
    link
      .mutateAsync(Array.from(ids))
      .catch((error) => onError(errorMessage(error)));
  };
  return (
    <section className="ap-subsection">
      <div className="tr-section-head">
        <h2>Contacts</h2>
        <label className="ap-toggle">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
          />
          Show all contacts
        </label>
      </div>
      {linked.length > 0 && (
        <div className="ap-linked-list">
          {linked.map((contact) => (
            <div key={contact.id}>
              <strong>{contact.name}</strong>
              <span>
                {contact.contactRole || ""}{" "}
                {contact.email ? `· ${contact.email}` : ""}
              </span>
              <button
                className="cc-button"
                disabled={saving}
                onClick={() => toggle(contact, false)}
              >
                Unlink
              </button>
            </div>
          ))}
        </div>
      )}
      <h3>Link a contact</h3>
      {available.map((contact) => (
        <label className="ap-contact-option" key={contact.id}>
          <input
            type="checkbox"
            disabled={saving || linked.some((item) => item.id === contact.id)}
            checked={linked.some((item) => item.id === contact.id)}
            onChange={(e) => toggle(contact, e.target.checked)}
          />
          <span>
            <strong>{contact.name}</strong>
            <small>
              {contact.companyName || ""}
              {contact.contactRole ? ` · ${contact.contactRole}` : ""}
            </small>
          </span>
        </label>
      ))}
      {!available.length && (
        <EmptyState
          title={showAll ? "No contacts found" : "No contacts for this company"}
        >
          <button className="cc-button" onClick={() => setShowAll(true)}>
            Browse all contacts
          </button>
        </EmptyState>
      )}
      {!showAll && <Link to="/contacts">Add a contact</Link>}
    </section>
  );
};
