import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { APPLICATION_STATUSES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { Modal, Pagination, Spinner, saveBlob } from "../../shared/ui/Shared";
import { useAlert } from "../../shared/useAlert";
import { useDebouncedValue } from "../../shared/useDebouncedValue";
import { useListParams } from "../../shared/useListParams";
import { usePreferences } from "../settings/usePreferences";
import { exportService } from "../transfer/api";
import type { ApplicationBody, ApplicationSummary } from "./api";
import { ApplicationForm } from "./ApplicationForm";
import { ApplicationTable } from "./ApplicationTable";
import { Board } from "./Board";
import { Filters, type TableFilters } from "./Filters";
import {
  useApplicationList,
  useBoard,
  useCreateApplication,
  useMoveCard,
} from "./queries";
import { QuickAdd } from "./QuickAdd";
import "../../shared/ui/tracker.css";

type Form = { type: "create" } | { type: "quick"; status: string };

export default function Applications() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [preferences] = usePreferences();
  // the setting picks the view; switching here lasts until the page is left
  const [view, setView] = useState(preferences.defaultApplicationsView);
  const [form, setForm] = useState<Form | null>(null);
  const [filters, setFilters] = useState<TableFilters>({
    status: "",
    companyId: "",
    appliedFrom: "",
    appliedTo: "",
  });
  const [search, setSearch] = useState("");
  const settledSearch = useDebouncedValue(search, 300);
  const list = useListParams({
    page: 0,
    size: preferences.rowsPerPage,
    sortBy: "updatedAt",
    ascending: false,
  });
  const validFilters = !(
    filters.appliedFrom &&
    filters.appliedTo &&
    filters.appliedFrom > filters.appliedTo
  );

  const board = useBoard(view === "board");
  const table = useApplicationList(
    {
      status: filters.status,
      search: settledSearch.slice(0, 100),
      companyId: filters.companyId,
      appliedFrom: filters.appliedFrom,
      appliedTo: filters.appliedTo,
      ...list.params,
    },
    view === "table" && validFilters,
  );
  const create = useCreateApplication();
  const move = useMoveCard();
  const [error, setError] = useAlert(board.failure, table.failure);

  // the address may ask for the form: it opens once, and the address forgets that it asked
  const asked = searchParams.get("new") === "1";
  const [wasAsked, setWasAsked] = useState(false);
  if (asked !== wasAsked) {
    setWasAsked(asked);
    if (asked) setForm({ type: "create" });
  }
  useEffect(() => {
    if (!asked) return;
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }, [asked, searchParams, setSearchParams]);

  const open = (id: number) => navigate(`/applications/${id}`);
  const openNew = () => setForm({ type: "create" });
  const createAndOpen = async (body: ApplicationBody) => {
    const created = await create.mutateAsync(body);
    open(created.id);
  };
  const moveTo = (
    application: ApplicationSummary,
    status: string,
    index?: number,
  ) => {
    if (application.status === status && index === undefined) return;
    move
      .mutateAsync({ application, status, index })
      .catch((failure) => setError(errorMessage(failure)));
  };
  const exportCsv = async () => {
    try {
      saveBlob(await exportService.applications("csv"), "applications.csv");
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <main className="ap-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Applications</h1>
          <p>Manage your job search pipeline.</p>
        </div>
        <div className="ap-header-actions">
          <button
            className={`cc-button ${view === "board" ? "primary" : ""}`}
            onClick={() => setView("board")}
          >
            Board
          </button>
          <button
            className={`cc-button ${view === "table" ? "primary" : ""}`}
            onClick={() => setView("table")}
          >
            Table
          </button>
          {view === "table" && (
            <button className="cc-button" onClick={exportCsv}>
              Export CSV
            </button>
          )}
          <button className="cc-button primary" onClick={openNew}>
            Add application
          </button>
        </div>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}

      {view === "board" ? (
        board.loading ? (
          <Spinner label="Loading pipeline…" />
        ) : (
          <Board
            columns={board.columns}
            onMove={moveTo}
            onQuickAdd={(status) => setForm({ type: "quick", status })}
            onOpen={open}
          />
        )
      ) : (
        <section>
          <Filters
            filters={filters}
            search={search}
            valid={validFilters}
            onSearch={(text) => {
              setSearch(text);
              list.goToPage(0);
            }}
            onChange={(change) => {
              setFilters((f) => ({ ...f, ...change }));
              list.goToPage(0);
            }}
          />
          {table.loading ? (
            <Spinner label="Loading applications…" />
          ) : (
            <ApplicationTable
              rows={table.page?.content ?? []}
              sortBy={list.params.sortBy}
              ascending={list.params.ascending}
              onSort={list.sort}
              onOpen={open}
              onAdd={openNew}
            />
          )}
          <Pagination
            page={table.page}
            onPageChange={list.goToPage}
            onSizeChange={list.resize}
            sizes={[10, 20, 50, 100]}
          />
        </section>
      )}

      {form && (
        <Modal
          title={
            form.type === "quick"
              ? `Quick add — ${APPLICATION_STATUSES.find((x) => x.value === form.status)?.label}`
              : "Add application"
          }
          onClose={() => setForm(null)}
          wide
        >
          {form.type === "quick" ? (
            <QuickAdd
              status={form.status}
              onSave={createAndOpen}
              onClose={() => setForm(null)}
            />
          ) : (
            <ApplicationForm
              onSave={createAndOpen}
              onClose={() => setForm(null)}
            />
          )}
        </Modal>
      )}
    </main>
  );
}
