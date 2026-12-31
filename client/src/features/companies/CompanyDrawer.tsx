import { isWebLink } from "../../shared/links";
import { ConfirmButton, EmptyState } from "../../shared/ui/Shared";
import type { Contact } from "../contacts/api";
import type { Company } from "./api";

// the open company and the people there
export function CompanyDrawer({
  company,
  contacts,
  onClose,
  onAddContact,
  onEditContact,
  onDeleteContact,
}: {
  company: Company;
  contacts: Contact[];
  onClose: () => void;
  onAddContact: () => void;
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (contact: Contact) => void;
}) {
  return (
    <aside className="tr-drawer">
      <div className="tr-drawer-head">
        <div>
          <h2>{company.name}</h2>
          <p>{company.industry || "Company details"}</p>
        </div>
        <button
          className="cc-icon-button"
          onClick={onClose}
          aria-label="Close details"
        >
          ×
        </button>
      </div>
      <dl className="tr-details">
        <dt>Location</dt>
        <dd>{company.location || "—"}</dd>
        <dt>Website</dt>
        <dd>
          {isWebLink(company.website) ? (
            <a
              href={company.website ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              {company.website}
            </a>
          ) : (
            "—"
          )}
        </dd>
        <dt>Notes</dt>
        <dd className="tr-pre">{company.notes || "—"}</dd>
      </dl>
      <div className="tr-section-head">
        <h3>Contacts</h3>
        <button className="cc-button primary" onClick={onAddContact}>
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
          <button className="cc-button" onClick={() => onEditContact(contact)}>
            Edit
          </button>
          <ConfirmButton
            onConfirm={() => onDeleteContact(contact)}
            message="Delete this contact?"
          />
        </div>
      ))}
      {!contacts.length && <EmptyState title="No contacts at this company" />}
    </aside>
  );
}
