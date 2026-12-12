import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  XCircle,
  FileText,
  Trash2,
  RefreshCw,
  Mail,
  Paperclip,
  Pencil,
  Save,
  Upload,
  X,
  Calendar,
} from "lucide-react";
import { api } from "../api/client";
import { formatCompletedAgo, formatStartsIn } from "../utils/dateUtils";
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

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function htmlToEditableText(html) {
  if (!html) return "";
  const withoutSimple = html
    .replace(/<\/?p[^>]*>/gi, "")
    .replace(/<br\s*\/?>/gi, "")
    .trim();
  const hasOtherTags = /<[a-z][\s\S]*>/i.test(withoutSimple);
  if (hasOtherTags) return html;

  return html
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/^<p[^>]*>/i, "")
    .replace(/<\/p>$/i, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function toHtmlPayload(text) {
  if (/<[a-z][\s\S]*>/i.test(text)) return text;
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

function htmlToReadablePreview(html) {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<\/li>\s*<li[^>]*>/gi, "\n• ")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/?(p|div|ul|ol|li|strong|b|em|i|u|h[1-6]|span)[^>]*>/gi, "")
    .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function toLocalDateAndTime(isoString) {
  if (!isoString) return { date: "", time: "" };
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return { date: "", time: "" };
  const pad = (n) => String(n).padStart(2, "0");
  return {
    date: `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`,
    time: `${pad(dt.getHours())}:${pad(dt.getMinutes())}`,
  };
}

export default function CampaignsView({
  campaigns,
  groups = [],
  senders = [],
  onRefresh,
}) {
  const [selectedCampaignId, setSelectedCampaignId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [campaignsPage, setCampaignsPage] = useState(1);
  const [logsPage, setLogsPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Per-campaign preview & editor state
  const [expandedEmailId, setExpandedEmailId] = useState(null);
  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editGroupId, setEditGroupId] = useState("");
  const [editSendDate, setEditSendDate] = useState("");
  const [editStartTime, setEditStartTime] = useState("");
  const [editSenderProfileId, setEditSenderProfileId] = useState("");
  const [editSenderName, setEditSenderName] = useState("");
  const [editSenderEmail, setEditSenderEmail] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editMinDelay, setEditMinDelay] = useState(30);
  const [editMaxDelay, setEditMaxDelay] = useState(300);
  const [editAttachments, setEditAttachments] = useState([]);
  const [uploadingAttForId, setUploadingAttForId] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const editBodyRef = useRef(null);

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

  async function runAction(actionFn, id, successMsg = "") {
    setError("");
    setNotice("");
    try {
      await actionFn(id);
      if (successMsg) setNotice(successMsg);
      await onRefresh();
      if (selectedCampaignId === id) {
        await loadLogs(id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function startEditing(camp) {
    const { date, time } = toLocalDateAndTime(camp.scheduled_start_at);
    setEditingCampaignId(camp.id);
    setExpandedEmailId(camp.id);
    setEditName(camp.name || "");
    setEditGroupId(camp.group_id ? String(camp.group_id) : "");
    setEditSendDate(date);
    setEditStartTime(time);
    setEditSenderProfileId(camp.sender_profile_id ? String(camp.sender_profile_id) : "");
    setEditSenderName(camp.sender_name || "");
    setEditSenderEmail(camp.sender_email || "");
    setEditSubject(camp.subject || "");
    setEditBody(htmlToEditableText(camp.body_html || ""));
    setEditMinDelay(camp.min_delay_seconds ?? 30);
    setEditMaxDelay(camp.max_delay_seconds ?? 300);
    setEditAttachments(camp.attachments ? [...camp.attachments] : []);
    setError("");
    setNotice("");
  }

  async function handleAttachmentUpload(camp, fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setError("");
    setNotice("");
    setUploadingAttForId(camp.id);
    try {
      const uploaded = await api.uploadAttachments(files);
      if (editingCampaignId === camp.id) {
        setEditAttachments((prev) => [...prev, ...uploaded]);
        setNotice(`Uploaded ${uploaded.length} file(s). Click Save Changes to apply.`);
      } else {
        const nextIds = [
          ...(camp.attachments || []).map((a) => a.id),
          ...uploaded.map((a) => a.id),
        ];
        await api.updateCampaign(camp.id, { attachment_ids: nextIds });
        setExpandedEmailId(camp.id);
        setNotice(
          `Added ${uploaded.length} attachment(s) to "${camp.name}". Click Restart Campaign or Retry Unsent to send with the new file.`
        );
        await onRefresh();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingAttForId(null);
    }
  }

  async function handleRemoveAttachment(camp, attachmentId) {
    setError("");
    setNotice("");
    if (editingCampaignId === camp.id) {
      setEditAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      return;
    }
    try {
      const nextIds = (camp.attachments || [])
        .filter((a) => a.id !== attachmentId)
        .map((a) => a.id);
      await api.updateCampaign(camp.id, { attachment_ids: nextIds });
      setNotice("Attachment removed from campaign.");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  function buildScheduledStartIso() {
    if (!editSendDate) return null;
    const timePart = editStartTime || "09:00";
    const localDt = new Date(`${editSendDate}T${timePart}:00`);
    if (Number.isNaN(localDt.getTime())) return null;
    return localDt.toISOString();
  }

  async function handleSaveEdit(camp, { afterSave = "none" } = {}) {
    if (!editSubject.trim() || !editBody.trim()) {
      setError("Subject and email content cannot be empty.");
      return;
    }
    if (!editSenderEmail.trim()) {
      setError("Sender email is required.");
      return;
    }
    if (Number(editMaxDelay) < Number(editMinDelay)) {
      setError("Maximum delay must be >= Minimum delay.");
      return;
    }
    setError("");
    setNotice("");
    setSavingEdit(true);
    try {
      await api.updateCampaign(camp.id, {
        name: editName.trim() || camp.name,
        group_id: editGroupId ? Number(editGroupId) : null,
        scheduled_start_at: buildScheduledStartIso(),
        sender_profile_id: editSenderProfileId ? Number(editSenderProfileId) : null,
        sender_name: editSenderName.trim(),
        sender_email: editSenderEmail.trim(),
        subject: editSubject.trim(),
        body_html: toHtmlPayload(editBody),
        min_delay_seconds: Number(editMinDelay),
        max_delay_seconds: Number(editMaxDelay),
        attachment_ids: editAttachments.map((a) => a.id),
      });

      if (afterSave === "restart") {
        await api.restartCampaign(camp.id, "all");
        setNotice("Campaign updated and restarted!");
      } else if (afterSave === "start") {
        await api.startCampaign(camp.id);
        setNotice("Campaign updated and started!");
      } else {
        setNotice(
          `Saved changes to "${editName.trim() || camp.name}". Click Restart Campaign or Start to send with your updates.`
        );
      }

      setEditingCampaignId(null);
      await onRefresh();
      if (selectedCampaignId === camp.id) {
        await loadLogs(camp.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  function insertMergeTag(snippet) {
    const el = editBodyRef.current;
    if (!el) {
      setEditBody((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? editBody.length;
    const end = el.selectionEnd ?? editBody.length;
    setEditBody(editBody.slice(0, start) + snippet + editBody.slice(end));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Campaigns & Schedule Logs</h2>
          <p className="text-sm text-slate-500">
            Inspect email content, edit sending dates, contact groups, and attachments, or restart
            completed campaigns.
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

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {notice}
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
              const retryableCount =
                (stats.failed || 0) +
                (stats.bounced || 0) +
                (stats.cancelled || 0) +
                (stats.pending || 0);
              const isEmailOpen = expandedEmailId === camp.id;
              const isEditing = editingCampaignId === camp.id;
              const canEdit = camp.status !== "running";
              const completedAgo = formatCompletedAgo(camp.completed_at);
              const startsIn = !camp.completed_at ? formatStartsIn(camp.scheduled_start_at) : "";

              return (
                <div
                  key={camp.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-lg font-bold text-slate-900">{camp.name}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            STATUS_STYLE[camp.status] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {camp.status}
                        </span>
                        {completedAgo && (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                            {completedAgo}
                          </span>
                        )}
                        {startsIn && (
                          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
                            {startsIn}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium">
                          <Paperclip className="w-3 h-3" />
                          {camp.attachments?.length || 0} attachment
                          {(camp.attachments?.length || 0) === 1 ? "" : "s"}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5">{camp.subject}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        From: {camp.sender_email} · Group: {camp.group_name || "All Contacts"} ·
                        Interval: {camp.min_delay_seconds}s–{camp.max_delay_seconds}s
                        {camp.scheduled_start_at
                          ? ` · Send Date: ${new Date(camp.scheduled_start_at).toLocaleString()}${startsIn ? ` (${startsIn})` : ""}`
                          : ""}
                        {camp.completed_at
                          ? ` · Completed: ${new Date(camp.completed_at).toLocaleString()}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {camp.status === "draft" && (
                        <button
                          onClick={() =>
                            runAction(api.startCampaign, camp.id, "Campaign started.")
                          }
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" /> Start
                        </button>
                      )}
                      {camp.status === "running" && (
                        <button
                          onClick={() =>
                            runAction(api.pauseCampaign, camp.id, "Campaign paused.")
                          }
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </button>
                      )}
                      {camp.status === "paused" && (
                        <button
                          onClick={() =>
                            runAction(api.resumeCampaign, camp.id, "Campaign resumed.")
                          }
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Resume
                        </button>
                      )}
                      {["draft", "running", "paused"].includes(camp.status) && (
                        <button
                          onClick={() =>
                            runAction(api.cancelCampaign, camp.id, "Campaign cancelled.")
                          }
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                      {["completed", "cancelled"].includes(camp.status) && retryableCount > 0 && (
                        <button
                          onClick={() =>
                            runAction(
                              (id) => api.restartCampaign(id, "retry_unsuccessful"),
                              camp.id,
                              "Retrying unsent/failed emails for this campaign."
                            )
                          }
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retry Unsent ({retryableCount})
                        </button>
                      )}
                      {["completed", "cancelled", "paused"].includes(camp.status) && (
                        <button
                          onClick={() =>
                            runAction(
                              (id) => api.restartCampaign(id, "all"),
                              camp.id,
                              "Campaign restarted with a fresh schedule!"
                            )
                          }
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restart
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (isEmailOpen && !isEditing) {
                            setExpandedEmailId(null);
                          } else {
                            setExpandedEmailId(camp.id);
                          }
                        }}
                        className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {isEmailOpen ? "Hide Email" : "View Email"}
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingCampaignId(null);
                            } else {
                              startEditing(camp);
                            }
                          }}
                          className="px-3 py-1.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          {isEditing ? "Close Edit" : "Edit"}
                        </button>
                      )}
                      <button
                        onClick={() => loadLogs(camp.id)}
                        className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> View Logs
                      </button>
                      {canEdit && (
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

                  {/* Email Content & Attachments Viewer / Editor */}
                  {isEmailOpen && (
                    <div className="border border-slate-200 rounded-xl bg-slate-50/60 p-4 space-y-4">
                      {!isEditing ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Email Content &amp; Attachments
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {canEdit ? (
                                <>
                                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-400 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer">
                                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                                    {uploadingAttForId === camp.id
                                      ? "Uploading..."
                                      : "+ Add Attachment"}
                                    <input
                                      type="file"
                                      multiple
                                      disabled={uploadingAttForId === camp.id}
                                      onChange={(e) => {
                                        handleAttachmentUpload(camp, e.target.files);
                                        e.target.value = "";
                                      }}
                                      className="hidden"
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => startEditing(camp)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Edit Email, Date &amp; Group
                                  </button>
                                </>
                              ) : (
                                <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                  Pause campaign to edit email, group, date, or attachments
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="bg-white rounded-lg border border-slate-200 p-3.5 space-y-2">
                            <div className="text-xs text-slate-500">
                              Subject:{" "}
                              <strong className="text-slate-900">{camp.subject}</strong>
                            </div>
                            <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed border-t border-slate-100 pt-2">
                              {htmlToReadablePreview(camp.body_html)}
                            </pre>
                          </div>

                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5 flex items-center gap-1.5">
                              <Paperclip className="w-3.5 h-3.5" />
                              Attachments ({camp.attachments?.length || 0})
                            </div>
                            {camp.attachments?.length ? (
                              <div className="flex flex-wrap gap-2">
                                {camp.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    <span>{att.filename}</span>
                                    <span className="text-blue-500">
                                      ({formatFileSize(att.file_size)})
                                    </span>
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment(camp, att.id)}
                                        className="text-blue-500 hover:text-rose-600 cursor-pointer"
                                        title="Remove attachment"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500">
                                No attachments attached. Click <strong>+ Add Attachment</strong>{" "}
                                above if you forgot a resume or file.
                              </p>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                              Edit Campaign Details, Date, Group &amp; Attachments
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Campaign Name
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Campaign Email Group
                              </label>
                              <select
                                value={editGroupId}
                                onChange={(e) => setEditGroupId(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">All Consented Contacts</option>
                                {groups.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.name} ({g.member_count})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Campaign Sending Date & Time */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end bg-white p-3 rounded-lg border border-slate-200">
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1 flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                                Campaign Sending Date
                              </label>
                              <input
                                type="date"
                                value={editSendDate}
                                onChange={(e) => setEditSendDate(e.target.value)}
                                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Start Time
                              </label>
                              <input
                                type="time"
                                value={editStartTime}
                                onChange={(e) => setEditStartTime(e.target.value)}
                                disabled={!editSendDate}
                                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm outline-none disabled:bg-slate-100"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              {editSendDate ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditSendDate("");
                                    setEditStartTime("");
                                  }}
                                  className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                                >
                                  Clear Date (Send Immediately)
                                </button>
                              ) : (
                                <span className="text-xs text-slate-500">
                                  No future date set — sends immediately on Start/Restart
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Sender Profile
                              </label>
                              <select
                                value={editSenderProfileId}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditSenderProfileId(val);
                                  const picked = senders.find((s) => String(s.id) === val);
                                  if (picked) {
                                    setEditSenderEmail(picked.sender_email);
                                    setEditSenderName(picked.sender_name);
                                  }
                                }}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none"
                              >
                                <option value="">Custom sender below</option>
                                {senders.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.label} ({s.sender_email})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Sender Name
                              </label>
                              <input
                                type="text"
                                value={editSenderName}
                                onChange={(e) => setEditSenderName(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Sender Email
                              </label>
                              <input
                                type="email"
                                value={editSenderEmail}
                                onChange={(e) => setEditSenderEmail(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">
                              Subject
                            </label>
                            <input
                              type="text"
                              value={editSubject}
                              onChange={(e) => setEditSubject(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-xs font-medium text-slate-600">
                                Email Content
                              </label>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => insertMergeTag("{{name}}")}
                                  className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded hover:bg-blue-100 cursor-pointer"
                                >
                                  + {"{{name}}"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => insertMergeTag("{{email}}")}
                                  className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded hover:bg-blue-100 cursor-pointer"
                                >
                                  + {"{{email}}"}
                                </button>
                              </div>
                            </div>
                            <textarea
                              ref={editBodyRef}
                              rows={5}
                              value={editBody}
                              onChange={(e) => setEditBody(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 font-sans"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3 max-w-md">
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Min Delay (seconds)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={86400}
                                value={editMinDelay}
                                onChange={(e) => setEditMinDelay(Number(e.target.value))}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-600 mb-1">
                                Max Delay (seconds)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={86400}
                                value={editMaxDelay}
                                onChange={(e) => setEditMaxDelay(Number(e.target.value))}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <span className="text-xs font-medium text-slate-600">
                                Attachments ({editAttachments.length})
                              </span>
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-400 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer">
                                <Upload className="w-3.5 h-3.5 text-blue-600" />
                                {uploadingAttForId === camp.id ? "Uploading..." : "Upload File"}
                                <input
                                  type="file"
                                  multiple
                                  disabled={uploadingAttForId === camp.id}
                                  onChange={(e) => {
                                    handleAttachmentUpload(camp, e.target.files);
                                    e.target.value = "";
                                  }}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            {editAttachments.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {editAttachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    <span>{att.filename}</span>
                                    <span className="text-blue-500">
                                      ({formatFileSize(att.file_size)})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveAttachment(camp, att.id)}
                                      className="text-blue-500 hover:text-rose-600 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-400">No attachments selected.</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                            <button
                              type="button"
                              disabled={savingEdit || uploadingAttForId === camp.id}
                              onClick={() => handleSaveEdit(camp, { afterSave: "none" })}
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              {savingEdit ? "Saving..." : "Save Changes"}
                            </button>

                            {camp.status === "draft" && (
                              <button
                                type="button"
                                disabled={savingEdit || uploadingAttForId === camp.id}
                                onClick={() => handleSaveEdit(camp, { afterSave: "start" })}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5" />
                                Save &amp; Start Campaign
                              </button>
                            )}

                            {["completed", "cancelled", "paused"].includes(camp.status) && (
                              <button
                                type="button"
                                disabled={savingEdit || uploadingAttForId === camp.id}
                                onClick={() => handleSaveEdit(camp, { afterSave: "restart" })}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Save &amp; Restart Campaign
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => setEditingCampaignId(null)}
                              className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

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
              Recipient Schedule &amp; Delivery Logs (Campaign #{selectedCampaignId})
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
                      <td className="px-5 py-3 text-xs max-w-xs truncate">
                        {log.error ? (
                          <span className="text-rose-600">{log.error}</span>
                        ) : (
                          <span className="font-mono text-slate-500">
                            {log.provider_message_id || "—"}
                          </span>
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
