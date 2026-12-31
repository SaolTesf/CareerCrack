import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isRecordId } from "../../shared/ids";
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
import type { Contact } from "../contacts/api";
import { ContactForm } from "../contacts/ContactForm";
import { useDeleteContact } from "../contacts/queries";
import type { Company } from "./api";
import { CompanyDrawer } from "./CompanyDrawer";
import { CompanyForm } from "./CompanyForm";
import {
  useCompanies,
  useCompany,
  useCompanyContacts,
  useDeleteCompany,
} from "./queries";
import "../../shared/ui/tracker.css";

type Dialog =
  | { type: "company"; company?: Company }
  | { type: "contact"; companyId: number; contact?: Contact };

export default function Companies() {
  const [searchParams] = useSearchParams();
  const { params, sort, goToPage, resize } = useListParams({
    page: 0,
    size: 20,
    sortBy: "name",
    ascending: true,
  });
  const { page, loading, failure } = useCompanies(params);
  const [filter, setFilter] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);

  // the open company is the one clicked, or else the one the address names
  const [openId, setOpenId] = useState<number | string | null>(null);
  const linkedId = searchParams.get("companyId");
  const [followed, setFollowed] = useState<string | null>(null);
  if (linkedId !== followed) {
    setFollowed(linkedId);
    if (linkedId && isRecordId(linkedId)) setOpenId(linkedId);
  }
  const companies = page?.content || [];
  const openCompany = useCompany(
    openId,
    companies.find((company) => company.id === openId),
  );
  const selected = openCompany.data;
  const contacts = useCompanyContacts(selected?.id);

  const [error, setError] = useAlert(
    failure,
    openCompany.error,
    contacts.error,
  );
  const deleteCompany = useDeleteCompany();
  const deleteContact = useDeleteContact();

  const rows = companies.filter(
    (company) =>
      !filter ||
      `${company.name} ${company.industry || ""} ${company.location || ""}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );

  return (
    <main className="co-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Companies</h1>
          <p>Keep a directory of organizations and their people.</p>
        </div>
        <button
          className="cc-button primary"
          onClick={() => setDialog({ type: "company" })}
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
                  onClick={() => setOpenId(company.id)}
                  className="tr-click-row"
                >
                  <td>
                    <strong>{company.name}</strong>
                  </td>
                  <td>{company.industry || "—"}</td>
                  <td>{company.location || "—"}</td>
                  <td>
                    {isWebLink(company.website) ? (
                      <a
                        href={company.website ?? undefined}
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
                        setDialog({ type: "company", company });
                      }}
                    >
                      Edit
                    </button>
                    <ConfirmButton
                      onConfirm={async () => {
                        try {
                          await deleteCompany.mutateAsync(company.id);
                          if (selected?.id === company.id) setOpenId(null);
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
                  <td colSpan={6}>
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
      <Pagination page={page} onPageChange={goToPage} onSizeChange={resize} />

      {selected && (
        <CompanyDrawer
          company={selected}
          contacts={contacts.data || []}
          onClose={() => setOpenId(null)}
          onAddContact={() =>
            setDialog({ type: "contact", companyId: selected.id })
          }
          onEditContact={(contact) =>
            setDialog({ type: "contact", companyId: selected.id, contact })
          }
          onDeleteContact={async (contact) => {
            try {
              await deleteContact.mutateAsync(contact.id);
            } catch (e) {
              setError(errorMessage(e));
            }
          }}
        />
      )}
      {dialog?.type === "company" && (
        <Modal
          title={dialog.company ? "Edit company" : "Add company"}
          onClose={() => setDialog(null)}
        >
          <CompanyForm
            company={dialog.company}
            onClose={() => setDialog(null)}
          />
        </Modal>
      )}
      {dialog?.type === "contact" && (
        <Modal
          title={dialog.contact ? "Edit contact" : "Add contact"}
          onClose={() => setDialog(null)}
        >
          <ContactForm
            companyId={dialog.companyId}
            contact={dialog.contact}
            onClose={() => setDialog(null)}
          />
        </Modal>
      )}
    </main>
  );
}
