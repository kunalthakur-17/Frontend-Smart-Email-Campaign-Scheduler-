import { useEffect, useState } from "react";
import { Play, Pause, RotateCcw, XCircle, FileText, Trash2, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import Pagination, { paginateItems } from "./Pagination";

const STATUS_STYLE = {
  draft: "bg-slate-100 text-slate-700",
  running: "bg-indigo-100 text-indigo-700",
  paused: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-rose-100 text-rose-700",
};

const LOG_STYLE = {
  sent: "bg-emerald-100 text-emerald-700",
  pending: "bg-slate-100 text-slate-700",
  queued: "bg-indigo-100 text-indigo-700",
  failed: "bg-rose-100 text-rose-700",
  bounced: "bg-orange-100 text-orange-800",
  cancelled: "bg-slate-200 text-slate-600",
  skipped_unsubscribed: "bg-amber-100 text-amber-800",
};

function formatDelay(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem ? `${mins}m ${rem}s` : `${mins}m`;
}

export default function CampaignsView({ campaigns, onRefresh }) {
  const [selectedCampaignId, setSelectedCampaignId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [campaignsPage, setCampaignsPage] = useState(1);
  const [logsPage, setLogsPage] = useState(1);
  const [error, setError] = useState("");

  async function loadLogs(campaignId) {
    setSelectedCampaignId(campaignId);
    setLogsPage(1);
    setLoadingLogs(true);
    try {
      const data = await api.getCampaignLogs(campaignId);
      setLogs(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingLogs(false);
    }
  }

  useEffect(() => {
    const hasRunning = campaigns.some((c) => c.status === "running");
    if (!hasRunning) return;
    const interval = setInterval(() => {
      onRefresh();
      if (selectedCampaignId) {
        api.getCampaignLogs(selectedCampaignId).then(setLogs).catch(() => {});
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [campaigns, selectedCampaignId, onRefresh]);

  async function runAction(actionFn, id) {
    setError("");
    try {
      await actionFn(id);
      await onRefresh();
      if (selectedCampaignId === id) {
        await loadLogs(id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Campaigns & Schedule Logs</h2>
          <p className="text-sm text-slate-500">
            Start, pause, resume, or cancel active campaigns and inspect exact random send times.
          </p>
        </div>
        <button
          onClick={() => {
            onRefresh();
            if (selectedCampaignId) loadLogs(selectedCampaignId);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {campaigns.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
            No campaigns found. Create one using the <strong>Create New Campaign</strong> wizard on
            the Dashboard.
          </div>
        ) : (
          <>
            {paginateItems(campaigns, campaignsPage, 10).items.map((camp) => {
            const stats = camp.stats || {};
            const total = stats.total_recipients || 0;
            const sent = stats.sent || 0;
            return (
              <div
                key={camp.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-lg font-bold text-slate-900">{camp.name}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          STATUS_STYLE[camp.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {camp.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-0.5">{camp.subject}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      From: {camp.sender_email} · Group: {camp.group_name || "All Contacts"} ·
                      Interval: {camp.min_delay_seconds}s–{camp.max_delay_seconds}s
                      {camp.scheduled_start_at
                        ? ` · Starts: ${new Date(camp.scheduled_start_at).toLocaleString()}`
                        : ""}
                      {camp.completed_at
                        ? ` · Completed: ${new Date(camp.completed_at).toLocaleString()}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {camp.status === "draft" && (
                      <button
                        onClick={() => runAction(api.startCampaign, camp.id)}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" /> Start
                      </button>
                    )}
                    {camp.status === "running" && (
                      <button
                        onClick={() => runAction(api.pauseCampaign, camp.id)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </button>
                    )}
                    {camp.status === "paused" && (
                      <button
                        onClick={() => runAction(api.resumeCampaign, camp.id)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Resume
                      </button>
                    )}
                    {["draft", "running", "paused"].includes(camp.status) && (
                      <button
                        onClick={() => runAction(api.cancelCampaign, camp.id)}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    )}
                    {["completed", "cancelled"].includes(camp.status) && (
                      <button
                        onClick={() =>
                          runAction((id) => api.restartCampaign(id, "all"), camp.id)
                        }
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restart
                      </button>
                    )}
                    <button
                      onClick={() => loadLogs(camp.id)}
                      className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> View Logs
                    </button>
                    {camp.status !== "running" && (
                      <button
                        onClick={() => runAction(api.deleteCampaign, camp.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete campaign"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs bg-slate-50 p-3 rounded-lg">
                  <div>
                    <span className="text-slate-500">Total:</span>{" "}
                    <strong>{total}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Sent:</span>{" "}
                    <strong className="text-emerald-700">{sent}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Pending:</span>{" "}
                    <strong className="text-indigo-700">
                      {(stats.pending || 0) + (stats.queued || 0)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Failed:</span>{" "}
                    <strong className="text-rose-700">{stats.failed || 0}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Bounced:</span>{" "}
                    <strong>{stats.bounced || 0}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Skipped:</span>{" "}
                    <strong>{stats.skipped_unsubscribed || 0}</strong>
                  </div>
                </div>
              </div>
            );
            })}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <Pagination
                totalItems={campaigns.length}
                currentPage={campaignsPage}
                onPageChange={setCampaignsPage}
                pageSize={10}
              />
            </div>
          </>
        )}
      </div>

      {selectedCampaignId && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              Recipient Schedule & Delivery Logs (Campaign #{selectedCampaignId})
            </h3>
            <button
              onClick={() => setSelectedCampaignId(null)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>
          {loadingLogs ? (
            <div className="p-6 text-sm text-slate-500">Loading logs...</div>
          ) : logs.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              No scheduled email logs yet. Start the campaign to generate the random schedule.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Recipient</th>
                    <th className="px-5 py-3">Random Interval</th>
                    <th className="px-5 py-3">Scheduled At</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Provider ID / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginateItems(logs, logsPage, 10).items.map((log) => (
                    <tr key={log.scheduled_email_id}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">
                          {log.recipient_name || "—"}
                        </div>
                        <div className="text-xs text-slate-500">{log.recipient_email}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-700 font-mono text-xs">
                        +{formatDelay(log.delay_seconds)}
                      </td>
                      <td className="px-5 py-3 text-slate-600 text-xs">
                        {new Date(log.scheduled_at).toLocaleString()}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            LOG_STYLE[log.scheduled_status] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {log.scheduled_status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600 max-w-xs truncate">
                        {log.error ? (
                          <span className="text-rose-600">{log.error}</span>
                        ) : (
                          <span className="font-mono">{log.provider_message_id || "—"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                totalItems={logs.length}
                currentPage={logsPage}
                onPageChange={setLogsPage}
                pageSize={10}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
