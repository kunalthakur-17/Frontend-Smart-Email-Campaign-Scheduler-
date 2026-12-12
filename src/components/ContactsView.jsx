import { useEffect, useState } from "react";
import {
  FolderPlus,
  Upload,
  UserPlus,
  Trash2,
  Search,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Download,
} from "lucide-react";
import { api } from "../api/client";
import Pagination, { paginateItems } from "./Pagination";

export default function ContactsView({ contacts, groups, onRefresh }) {
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [search, setSearch] = useState("");
  const [groupName, setGroupName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactGroupId, setContactGroupId] = useState("");
  const [contactConsent, setContactConsent] = useState(true);
  const [importGroupId, setImportGroupId] = useState("");
  const [importReport, setImportReport] = useState(null);
  const [cleanupReport, setCleanupReport] = useState(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState(null);
  const [page, setPage] = useState(1);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const filteredContacts = contacts.filter((c) => {
    const matchesGroup = !selectedGroupId || c.group_ids.includes(selectedGroupId);
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term || c.name.toLowerCase().includes(term) || c.email.toLowerCase().includes(term);
    return matchesGroup && matchesSearch;
  });

  useEffect(() => {
    setPage(1);
    setContactGroupId(selectedGroupId ? String(selectedGroupId) : "");
  }, [selectedGroupId, search]);

  const { items: pagedContacts, safePage } = paginateItems(filteredContacts, page, 10);

  async function handleCreateGroup(e) {
    e.preventDefault();
    if (!groupName.trim()) return;
    setError("");
    setBusy(true);
    try {
      await api.createGroup({ name: groupName.trim() });
      setGroupName("");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddContact(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.createContact({
        name: contactName.trim(),
        email: contactEmail.trim(),
        consent_status: contactConsent,
        group_ids: contactGroupId ? [Number(contactGroupId)] : [],
      });
      setContactName("");
      setContactEmail("");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setImportReport(null);
    setUploadingFile(true);
    setBusy(true);
    try {
      const gid = importGroupId ? Number(importGroupId) : selectedGroupId;
      const report = await api.importContacts(file, gid, true);
      setImportReport(report);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingFile(false);
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleToggleConsent(contact) {
    setError("");
    try {
      await api.updateContact(contact.id, { consent_status: !contact.consent_status });
      await onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteContact(id) {
    setError("");
    try {
      await api.deleteContact(id);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDownloadClean(format = "csv", overrideGroupId = selectedGroupId) {
    setError("");
    try {
      await api.downloadCleanContacts(format, overrideGroupId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCleanupContacts() {
    setError("");
    setCleanupReport(null);
    setBusy(true);
    try {
      const report = await api.cleanupContacts();
      setCleanupReport(report);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGroup(groupId) {
    setError("");
    setBusy(true);
    try {
      await api.deleteGroup(groupId);
      if (selectedGroupId === groupId) setSelectedGroupId(null);
      setConfirmDeleteGroupId(null);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAllContacts() {
    setError("");
    setBusy(true);
    try {
      await api.deleteAllContacts(selectedGroupId);
      setConfirmDeleteAll(false);
      setCleanupReport(null);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Contacts & Groups</h2>
        <p className="text-sm text-slate-500">
          Add recipients manually or import CSV / Excel files with automatic email validation.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Groups */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-indigo-600" />
              Contact Groups
            </h3>

            <form onSubmit={handleCreateGroup} className="flex gap-2">
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Job Applicants"
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Add
              </button>
            </form>

            <div className="space-y-1.5">
              <button
                onClick={() => setSelectedGroupId(null)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between cursor-pointer ${
                  selectedGroupId === null
                    ? "bg-indigo-50 text-indigo-700 font-semibold"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>All Contacts</span>
                <span className="text-xs bg-white px-2 py-0.5 rounded-full border border-slate-200">
                  {contacts.length}
                </span>
              </button>
              {groups.map((g) => (
                <div
                  key={g.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${
                    selectedGroupId === g.id
                      ? "bg-indigo-50 text-indigo-700 font-semibold"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <button
                    onClick={() => setSelectedGroupId(g.id)}
                    className="flex-1 text-left cursor-pointer"
                  >
                    {g.name}
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-white px-2 py-0.5 rounded-full border border-slate-200">
                      {g.member_count}
                    </span>
                    {confirmDeleteGroupId === g.id ? (
                      <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                        <span className="text-[10px] font-semibold text-rose-800">
                          Delete &amp; emails?
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteGroup(g.id)}
                          className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-semibold cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGroupId(null)}
                          className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[10px] cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (g.member_count > 0) {
                            setConfirmDeleteGroupId(g.id);
                          } else {
                            handleDeleteGroup(g.id);
                          }
                        }}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete group and its emails from All Contacts"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CSV / Excel Upload */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-600" />
              Import CSV / Excel
            </h3>
            <p className="text-xs text-slate-500">
              Supports email-only CSV/Excel files (with or without a header) or{" "}
              <code className="font-mono bg-slate-100 px-1 rounded">name,email</code> columns.
            </p>
            <select
              value={importGroupId}
              onChange={(e) => setImportGroupId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">Assign to active group (optional)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <label
              className={`block border-2 border-dashed rounded-xl p-4 text-center transition ${
                uploadingFile
                  ? "border-indigo-400 bg-indigo-50/70 cursor-wait"
                  : "border-slate-300 hover:border-indigo-400 cursor-pointer"
              }`}
            >
              {uploadingFile ? (
                <div className="flex flex-col items-center gap-2 py-1">
                  <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-semibold text-indigo-700">
                    Uploading & checking duplicates / fake emails...
                  </span>
                </div>
              ) : (
                <span className="text-sm font-medium text-indigo-600">
                  Choose .csv or .xlsx file
                </span>
              )}
              <input
                type="file"
                accept=".csv,.xlsx"
                disabled={uploadingFile}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {importReport && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-semibold text-slate-800">Import Summary</div>
                <div className="text-emerald-700">Imported: {importReport.imported_count}</div>
                <div className="text-amber-700">
                  Duplicates removed: {importReport.duplicate_count}
                </div>
                <div className="text-rose-700">
                  Fake / invalid removed: {importReport.invalid_count}
                </div>
                {importReport.invalid_records?.length > 0 && (
                  <div className="mt-2 max-h-28 overflow-y-auto text-rose-700 space-y-0.5">
                    {importReport.invalid_records.map((rec, i) => (
                      <div key={i}>
                        Row {rec.row} ({rec.email || "empty"}): {rec.reason}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadClean(
                        "csv",
                        importGroupId ? Number(importGroupId) : selectedGroupId
                      )
                    }
                    className="py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadClean(
                        "xlsx",
                        importGroupId ? Number(importGroupId) : selectedGroupId
                      )
                    }
                    className="py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    XLSX
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Add Contact + List */}
        <div className="lg:col-span-8 space-y-4">
          <form
            onSubmit={handleAddContact}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs"
          >
            <h3 className="font-semibold text-slate-900 flex items-center gap-2 mb-3">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              Add Contact Manually
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Name (e.g. Rahul)"
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="rahul@example.com"
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <select
                value={contactGroupId}
                onChange={(e) => setContactGroupId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">No Group (All Contacts)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Save Contact
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 mt-3 cursor-pointer">
              <input
                type="checkbox"
                checked={contactConsent}
                onChange={(e) => setContactConsent(e.target.checked)}
                className="rounded border-slate-300"
              />
              Recipient has consented to receive campaign emails
            </label>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-44 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search contacts..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || contacts.length === 0}
                  onClick={handleCleanupContacts}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer"
                  title="Scan saved contacts and remove duplicate, fake, disposable, or undeliverable emails"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Clean Duplicates & Fake Emails
                </button>
                <button
                  type="button"
                  disabled={contacts.length === 0}
                  onClick={() => handleDownloadClean("csv", selectedGroupId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  title="Download clean original emails as CSV"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  disabled={contacts.length === 0}
                  onClick={() => handleDownloadClean("xlsx", selectedGroupId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  title="Download clean original emails as Excel (.xlsx)"
                >
                  <Download className="w-3.5 h-3.5" />
                  XLSX
                </button>
                {!confirmDeleteAll ? (
                  <button
                    type="button"
                    disabled={busy || filteredContacts.length === 0}
                    onClick={() => setConfirmDeleteAll(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-semibold disabled:opacity-50 transition cursor-pointer"
                    title={
                      selectedGroupId
                        ? "Delete every email in this group"
                        : "Delete every saved email"
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete All
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                    <span className="text-[11px] font-semibold text-rose-800">
                      Delete {selectedGroupId ? "group emails" : "ALL emails"}?
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDeleteAllContacts}
                      className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Yes, Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAll(false)}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[11px] font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
                <span className="text-xs text-slate-500">
                  Showing {filteredContacts.length} contact(s)
                </span>
              </div>
            </div>

            {cleanupReport && (
              <div className="px-5 py-3 bg-emerald-50/70 border-b border-emerald-100 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                <div>
                  Scanned <strong>{cleanupReport.scanned_count}</strong> contacts · Removed{" "}
                  <strong>{cleanupReport.removed_duplicates}</strong> duplicate(s) and{" "}
                  <strong>{cleanupReport.removed_fake_or_invalid}</strong> fake/invalid email(s) ·{" "}
                  Remaining: <strong>{cleanupReport.remaining_count}</strong>
                </div>
                <div className="flex items-center gap-2">
                  {cleanupReport.remaining_count > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadClean("csv", selectedGroupId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadClean("xlsx", selectedGroupId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download XLSX
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setCleanupReport(null)}
                    className="text-emerald-700 underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Groups</th>
                    <th className="px-5 py-3">Consent</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredContacts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                        No contacts found in this view.
                      </td>
                    </tr>
                  ) : (
                    pagedContacts.map((c) => {
                      const contactGroups = groups.filter((g) => c.group_ids.includes(g.id));
                      return (
                      <tr key={c.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3 font-medium text-slate-900">
                          {c.name || "—"}
                        </td>
                        <td className="px-5 py-3 text-slate-600">{c.email}</td>
                        <td className="px-5 py-3">
                          {contactGroups.length === 0 ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {contactGroups.map((g) => (
                                <span
                                  key={g.id}
                                  className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-medium"
                                >
                                  {g.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <button
                            onClick={() => handleToggleConsent(c)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                              c.consent_status
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {c.consent_status ? (
                              <>
                                <CheckCircle className="w-3.5 h-3.5" /> Consented
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" /> Opted Out
                              </>
                            )}
                          </button>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => handleDeleteContact(c.id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete contact"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              <Pagination
                totalItems={filteredContacts.length}
                currentPage={safePage}
                onPageChange={setPage}
                pageSize={10}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
