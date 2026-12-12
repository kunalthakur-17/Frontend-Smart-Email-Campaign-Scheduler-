import { useEffect, useState } from "react";
import {
  ShieldCheck,
  UploadCloud,
  CheckCircle2,
  Copy,
  AlertTriangle,
  Download,
  FolderPlus,
  ArrowRight,
  FileSpreadsheet,
} from "lucide-react";
import { api } from "../api/client";
import Pagination, { paginateItems } from "./Pagination";

export default function EmailCleanerView({ groups = [], onRefresh, onNavigate }) {
  const [dragOver, setDragOver] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sheetResult, setSheetResult] = useState(null);
  const [activeListTab, setActiveListTab] = useState("original");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [activeListTab, sheetResult]);

  const [groupMode, setGroupMode] = useState("new");
  const [newGroupName, setNewGroupName] = useState("");
  const [existingGroupId, setExistingGroupId] = useState("");

  const [error, setError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(null);

  async function handleCheckFile(file) {
    if (!file) return;
    setError("");
    setSaveSuccess(null);
    setChecking(true);
    try {
      const res = await api.checkEmailSheet(file);
      setSheetResult(res);
      setActiveListTab("original");
      if (!newGroupName) {
        const baseName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
        setNewGroupName(baseName || "Verified Contacts");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  async function handleDownload(format) {
    if (!sheetResult?.original_emails?.length) return;
    setError("");
    try {
      await api.downloadCustomContacts(
        sheetResult.original_emails.map((item) => ({
          name: item.name || "",
          email: item.email,
        })),
        format
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateGroupAndUpload(e) {
    e.preventDefault();
    if (!sheetResult?.original_emails?.length) return;
    if (groupMode === "new" && !newGroupName.trim()) {
      setError("Please enter a group name for the verified original emails.");
      return;
    }

    setError("");
    setSaveSuccess(null);
    setSaving(true);
    try {
      const payload = {
        group_name: groupMode === "new" ? newGroupName.trim() : null,
        group_id: groupMode === "existing" && existingGroupId ? Number(existingGroupId) : null,
        consent_status: true,
        contacts: sheetResult.original_emails.map((item) => ({
          name: item.name || "",
          email: item.email,
        })),
      };
      const res = await api.saveCleanContacts(payload);
      setSaveSuccess(res);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          Email Sheet Checker & Cleaner
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Upload any CSV or Excel sheet to find and remove duplicates and fake emails first—then
          download the original list (CSV/XLSX) or save directly into a new group.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Upload Dropzone */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) handleCheckFile(dropped);
          }}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition ${
            dragOver
              ? "border-blue-500 bg-blue-50/70"
              : "border-slate-200 bg-slate-50/50"
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">
            {checking
              ? "Scanning sheet for duplicates & fake emails..."
              : "Drag & drop your CSV or Excel (.xlsx) sheet here"}
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Supports email-only sheets (with or without header) or{" "}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
              name,email
            </code>{" "}
            columns. Nothing is saved until you click Upload.
          </p>
          <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs cursor-pointer transition">
            <FileSpreadsheet className="w-4 h-4" />
            {checking ? "Checking..." : "Choose Sheet File"}
            <input
              type="file"
              accept=".csv,.xlsx,.xlsm"
              disabled={checking}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleCheckFile(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {sheetResult && (
        <>
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Total Rows Scanned</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {sheetResult.total_rows}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-emerald-700">Original Valid Emails</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  {sheetResult.original_count}
                </div>
              </div>
              <CheckCircle2 className="w-8 h-8 text-emerald-500/80" />
            </div>
            <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-amber-700">Duplicates Removed</div>
                <div className="text-2xl font-bold text-amber-700 mt-1">
                  {sheetResult.duplicate_count}
                </div>
              </div>
              <Copy className="w-8 h-8 text-amber-500/80" />
            </div>
            <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-xs flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-rose-700">Fake / Invalid Removed</div>
                <div className="text-2xl font-bold text-rose-700 mt-1">
                  {sheetResult.fake_count}
                </div>
              </div>
              <AlertTriangle className="w-8 h-8 text-rose-500/80" />
            </div>
          </div>

          {/* Save to Group & Download Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Download Original Emails */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <h3 className="font-semibold text-slate-900 text-sm">
                Download Original Cleaned Emails
              </h3>
              <p className="text-xs text-slate-500">
                Export the {sheetResult.original_count} verified email(s) with duplicates and
                fake addresses removed.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={sheetResult.original_count === 0}
                  onClick={() => handleDownload("csv")}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download CSV
                </button>
                <button
                  type="button"
                  disabled={sheetResult.original_count === 0}
                  onClick={() => handleDownload("xlsx")}
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download XLSX
                </button>
              </div>
            </div>

            {/* Create Group & Upload Original Emails */}
            <form
              onSubmit={handleCreateGroupAndUpload}
              className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                  <FolderPlus className="w-4 h-4 text-blue-600" />
                  Upload Original Emails & Create Group
                </h3>
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setGroupMode("new")}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      groupMode === "new"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    New Group
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupMode("existing")}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      groupMode === "existing"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    Existing Group
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {groupMode === "new" ? (
                  <input
                    type="text"
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Enter new group name (e.g. Verified HR Leads)"
                    className="flex-1 min-w-52 px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                ) : (
                  <select
                    value={existingGroupId}
                    onChange={(e) => setExistingGroupId(e.target.value)}
                    className="flex-1 min-w-52 px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    <option value="">All Contacts (No Group)</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.member_count})
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="submit"
                  disabled={saving || sheetResult.original_count === 0}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? "Saving..." : "Create Group & Upload Original"}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {saveSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Saved <strong>{saveSuccess.created_count}</strong> new contact(s)
                    {saveSuccess.linked_existing_count > 0
                      ? ` and linked ${saveSuccess.linked_existing_count} existing`
                      : ""}
                    {saveSuccess.group_name
                      ? ` into group "${saveSuccess.group_name}"`
                      : ""}
                    .
                  </span>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate?.("contacts")}
                      className="font-semibold text-emerald-700 underline cursor-pointer"
                    >
                      View Contacts
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate?.("dashboard")}
                      className="font-semibold text-blue-700 underline cursor-pointer"
                    >
                      Create Campaign
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Detailed Inspection Tables */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveListTab("original")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeListTab === "original"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Original Emails ({sheetResult.original_count})
              </button>
              <button
                type="button"
                onClick={() => setActiveListTab("duplicates")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeListTab === "duplicates"
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Duplicates Removed ({sheetResult.duplicate_count})
              </button>
              <button
                type="button"
                onClick={() => setActiveListTab("fake")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeListTab === "fake"
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Fake / Invalid Removed ({sheetResult.fake_count})
              </button>
            </div>

            <div className="overflow-x-auto">
              {activeListTab === "original" && (
                <>
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Row</th>
                        <th className="px-5 py-3">Name</th>
                        <th className="px-5 py-3">Email</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sheetResult.original_emails.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-5 py-8 text-center text-slate-500 text-xs">
                            No valid original emails found in this sheet.
                          </td>
                        </tr>
                      ) : (
                        paginateItems(sheetResult.original_emails, page, 10).items.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/70">
                            <td className="px-5 py-2.5 text-xs text-slate-500">#{item.row}</td>
                            <td className="px-5 py-2.5 text-slate-800">{item.name || "—"}</td>
                            <td className="px-5 py-2.5 font-medium text-slate-900">{item.email}</td>
                            <td className="px-5 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  item.already_saved
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {item.already_saved ? "Verified (Already Saved)" : "Verified New"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  <Pagination
                    totalItems={sheetResult.original_emails.length}
                    currentPage={page}
                    onPageChange={setPage}
                    pageSize={10}
                  />
                </>
              )}

              {activeListTab === "duplicates" && (
                <>
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Row</th>
                        <th className="px-5 py-3">Email</th>
                        <th className="px-5 py-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sheetResult.duplicate_records.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-5 py-8 text-center text-slate-500 text-xs">
                            No duplicate emails found in this sheet.
                          </td>
                        </tr>
                      ) : (
                        paginateItems(sheetResult.duplicate_records, page, 10).items.map((rec, idx) => (
                          <tr key={idx}>
                            <td className="px-5 py-2.5 text-xs text-slate-500">#{rec.row}</td>
                            <td className="px-5 py-2.5 text-slate-800">{rec.email || "—"}</td>
                            <td className="px-5 py-2.5 text-xs text-amber-700">{rec.reason}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  <Pagination
                    totalItems={sheetResult.duplicate_records.length}
                    currentPage={page}
                    onPageChange={setPage}
                    pageSize={10}
                  />
                </>
              )}

              {activeListTab === "fake" && (
                <>
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Row</th>
                        <th className="px-5 py-3">Email</th>
                        <th className="px-5 py-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sheetResult.fake_records.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-5 py-8 text-center text-slate-500 text-xs">
                            No fake or invalid emails found in this sheet.
                          </td>
                        </tr>
                      ) : (
                        paginateItems(sheetResult.fake_records, page, 10).items.map((rec, idx) => (
                          <tr key={idx}>
                            <td className="px-5 py-2.5 text-xs text-slate-500">#{rec.row}</td>
                            <td className="px-5 py-2.5 text-slate-800">{rec.email || "empty"}</td>
                            <td className="px-5 py-2.5 text-xs text-rose-700">{rec.reason}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  <Pagination
                    totalItems={sheetResult.fake_records.length}
                    currentPage={page}
                    onPageChange={setPage}
                    pageSize={10}
                  />
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
