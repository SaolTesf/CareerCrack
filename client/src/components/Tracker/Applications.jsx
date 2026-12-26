import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { applicationService } from "../../services/applicationService";
import { exportService } from "../../services/exportService";
import { APPLICATION_STATUSES, WORK_MODES } from "../../constants/tracker";
import {
  formatDate,
  formatInstant,
  formatSalaryRange,
  toApiBody,
} from "../../shared/formatters";
import {
  CompanyPicker,
  EmptyState,
  FieldError,
  Modal,
  Pagination,
  Spinner,
  StatusBadge,
  saveBlob,
} from "../Shared/Shared";
import "./tracker.css";
import { usePreferences } from "../../hooks/usePreferences";

const SORTABLE = {
  companyName: "company.name",
  roleTitle: "roleTitle",
  status: "status",
  salary: "salaryMin",
  location: "location",
  appliedDate: "appliedDate",
  source: "source",
  updatedAt: "updatedAt",
};
const defaultApplication = {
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
const messageOf = (error) =>
  error?.message || "Something went wrong. Please try again.";

export function ApplicationForm({ initial, status, onSave, onClose }) {
  const [form, setForm] = useState({
    ...defaultApplication,
    ...initial,
    status: status || initial?.status || "BOOKMARKED",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    const body = toApiBody({
      companyId: form.companyId ? Number(form.companyId) : null,
      companyName: form.companyName,
      roleTitle: form.roleTitle,
      status: form.status,
      salaryMin:
        form.salaryMin == null || form.salaryMin === ""
          ? null
          : Number(form.salaryMin),
      salaryMax:
        form.salaryMax == null || form.salaryMax === ""
          ? null
          : Number(form.salaryMax),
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
      setErrors(error.fieldErrors || {});
      if (!error.fieldErrors) window.alert(messageOf(error));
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
}

function QuickAdd({ status, onSave, onClose }) {
  const [form, setForm] = useState({
    companyId: null,
    companyName: "",
    roleTitle: "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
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
    } catch (e) {
      setErrors(e.fieldErrors || {});
      if (!e.fieldErrors) window.alert(messageOf(e));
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
}

export default function Applications() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [preferences] = usePreferences();
  const rememberedView = () => {
    try {
      const saved = localStorage.getItem("applications-view");
      return saved === "board" || saved === "table"
        ? saved
        : preferences.defaultApplicationsView;
    } catch {
      return preferences.defaultApplicationsView;
    }
  };
  const [view, setView] = useState(rememberedView);
  const [board, setBoard] = useState([]);
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    status: "",
    search: "",
    companyId: "",
    appliedFrom: "",
    appliedTo: "",
  });
  const [searchText, setSearchText] = useState("");
  const [sort, setSort] = useState({ sortBy: "updatedAt", ascending: false });
  const [pageIndex, setPageIndex] = useState(0);
  const [size, setSize] = useState(preferences.rowsPerPage);
  const validFilters = !(
    filters.appliedFrom &&
    filters.appliedTo &&
    filters.appliedFrom > filters.appliedTo
  );

  const loadBoard = useCallback(() => {
    setLoading(true);
    applicationService
      .board()
      .then((data) => setBoard(data || []))
      .catch((e) => setError(messageOf(e)))
      .finally(() => setLoading(false));
  }, []);
  const loadTable = useCallback(() => {
    if (!validFilters) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const queryFilters = { ...filters };
    delete queryFilters.companyName;
    applicationService
      .list({ ...queryFilters, ...sort, page: pageIndex, size })
      .then(setPage)
      .catch((e) => setError(messageOf(e)))
      .finally(() => setLoading(false));
  }, [filters, sort, pageIndex, size, validFilters]);
  useEffect(() => {
    const timer = setTimeout(
      () => setFilters((f) => ({ ...f, search: searchText.slice(0, 100) })),
      300,
    );
    return () => clearTimeout(timer);
  }, [searchText]);
  useEffect(() => {
    view === "board" ? loadBoard() : loadTable();
  }, [view, loadBoard, loadTable]);

  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setModal({ type: "create" });
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const setMode = (mode) => {
    setView(mode);
    try {
      localStorage.setItem("applications-view", mode);
    } catch {
      setError("Could not save your Applications view on this device.");
    }
  };
  const openNew = (status) => setModal({ type: "create", status });
  const create = async (body) => {
    const created = await applicationService.create(body);
    if (view === "board") loadBoard();
    else loadTable();
    navigate(`/applications/${created.id}`);
  };
  const move = async (application, targetStatus, targetIndex) => {
    const sourceStatus = application.status;
    if (sourceStatus === targetStatus && targetIndex === undefined) return;
    const oldBoard = board;
    const newBoard = board.map((column) => {
      if (sourceStatus === targetStatus && column.status === targetStatus) {
        const list = [
          ...column.applications.filter((item) => item.id !== application.id),
        ];
        const index =
          targetIndex === undefined
            ? list.length
            : Math.max(0, Math.min(targetIndex, list.length));
        list.splice(index, 0, { ...application, status: targetStatus });
        return { ...column, applications: list, count: list.length };
      }
      if (column.status === sourceStatus) {
        const remaining = column.applications.filter(
          (item) => item.id !== application.id,
        );
        return { ...column, applications: remaining, count: remaining.length };
      }
      if (column.status === targetStatus) {
        const list = [
          ...column.applications.filter((item) => item.id !== application.id),
        ];
        const index =
          targetIndex === undefined
            ? list.length
            : Math.max(0, Math.min(targetIndex, list.length));
        list.splice(index, 0, { ...application, status: targetStatus });
        return { ...column, applications: list, count: list.length };
      }
      return column;
    });
    setBoard(newBoard);
    try {
      const column = await applicationService.updateStatus(application.id, {
        status: targetStatus,
        ...(targetIndex !== undefined ? { sortOrder: targetIndex } : {}),
      });
      setBoard((current) =>
        current.map((item) => (item.status === targetStatus ? column : item)),
      );
    } catch (e) {
      setBoard(oldBoard);
      setError(messageOf(e));
    }
  };

  const columns = useMemo(
    () => [
      { accessorKey: "companyName", header: "Company" },
      { accessorKey: "roleTitle", header: "Role" },
      { accessorKey: "status", header: "Stage" },
      { id: "salary", header: "Salary" },
      { accessorKey: "location", header: "Location / mode" },
      { accessorKey: "appliedDate", header: "Applied" },
      { accessorKey: "source", header: "Source" },
      { accessorKey: "updatedAt", header: "Updated" },
    ],
    [],
  );
  const table = useReactTable({
    data: page?.content || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const changeSort = (field) => {
    const mapped = SORTABLE[field];
    if (!mapped) return;
    setSort((old) => ({
      sortBy: mapped,
      ascending: old.sortBy === mapped ? !old.ascending : true,
    }));
    setPageIndex(0);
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
            onClick={() => setMode("board")}
          >
            Board
          </button>
          <button
            className={`cc-button ${view === "table" ? "primary" : ""}`}
            onClick={() => setMode("table")}
          >
            Table
          </button>
          {view === "table" && (
            <button
              className="cc-button"
              onClick={async () => {
                try {
                  saveBlob(
                    await exportService.applications("csv"),
                    "applications.csv",
                  );
                } catch (e) {
                  setError(messageOf(e));
                }
              }}
            >
              Export CSV
            </button>
          )}
          <button className="cc-button primary" onClick={() => openNew()}>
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
        loading ? (
          <Spinner label="Loading pipeline…" />
        ) : (
          <section className="ap-board">
            {board.map((column) => {
              const status = APPLICATION_STATUSES.find(
                (item) => item.value === column.status,
              );
              return (
                <div
                  key={column.status}
                  className="ap-column"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer.getData("text/plain");
                    const card = board
                      .flatMap((c) => c.applications || [])
                      .find((a) => String(a.id) === raw);
                    if (card) move(card, column.status);
                  }}
                >
                  <div className="ap-column-head">
                    <h2>
                      <i style={{ background: status?.color }} />
                      {status?.label || column.status}
                      <span>
                        {column.count ?? column.applications?.length ?? 0}
                      </span>
                    </h2>
                    <button
                      aria-label={`Add ${status?.label} application`}
                      onClick={() =>
                        setModal({ type: "quick", status: column.status })
                      }
                    >
                      +
                    </button>
                  </div>
                  <div className="ap-column-list">
                    {(column.applications || []).map((app, index) => (
                      <article
                        key={app.id}
                        className="ap-card"
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData("text/plain", String(app.id))
                        }
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const moved = board
                            .flatMap((c) => c.applications || [])
                            .find(
                              (a) =>
                                String(a.id) ===
                                e.dataTransfer.getData("text/plain"),
                            );
                          if (moved) move(moved, column.status, index);
                        }}
                        onClick={() => navigate(`/applications/${app.id}`)}
                      >
                        <div className="ap-card-title">
                          <strong>{app.roleTitle}</strong>
                          <select
                            aria-label={`Move ${app.roleTitle}`}
                            value={app.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              e.stopPropagation();
                              move(app, e.target.value);
                            }}
                          >
                            <option value={app.status}>Move to…</option>
                            {APPLICATION_STATUSES.filter(
                              (s) => s.value !== app.status,
                            ).map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span className="ap-card-company">
                          {app.companyName}
                        </span>
                        {app.salaryMin != null || app.salaryMax != null ? (
                          <span>
                            {formatSalaryRange(
                              app.salaryMin,
                              app.salaryMax,
                              app.salaryCurrency,
                              app.salaryPeriod,
                            )}
                          </span>
                        ) : null}
                        <span>
                          {[app.location, app.workMode?.toLowerCase()]
                            .filter(Boolean)
                            .join(" · ") || "Location not set"}
                        </span>
                        {app.appliedDate && (
                          <span>Applied {formatDate(app.appliedDate)}</span>
                        )}
                        {app.source && <small>via {app.source}</small>}
                        <div className="ap-card-footer">
                          <StatusBadge
                            status={app.status}
                            items={APPLICATION_STATUSES}
                          />
                          <small>#{index + 1}</small>
                        </div>
                      </article>
                    ))}
                    {!column.applications?.length && (
                      <button
                        className="ap-column-empty"
                        onClick={() =>
                          setModal({ type: "quick", status: column.status })
                        }
                      >
                        Add the first one
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )
      ) : (
        <section>
          <div className="tr-toolbar ap-filters">
            <input
              className="cc-input"
              placeholder="Search role, company or location"
              maxLength={100}
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPageIndex(0);
              }}
            />
            <select
              className="cc-select"
              value={filters.status}
              onChange={(e) => {
                setFilters((f) => ({ ...f, status: e.target.value }));
                setPageIndex(0);
              }}
            >
              <option value="">All stages</option>
              {APPLICATION_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="ap-company-filter">
              <CompanyPicker
                value={{
                  companyId: filters.companyId,
                  companyName: filters.companyName,
                }}
                onChange={(v) => {
                  setFilters((f) => ({
                    ...f,
                    companyId: v.companyId || "",
                    companyName: v.companyName || "",
                  }));
                  setPageIndex(0);
                }}
              />
            </div>
            <label className="ap-date-filter">
              Applied from
              <input
                className="cc-input"
                type="date"
                value={filters.appliedFrom}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, appliedFrom: e.target.value }));
                  setPageIndex(0);
                }}
              />
            </label>
            <label className="ap-date-filter">
              To
              <input
                className="cc-input"
                type="date"
                value={filters.appliedTo}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, appliedTo: e.target.value }));
                  setPageIndex(0);
                }}
              />
            </label>
          </div>
          {!validFilters && (
            <small className="cc-field-error">
              Applied-from date must not be after applied-to date.
            </small>
          )}
          {loading ? (
            <Spinner label="Loading applications…" />
          ) : (
            <div className="tr-table-wrap">
              <table className="tr-table ap-table">
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                      {group.headers.map((header) => (
                        <th
                          key={header.id}
                          onClick={() => changeSort(header.id)}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {sort.sortBy === SORTABLE[header.id]
                            ? sort.ascending
                              ? " ▲"
                              : " ▼"
                            : ""}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => {
                    const a = row.original;
                    return (
                      <tr
                        key={row.id}
                        className="tr-click-row"
                        onClick={() => navigate(`/applications/${a.id}`)}
                      >
                        <td>{a.companyName || "—"}</td>
                        <td>
                          <strong>{a.roleTitle}</strong>
                        </td>
                        <td>
                          <StatusBadge
                            status={a.status}
                            items={APPLICATION_STATUSES}
                          />
                        </td>
                        <td>
                          {formatSalaryRange(
                            a.salaryMin,
                            a.salaryMax,
                            a.salaryCurrency,
                            a.salaryPeriod,
                          )}
                        </td>
                        <td>
                          {[a.location, a.workMode?.toLowerCase()]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </td>
                        <td>{formatDate(a.appliedDate)}</td>
                        <td>{a.source || "—"}</td>
                        <td>{formatInstant(a.updatedAt)}</td>
                      </tr>
                    );
                  })}
                  {!page?.content?.length && (
                    <tr>
                      <td colSpan="8">
                        <EmptyState title="No applications found">
                          <button
                            className="cc-button primary"
                            onClick={() => openNew()}
                          >
                            Add an application
                          </button>
                        </EmptyState>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={page}
            onPageChange={setPageIndex}
            onSizeChange={(n) => {
              setSize(n);
              setPageIndex(0);
            }}
            sizes={[10, 20, 50, 100]}
          />
        </section>
      )}

      {modal && (
        <Modal
          title={
            modal.type === "quick"
              ? `Quick add — ${APPLICATION_STATUSES.find((x) => x.value === modal.status)?.label}`
              : "Add application"
          }
          onClose={() => setModal(null)}
          wide
        >
          {modal.type === "quick" ? (
            <QuickAdd
              status={modal.status}
              onSave={async (body) => {
                const created = await applicationService.create(body);
                loadBoard();
                navigate(`/applications/${created.id}`);
              }}
              onClose={() => setModal(null)}
            />
          ) : (
            <ApplicationForm
              initial={defaultApplication}
              status={modal.status}
              onSave={create}
              onClose={() => setModal(null)}
            />
          )}
        </Modal>
      )}
    </main>
  );
}
