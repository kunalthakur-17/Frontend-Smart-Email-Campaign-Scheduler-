import { useMemo, useState } from "react";
import {
  Building2,
  Search,
  MapPin,
  Globe,
  Mail,
  Download,
  FolderPlus,
  ExternalLink,
  CheckSquare,
  Square,
  Briefcase,
} from "lucide-react";
import { api } from "../api/client";
import Pagination, { paginateItems } from "./Pagination";

const POPULAR_CITIES = [
  "Bengaluru",
  "Pune",
  "Hyderabad",
  "Mumbai",
  "Gurugram",
  "Noida",
  "Chennai",
  "Austin",
];

export default function CompanyFinderView({ onRefresh, onNavigate }) {
  const [finderMode, setFinderMode] = useState("city"); // "city" | "websites"
  const [city, setCity] = useState("Bengaluru");
  const [keyword, setKeyword] = useState("software");
  const [limit, setLimit] = useState("all");
  const [websitesText, setWebsitesText] = useState("");
  const [hiringOnly, setHiringOnly] = useState(true);

  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedEmails, setSelectedEmails] = useState({});
  const [chosenEmailByRow, setChosenEmailByRow] = useState({});
  const [page, setPage] = useState(1);

  const [groupName, setGroupName] = useState("");
  const [error, setError] = useState("");
  const [saveInfo, setSaveInfo] = useState(null);

  function applyResultAndSelect(res, nextGroupName) {
    setResult(res);
    setPage(1);
    const initialSelected = {};
    const initialChosen = {};
    res.companies.forEach((comp, idx) => {
      const pool = hiringOnly
        ? comp.hiring_emails || []
        : comp.emails || [];
      if (pool.length > 0) {
        initialSelected[idx] = true;
        initialChosen[idx] = pool[0];
      }
    });
    setSelectedEmails(initialSelected);
    setChosenEmailByRow(initialChosen);
    setGroupName(nextGroupName);
  }

  async function handleCitySearch(e, overrideCity = null) {
    if (e) e.preventDefault();
    const targetCity = (overrideCity ?? city).trim();
    if (!targetCity) {
      setError("Please enter a city name.");
      return;
    }
    setCity(targetCity);
    setError("");
    setSaveInfo(null);
    setSearching(true);
    try {
      const res = await api.searchTechCompanies({
        city: targetCity,
        keyword: keyword.trim() || "software",
        limit: limit === "all" ? null : Number(limit),
        hiring_only: false, // fetch all and let hiringOnly toggle filter cleanly client-side
      });
      applyResultAndSelect(res, `${res.city} Hiring Emails`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  async function handleWebsiteScan(e) {
    e.preventDefault();
    const rawList = websitesText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawList.length === 0) {
      setError("Paste at least one company website or domain (e.g. zoho.com).");
      return;
    }
    setError("");
    setSaveInfo(null);
    setSearching(true);
    try {
      const res = await api.scanCompanyWebsites({
        websites: rawList.slice(0, 100),
        hiring_only: false,
      });
      applyResultAndSelect(res, "Scanned Company Hiring Emails");
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  function handleToggleHiringOnly(checked) {
    setHiringOnly(checked);
    setPage(1);
    if (!result?.companies) return;
    const nextSel = {};
    const nextChosen = {};
    result.companies.forEach((comp, idx) => {
      const pool = checked ? comp.hiring_emails || [] : comp.emails || [];
      if (pool.length > 0) {
        nextSel[idx] = true;
        nextChosen[idx] = pool[0];
      }
    });
    setSelectedEmails(nextSel);
    setChosenEmailByRow(nextChosen);
  }

  const displayCompanies = useMemo(() => {
    const raw = result?.companies || [];
    return raw.map((comp, originalIdx) => {
      const pool = hiringOnly ? comp.hiring_emails || [] : comp.emails || [];
      return {
        ...comp,
        _originalIdx: originalIdx,
        _visibleEmails: pool,
        _primaryVisible: pool[0] || null,
      };
    });
  }, [result, hiringOnly]);

  function getSelectedContactsList() {
    const list = [];
    const seen = new Set();
    displayCompanies.forEach((comp) => {
      const idx = comp._originalIdx;
      if (!selectedEmails[idx]) return;
      const chosen =
        (chosenEmailByRow[idx] && comp._visibleEmails.includes(chosenEmailByRow[idx])
          ? chosenEmailByRow[idx]
          : comp._primaryVisible) || null;
      if (!chosen || seen.has(chosen)) return;
      seen.add(chosen);
      list.push({
        name: comp.company_name,
        email: chosen,
      });
    });
    return list;
  }

  function toggleRow(idx) {
    setSelectedEmails((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  function toggleSelectAllWithEmails(selectAll) {
    const next = {};
    if (selectAll) {
      displayCompanies.forEach((comp) => {
        if (comp._primaryVisible) next[comp._originalIdx] = true;
      });
    }
    setSelectedEmails(next);
  }

  async function handleDownload(format) {
    const selected = getSelectedContactsList();
    if (selected.length === 0) {
      setError("Select at least one company with an email to download.");
      return;
    }
    setError("");
    try {
      await api.downloadCustomContacts(selected, format);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveToGroup(e) {
    e.preventDefault();
    const selected = getSelectedContactsList();
    if (selected.length === 0) {
      setError("Select at least one company with an email to save.");
      return;
    }
    if (!groupName.trim()) {
      setError("Enter a group name for these companies.");
      return;
    }
    setError("");
    setSaveInfo(null);
    setSaving(true);
    try {
      const res = await api.saveCleanContacts({
        group_name: groupName.trim(),
        consent_status: true,
        contacts: selected,
      });
      setSaveInfo(res);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const selectedCount = getSelectedContactsList().length;
  const visibleWithEmailCount = displayCompanies.filter((c) => c._primaryVisible).length;
  const { items: pagedCompanies, safePage } = paginateItems(displayCompanies, page, 10);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <Building2 className="w-6 h-6 text-blue-600" />
          Tech Company & Hiring Email Finder
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Find <code className="font-mono">careers@</code>,{" "}
          <code className="font-mono">hr@</code>, <code className="font-mono">jobs@</code>, and{" "}
          <code className="font-mono">talent@</code> emails by searching a city or scanning any
          list of company websites.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {searching && (
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm flex items-center gap-3">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin shrink-0" />
          <span>
            Scanning company homepages, <code className="font-mono">/careers</code>,{" "}
            <code className="font-mono">/jobs</code>, and <code className="font-mono">/contact</code>{" "}
            pages for public hiring emails (~15–20 seconds max)...
          </span>
        </div>
      )}

      {/* Mode Switcher + Search Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFinderMode("city")}
              className={`px-4 py-2 rounded-lg transition cursor-pointer ${
                finderMode === "city"
                  ? "bg-white text-blue-600 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Search by City
            </button>
            <button
              type="button"
              onClick={() => setFinderMode("websites")}
              className={`px-4 py-2 rounded-lg transition cursor-pointer ${
                finderMode === "websites"
                  ? "bg-white text-blue-600 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Scan Company Websites (Careers / HR)
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={hiringOnly}
              onChange={(e) => handleToggleHiringOnly(e.target.checked)}
              className="rounded border-emerald-400 text-emerald-600"
            />
            <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
            Hiring Emails Only (careers@ / hr@ / jobs@ / talent@)
          </label>
        </div>

        {finderMode === "city" ? (
          <form onSubmit={(e) => handleCitySearch(e)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  City Name
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru, Pune, Mumbai, Austin..."
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Tech Keyword
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="software, IT, AI, react..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Max Companies
                </label>
                <select
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
                >
                  <option value="all">Find All</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="200">200</option>
                </select>
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={searching}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  {searching ? "Finding..." : "Find"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500">Quick cities:</span>
              {POPULAR_CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={searching}
                  onClick={() => handleCitySearch(null, c)}
                  className={`px-2.5 py-1 rounded-full border cursor-pointer transition ${
                    city.toLowerCase() === c.toLowerCase()
                      ? "bg-blue-50 border-blue-300 text-blue-700 font-semibold"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </form>
        ) : (
          <form onSubmit={handleWebsiteScan} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-600 uppercase">
              Paste Company Websites or Domains (one per line, up to 100)
            </label>
            <textarea
              rows={5}
              value={websitesText}
              onChange={(e) => setWebsitesText(e.target.value)}
              placeholder={"zoho.com\nrazorpay.com\npostman.com\nfreshworks.com\nbrowserstack.com"}
              className="w-full p-3 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Scans each domain's homepage, <code className="font-mono">/careers</code>,{" "}
                <code className="font-mono">/jobs</code>, and <code className="font-mono">/contact</code>{" "}
                pages for public hiring emails.
              </span>
              <button
                type="submit"
                disabled={searching}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {searching ? "Scanning Websites..." : "Scan Websites for Hiring Emails"}
              </button>
            </div>
          </form>
        )}
      </div>

      {result && (
        <>
          {/* Summary + Save / Download Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Companies</div>
                  <div className="text-lg font-bold text-slate-900">{result.total_found}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50">
                  <div className="text-[11px] text-emerald-700">
                    {hiringOnly ? "Hiring Emails" : "With Email"}
                  </div>
                  <div className="text-lg font-bold text-emerald-700">
                    {visibleWithEmailCount}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-blue-50">
                  <div className="text-[11px] text-blue-700">Selected</div>
                  <div className="text-lg font-bold text-blue-700">{selectedCount}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={() => handleDownload("csv")}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download CSV
                </button>
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={() => handleDownload("xlsx")}
                  className="py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download XLSX
                </button>
              </div>
            </div>

            <form
              onSubmit={handleSaveToGroup}
              className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3"
            >
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-blue-600" />
                Save Selected Emails to a Group
              </h3>
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Group name (e.g. Bengaluru Hiring Emails)"
                  className="flex-1 min-w-52 px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={saving || selectedCount === 0}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {saving ? "Saving..." : `Save ${selectedCount} Email(s) to Group`}
                </button>
              </div>

              {saveInfo && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Saved <strong>{saveInfo.created_count}</strong> new contact(s) into group{" "}
                    <strong>"{saveInfo.group_name}"</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate?.("dashboard")}
                    className="font-semibold text-blue-700 underline cursor-pointer"
                  >
                    Create Campaign for Group →
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Results Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900">
                {result.city === "Custom Websites"
                  ? "Scanned Company Websites"
                  : `Tech Companies in ${result.city}`}
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => toggleSelectAllWithEmails(true)}
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Select all ({visibleWithEmailCount})
                </button>
                <button
                  type="button"
                  onClick={() => toggleSelectAllWithEmails(false)}
                  className="text-slate-500 hover:underline cursor-pointer"
                >
                  Clear selection
                </button>
              </div>
            </div>

            {displayCompanies.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No companies were returned. Try another city or paste company websites directly
                using <strong>Scan Company Websites</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-3 w-10">Pick</th>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">Website / Careers</th>
                      <th className="px-4 py-3">
                        {hiringOnly ? "Hiring Email(s)" : "Public Email(s)"}
                      </th>
                      <th className="px-4 py-3">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedCompanies.map((comp) => {
                      const idx = comp._originalIdx;
                      const hasEmail = Boolean(comp._primaryVisible);
                      const isChecked = Boolean(selectedEmails[idx]);
                      const chosen =
                        (chosenEmailByRow[idx] &&
                        comp._visibleEmails.includes(chosenEmailByRow[idx])
                          ? chosenEmailByRow[idx]
                          : comp._primaryVisible) || "";

                      return (
                        <tr key={`${comp.company_name}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              disabled={!hasEmail}
                              onClick={() => toggleRow(idx)}
                              className="text-blue-600 disabled:opacity-30 cursor-pointer"
                            >
                              {isChecked ? (
                                <CheckSquare className="w-4 h-4" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400" />
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {comp.company_name}
                          </td>
                          <td className="px-4 py-3 text-xs space-y-1">
                            {comp.website ? (
                              <a
                                href={comp.website}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 hover:underline max-w-48 truncate"
                              >
                                <Globe className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{comp.domain || comp.website}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                            {comp.careers_url && (
                              <div>
                                <a
                                  href={comp.careers_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline"
                                >
                                  <Briefcase className="w-3 h-3" />
                                  Careers page
                                </a>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {!hasEmail ? (
                              <span className="text-slate-400">
                                {hiringOnly && (comp.emails?.length || 0) > 0
                                  ? `No hiring@ email (uncheck filter for ${comp.emails[0]})`
                                  : "No public email listed"}
                              </span>
                            ) : comp._visibleEmails.length === 1 ? (
                              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                                <Mail className="w-3 h-3" />
                                {comp._visibleEmails[0]}
                              </span>
                            ) : (
                              <select
                                value={chosen}
                                onChange={(e) =>
                                  setChosenEmailByRow((prev) => ({
                                    ...prev,
                                    [idx]: e.target.value,
                                  }))
                                }
                                className="px-2.5 py-1 border border-emerald-200 bg-emerald-50 text-emerald-800 font-medium rounded-lg text-xs"
                              >
                                {comp._visibleEmails.map((addr) => (
                                  <option key={addr} value={addr}>
                                    {addr}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">{comp.source}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Pagination
                  totalItems={displayCompanies.length}
                  currentPage={safePage}
                  onPageChange={setPage}
                  pageSize={10}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
