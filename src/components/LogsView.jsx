import { useEffect, useMemo, useState } from "react";
import { ClipboardList, RefreshCw, Search } from "lucide-react";
import { api } from "../api/client";
import Pagination, { paginateItems } from "./Pagination";

const LOG_STYLE = {
  sent: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  pending: "bg-slate-100 text-slate-700 border border-slate-200",
  queued: "bg-blue-50 text-blue-700 border border-blue-200",
  failed: "bg-rose-50 text-rose-700 border border-rose-200",
  bounced: "bg-orange-50 text-orange-700 border border-orange-200",
  cancelled: "bg-slate-100 text-slate-500 border border-slate-200",
  skipped_unsubscribed: "bg-amber-50 text-amber-800 border border-amber-200",
};

function formatDelay(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem ? `${mins}m ${rem}s` : `${mins}m`;
}

export default function LogsView({ campaigns, initialCampaignId = null, onRefresh }) {
  const [selectedCampaignId, setSelectedCampaignId] = useState(
    initialCampaignId ? String(initialCampaignId) : campaigns[0] ? String(campaigns[0].id) : ""
  );
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialCampaignId) {
      setSelectedCampaignId(String(initialCampaignId));
    } else if (!selectedCampaignId && campaigns[0]) {
      setSelectedCampaignId(String(campaigns[0].id));
    }
  }, [initialCampaignId, campaigns, selectedCampaignId]);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => String(c.id) === selectedCampaignId) || null,
    [campaigns, selectedCampaignId]
  );

  async function fetchLogs(cid) {
    if (!cid) {
      setLogs([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.getCampaignLogs(Number(cid));
      setLogs(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLogs(selectedCampaignId);
  }, [selectedCampaignId]);

  useEffect(() => {
    if (selectedCampaign?.status !== "running") return;
    const timer = setInterval(() => {
      api.getCampaignLogs(selectedCampaign.id).then(setLogs).catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [selectedCampaign]);

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesStatus =
        statusFilter === "all" || log.scheduled_status === statusFilter;
      const matchesSearch =
        !term ||
        log.recipient_email.toLowerCase().includes(term) ||
        (log.recipient_name || "").toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [logs, search, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [selectedCampaignId, search, statusFilter]);

  const { items: pagedLogs, safePage } = paginateItems(filteredLogs, page, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Delivery &amp; Schedule Logs</h2>
          <p className="text-sm text-slate-500">
            Inspect random intervals, scheduled send times, and delivery outcomes per recipient.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            fetchLogs(selectedCampaignId);
            onRefresh?.();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-medium text-slate-700 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center gap-3">
        <select
          value={selectedCampaignId}
          onChange={(e) => setSelectedCampaignId(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50 min-w-56"
        >
          {campaigns.length === 0 ? (
            <option value="">No campaigns yet</option>
          ) : (
            campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.status})
              </option>
            ))
          )}
        </select>

        <div className="relative flex-1 min-w-48">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by recipient name or email..."
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50"
        >
          <option value="all">All Statuses</option>
          <option value="sent">Sent</option>
          <option value="pending">Pending</option>
          <option value="queued">Queued</option>
          <option value="failed">Failed</option>
          <option value="bounced">Bounced</option>
          <option value="cancelled">Cancelled</option>
          <option value="skipped_unsubscribed">Unsubscribed</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading campaign logs...</div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            <ClipboardList className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">No log entries found</p>
            <p className="text-xs mt-1">
              Start a campaign to generate scheduled sending intervals and delivery records.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Recipient</th>
                  <th className="px-4 py-3">Random Interval</th>
                  <th className="px-4 py-3">Scheduled At</th>
                  <th className="px-4 py-3">Sent At</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Provider ID / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedLogs.map((log) => (
                  <tr key={log.scheduled_email_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">
                        {log.recipient_name || "—"}
                      </div>
                      <div className="text-xs text-slate-500">{log.recipient_email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      +{formatDelay(log.delay_seconds)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {new Date(log.scheduled_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {log.sent_at ? new Date(log.sent_at).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          LOG_STYLE[log.scheduled_status] || LOG_STYLE.pending
                        }`}
                      >
                        {log.scheduled_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs max-w-xs truncate">
                      {log.error ? (
                        <span className="text-rose-600">{log.error}</span>
                      ) : (
                        <span className="font-mono text-slate-600">
                          {log.provider_message_id || "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              totalItems={filteredLogs.length}
              currentPage={safePage}
              onPageChange={setPage}
              pageSize={10}
            />
          </div>
        )}
      </div>
    </div>
  );
}
