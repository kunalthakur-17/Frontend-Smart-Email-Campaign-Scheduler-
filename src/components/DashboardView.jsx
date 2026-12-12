import { useEffect, useMemo, useRef, useState } from "react";
import {
  Mail,
  Send,
  Clock,
  AlertTriangle,
  BarChart2,
  Settings as SettingsIcon,
  Users,
  UploadCloud,
  Bold,
  Italic,
  Underline,
  Link2,
  List,
  ListOrdered,
  PieChart,
  MoreVertical,
  ArrowRight,
  Check,
  Plus,
  Paperclip,
  X,
  Download,
  Calendar,
} from "lucide-react";
import { api } from "../api/client";
import { formatCompletedAgo, formatStartsIn } from "../utils/dateUtils";
import Pagination, { paginateItems } from "./Pagination";

const DELAY_OPTIONS = [
  { label: "10 seconds", value: 10 },
  { label: "30 seconds", value: 30 },
  { label: "1 minute", value: 60 },
  { label: "2 minutes", value: 120 },
  { label: "3 minutes", value: 180 },
  { label: "5 minutes", value: 300 },
  { label: "10 minutes", value: 600 },
  { label: "15 minutes", value: 900 },
];

const STATUS_PILL = {
  running: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  completed: "bg-blue-50 text-blue-700 border border-blue-200",
  paused: "bg-slate-100 text-slate-700 border border-slate-200",
  draft: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  cancelled: "bg-rose-50 text-rose-700 border border-rose-200",
};

function formatDateTime(iso) {
  if (!iso) return "Not started";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }) +
    " • " +
    d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function buildAnalyticsSeries(campaigns, daysCount) {
  const days = [];
  const today = new Date();
  for (let i = daysCount - 1; i >= 0; i--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    const key = dt.toISOString().slice(0, 10);
    const label = dt.toLocaleDateString(undefined, { weekday: "short" });
    days.push({ key, label, sent: 0, failed: 0, pending: 0 });
  }
  const byKey = Object.fromEntries(days.map((d) => [d.key, d]));

  for (const camp of campaigns) {
    const rawDate = camp.started_at || camp.created_at;
    const key = rawDate ? new Date(rawDate).toISOString().slice(0, 10) : days[days.length - 1].key;
    const bucket = byKey[key];
    if (bucket) {
      bucket.sent += camp.stats?.sent || 0;
      bucket.failed += (camp.stats?.failed || 0) + (camp.stats?.bounced || 0);
      bucket.pending += (camp.stats?.pending || 0) + (camp.stats?.queued || 0);
    }
  }
  return days;
}

function CampaignAnalyticsChart({ campaigns }) {
  const [rangeDays, setRangeDays] = useState(7);
  const series = useMemo(() => buildAnalyticsSeries(campaigns, rangeDays), [campaigns, rangeDays]);

  const maxVal = Math.max(
    10,
    ...series.flatMap((d) => [d.sent, d.failed, d.pending])
  );
  const width = 340;
  const height = 155;
  const padL = 30;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toPoints = (key) =>
    series
      .map((d, idx) => {
        const x = padL + (series.length <= 1 ? 0 : (idx / (series.length - 1)) * plotW);
        const y = padT + plotH - (d[key] / maxVal) * plotH;
        return { x, y, val: d[key], label: d.label };
      });

  const sentPts = toPoints("sent");
  const failedPts = toPoints("failed");
  const pendingPts = toPoints("pending");

  const toPolyline = (pts) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  const ticks = [0, Math.round(maxVal * 0.33), Math.round(maxVal * 0.66), maxVal];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <PieChart className="w-4 h-4 text-blue-600" />
          <span>Campaign Analytics</span>
        </div>
        <select
          value={rangeDays}
          onChange={(e) => setRangeDays(Number(e.target.value))}
          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 outline-none"
        >
          <option value={7}>Last 7 Days</option>
          <option value={14}>Last 14 Days</option>
        </select>
      </div>

      <div className="flex items-center justify-center gap-5 text-xs text-slate-600 mb-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Sent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Failed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Pending
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        {ticks.map((tick, i) => {
          const y = padT + plotH - (tick / maxVal) * plotH;
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[9px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <polyline
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={toPolyline(sentPts)}
        />
        <polyline
          fill="none"
          stroke="#ef4444"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={toPolyline(failedPts)}
        />
        <polyline
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={toPolyline(pendingPts)}
        />

        {sentPts.map((p, i) => (
          <circle key={`s-${i}`} cx={p.x} cy={p.y} r="3" fill="#2563eb" stroke="#fff" strokeWidth="1" />
        ))}
        {failedPts.map((p, i) => (
          <circle key={`f-${i}`} cx={p.x} cy={p.y} r="2.5" fill="#ef4444" stroke="#fff" strokeWidth="1" />
        ))}
        {pendingPts.map((p, i) => (
          <circle key={`p-${i}`} cx={p.x} cy={p.y} r="2.5" fill="#f59e0b" stroke="#fff" strokeWidth="1" />
        ))}

        {sentPts.map((p, i) => (
          <text
            key={`lbl-${i}`}
            x={p.x}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-500 text-[9px]"
          >
            {series.length <= 7 || i % 2 === 0 ? p.label : ""}
          </text>
        ))}
      </svg>
    </div>
  );
}

export default function DashboardView({
  user,
  campaigns,
  contacts,
  groups,
  senders = [],
  draftTemplate,
  onClearDraftTemplate,
  onNavigate,
  onRefresh,
  onOpenCampaignLogs,
}) {
  const defaultSender = senders.find((s) => s.is_default) || senders[0];

  const [step, setStep] = useState(1);
  const [name, setName] = useState("Job Opportunity Campaign");
  const [senderProfileId, setSenderProfileId] = useState(
    defaultSender ? String(defaultSender.id) : ""
  );
  const [senderEmail, setSenderEmail] = useState(
    defaultSender?.sender_email || user?.email || ""
  );
  const [senderName, setSenderName] = useState(
    defaultSender?.sender_name || user?.name || ""
  );
  const [subject, setSubject] = useState("Exciting Software Developer Opportunity!");
  const [bodyContent, setBodyContent] = useState(
    "Hello {{name}},\n\nWe have an exciting software developer opportunity.\n\nRegards,\nHiring Team"
  );
  const [minDelay, setMinDelay] = useState(30);
  const [maxDelay, setMaxDelay] = useState(300);
  const [groupId, setGroupId] = useState("");
  const [sendDate, setSendDate] = useState("");
  const [startTime, setStartTime] = useState("");

  const [showTestBox, setShowTestBox] = useState(false);
  const [testRecipient, setTestRecipient] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [dragOver, setDragOver] = useState(false);
  const [uploadingContacts, setUploadingContacts] = useState(false);
  const [uploadReport, setUploadReport] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [recipientsPage, setRecipientsPage] = useState(1);
  const [recentPage, setRecentPage] = useState(1);

  const textareaRef = useRef(null);
  const wizardRef = useRef(null);

  useEffect(() => {
    if (!senderProfileId && defaultSender) {
      setSenderProfileId(String(defaultSender.id));
      setSenderEmail(defaultSender.sender_email);
      setSenderName(defaultSender.sender_name);
    }
  }, [defaultSender, senderProfileId]);

  useEffect(() => {
    if (draftTemplate) {
      setName(draftTemplate.campaignName || draftTemplate.name);
      setSubject(draftTemplate.subject);
      setBodyContent(draftTemplate.bodyText);
      setAttachments(draftTemplate.attachments || []);
      setStep(1);
      onClearDraftTemplate?.();
    }
  }, [draftTemplate, onClearDraftTemplate]);

  const totals = useMemo(
    () =>
      campaigns.reduce(
        (acc, c) => {
          acc.sent += c.stats?.sent || 0;
          acc.pending += (c.stats?.pending || 0) + (c.stats?.queued || 0);
          acc.failed += (c.stats?.failed || 0) + (c.stats?.bounced || 0);
          return acc;
        },
        { sent: 0, pending: 0, failed: 0 }
      ),
    [campaigns]
  );

  const eligibleRecipients = useMemo(
    () =>
      contacts.filter((c) => {
        const inGroup = !groupId || c.group_ids.includes(Number(groupId));
        return inGroup && c.consent_status;
      }),
    [contacts, groupId]
  );

  const firstSampleName = eligibleRecipients[0]?.name || "Rahul";
  const previewText = useMemo(() => {
    return bodyContent
      .replace(/\{\{\s*name\s*\}\}/gi, firstSampleName)
      .replace(/\{\{\s*email\s*\}\}/gi, eligibleRecipients[0]?.email || "rahul@example.com");
  }, [bodyContent, firstSampleName, eligibleRecipients]);

  const toHtmlPayload = (text) => {
    if (/<[a-z][\s\S]*>/i.test(text)) return text;
    return text
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/\n/g, "<br/>")}</p>`)
      .join("");
  };

  function wrapSelection(before, after = before) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? bodyContent.length;
    const end = el.selectionEnd ?? bodyContent.length;
    const selected = bodyContent.slice(start, end) || "text";
    const next =
      bodyContent.slice(0, start) + before + selected + after + bodyContent.slice(end);
    setBodyContent(next);
  }

  function insertSnippet(snippet) {
    const el = textareaRef.current;
    if (!el) {
      setBodyContent((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? bodyContent.length;
    const end = el.selectionEnd ?? bodyContent.length;
    setBodyContent(bodyContent.slice(0, start) + snippet + bodyContent.slice(end));
  }

  function handleSelectSenderProfile(val) {
    setSenderProfileId(val);
    if (!val) return;
    const picked = senders.find((s) => String(s.id) === val);
    if (picked) {
      setSenderEmail(picked.sender_email);
      setSenderName(picked.sender_name);
    }
  }

  async function handleFileUpload(file) {
    if (!file) return;
    setFeedback({ type: "", text: "" });
    setUploadingContacts(true);
    setBusy(true);
    try {
      const report = await api.importContacts(
        file,
        groupId ? Number(groupId) : null,
        true
      );
      setUploadReport(report);
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setUploadingContacts(false);
      setBusy(false);
    }
  }

  async function handleAttachmentUpload(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setUploadingAttachment(true);
    setFeedback({ type: "", text: "" });
    try {
      const uploaded = await api.uploadAttachments(files);
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setUploadingAttachment(false);
    }
  }

  async function handleRemoveAttachment(id) {
    try {
      await api.deleteAttachment(id);
      setAttachments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function handleSendTest() {
    if (!testRecipient.trim()) {
      setFeedback({ type: "error", text: "Enter a target email for the test send." });
      return;
    }
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await api.sendTestEmail({
        to_email: testRecipient.trim(),
        sender_profile_id: senderProfileId ? Number(senderProfileId) : null,
        sender_email: senderEmail.trim() || null,
        sender_name: senderName.trim() || null,
        subject,
        body_html: toHtmlPayload(bodyContent),
        sample_name: firstSampleName,
        attachment_ids: attachments.map((a) => a.id),
      });
      setFeedback({
        type: "success",
        text: `Test email sent via ${res.provider} (${res.provider_message_id})`,
      });
      setShowTestBox(false);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  function getScheduledStartIso() {
    if (!sendDate) return null;
    const timePart = startTime || "09:00";
    const localDt = new Date(`${sendDate}T${timePart}:00`);
    if (Number.isNaN(localDt.getTime())) return null;
    return localDt.toISOString();
  }

  async function handleSaveOrLaunch(autoStart) {
    setFeedback({ type: "", text: "" });
    if (!senderEmail.trim()) {
      setFeedback({ type: "error", text: "Please provide a sender email." });
      return;
    }
    if (Number(maxDelay) < Number(minDelay)) {
      setFeedback({ type: "error", text: "Maximum delay must be >= Minimum delay." });
      return;
    }
    const scheduledIso = getScheduledStartIso();
    setBusy(true);
    try {
      const created = await api.createCampaign({
        name: name.trim(),
        group_id: groupId ? Number(groupId) : null,
        sender_profile_id: senderProfileId ? Number(senderProfileId) : null,
        sender_email: senderEmail.trim(),
        sender_name: senderName.trim(),
        subject: subject.trim(),
        body_html: toHtmlPayload(bodyContent),
        min_delay_seconds: Number(minDelay),
        max_delay_seconds: Number(maxDelay),
        scheduled_start_at: scheduledIso,
        attachment_ids: attachments.map((a) => a.id),
      });
      if (autoStart) {
        await api.startCampaign(created.id);
        setFeedback({
          type: "success",
          text: scheduledIso
            ? `Campaign "${created.name}" scheduled to start automatically on ${new Date(scheduledIso).toLocaleString()}!`
            : `Campaign "${created.name}" launched with random intervals (${minDelay}s–${maxDelay}s)!`,
        });
      } else {
        setFeedback({
          type: "success",
          text: `Campaign "${created.name}" saved as draft.`,
        });
      }
      setAttachments([]);
      setSendDate("");
      setStartTime("");
      setStep(1);
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRowAction(fn, id) {
    setOpenMenuId(null);
    setFeedback({ type: "", text: "" });
    try {
      await fn(id);
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  const firstName = (user?.name || "there").split(/\s+/)[0];
  const steps = [
    { id: 1, label: "Compose" },
    { id: 2, label: "Recipients" },
    { id: 3, label: "Schedule" },
    { id: 4, label: "Review" },
  ];

  const nextStepButtonLabel =
    step === 1
      ? "Next: Recipients"
      : step === 2
        ? "Next: Schedule"
        : step === 3
          ? "Next: Review"
          : "Launch Campaign";

  return (
    <div className="space-y-6">
      {/* Top Greeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Welcome back, {firstName}!
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-slate-500">
            <span>Manage your email campaigns and let us handle the rest.</span>
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-blue-400 cursor-pointer"
            >
              <span>Sender:</span>
              <strong className="text-blue-600">{senderEmail || "Not configured"}</strong>
              <span className="text-slate-400">· Change</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStep(1);
            wizardRef.current?.scrollIntoView({ behavior: "smooth" });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-blue-600/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Campaign
        </button>
      </div>

      {feedback.text && (
        <div
          className={`px-4 py-3 rounded-xl border text-sm ${
            feedback.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Campaigns</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">
              {campaigns.length.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Send className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Emails Sent</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">
              {totals.sent.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Pending</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">
              {totals.pending.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Failed</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">
              {totals.failed.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Create New Campaign Wizard + Campaign Settings & Upload Contacts */}
      <div ref={wizardRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Create New Campaign (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2 font-semibold text-slate-900 text-base">
                <BarChart2 className="w-4 h-4 text-blue-600" />
                <span>Create New Campaign</span>
              </div>
              {senders.length > 0 && (
                <select
                  value={senderProfileId}
                  onChange={(e) => handleSelectSenderProfile(e.target.value)}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700"
                  title="Switch sender email"
                >
                  <option value="">Custom Sender</option>
                  {senders.map((s) => (
                    <option key={s.id} value={s.id}>
                      From: {s.sender_email}
                      {s.is_default ? " (Default)" : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* 4-Step Progress Bar */}
            <div className="flex items-center justify-between mb-6 px-2">
              {steps.map((s, idx) => {
                const isActive = step === s.id;
                const isDone = step > s.id;
                return (
                  <div key={s.id} className="flex items-center flex-1 last:flex-none">
                    <button
                      type="button"
                      onClick={() => setStep(s.id)}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center transition ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : isDone
                              ? "bg-emerald-500 text-white"
                              : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : s.id}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isActive ? "text-slate-900" : "text-slate-400"
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                    {idx < steps.length - 1 && (
                      <div className="flex-1 h-px bg-slate-200 mx-3" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Step 1: Compose */}
            {step === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Campaign Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Content
                    </label>
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-2.5 py-1.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => wrapSelection("<b>", "</b>")}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-700 cursor-pointer"
                          title="Bold"
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapSelection("<i>", "</i>")}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-700 cursor-pointer"
                          title="Italic"
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapSelection("<u>", "</u>")}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-700 cursor-pointer"
                          title="Underline"
                        >
                          <Underline className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('<a href="https://example.com">Link</a>')}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-700 cursor-pointer"
                          title="Insert Link"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet("\n- Item 1\n- Item 2")}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-700 cursor-pointer"
                          title="Bullet List"
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet("\n1. Step 1\n2. Step 2")}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-700 cursor-pointer"
                          title="Numbered List"
                        >
                          <ListOrdered className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet("{{name}}")}
                          className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          + {"{{name}}"}
                        </button>
                        <label
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          title="Attach Resume / PDF / Files"
                        >
                          <Paperclip className="w-3 h-3" />
                          {uploadingAttachment ? "Uploading..." : "Attach"}
                          <input
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              handleAttachmentUpload(e.target.files);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      <textarea
                        ref={textareaRef}
                        rows={5}
                        value={bodyContent}
                        onChange={(e) => setBodyContent(e.target.value)}
                        className="w-full p-3 text-sm text-slate-800 outline-none resize-none"
                      />
                    </div>
                  </div>

                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {attachments.map((att) => (
                        <span
                          key={att.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-medium text-blue-800"
                        >
                          <Paperclip className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-44">{att.filename}</span>
                          <span className="text-blue-500">({formatFileSize(att.file_size)})</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveAttachment(att.id)}
                            className="text-blue-500 hover:text-rose-600 cursor-pointer"
                            title="Remove attachment"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTestBox((v) => !v)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 text-blue-600" />
                      Send Test Email
                    </button>

                    <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer">
                      <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                      {uploadingAttachment ? "Uploading..." : "Attach Files"}
                      <input
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          handleAttachmentUpload(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {showTestBox && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="email"
                        value={testRecipient}
                        onChange={(e) => setTestRecipient(e.target.value)}
                        placeholder="recipient@example.com"
                        className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleSendTest}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        {busy ? "Sending..." : "Send"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Preview Panel */}
                <div className="md:col-span-5 bg-slate-50/70 border border-slate-200 rounded-xl p-4 flex flex-col">
                  <div className="text-xs font-bold text-slate-800 mb-2">Preview</div>
                  <div className="text-[11px] text-slate-500 mb-3 pb-2 border-b border-slate-200 space-y-0.5">
                    <div className="truncate">
                      <strong>From:</strong> {senderEmail || "not set"}
                    </div>
                    <div className="truncate">
                      <strong>Subject:</strong> {subject.replace(/\{\{\s*name\s*\}\}/gi, firstSampleName)}
                    </div>
                    {attachments.length > 0 && (
                      <div className="truncate text-blue-700">
                        <strong>Attachments:</strong>{" "}
                        {attachments.map((a) => a.filename).join(", ")}
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed flex-1">
                    {previewText}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Recipients */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Recipient Group
                    </label>
                    <select
                      value={groupId}
                      onChange={(e) => setGroupId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    >
                      <option value="">All Consenting Contacts</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.member_count})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Sender Email (Editable)
                    </label>
                    <input
                      type="email"
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-sm font-semibold text-slate-800 mb-2">
                    Eligible Consenting Recipients ({eligibleRecipients.length})
                  </div>
                  {eligibleRecipients.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No consenting contacts found. Upload a CSV using the Upload Contacts card on
                      the right or add contacts in the Contacts tab.
                    </p>
                  ) : (
                    <>
                      <div className="divide-y divide-slate-200/70 text-xs">
                        {paginateItems(eligibleRecipients, recipientsPage, 10).items.map((c) => (
                          <div key={c.id} className="py-1.5 flex justify-between">
                            <span className="font-medium text-slate-800">{c.name || "—"}</span>
                            <span className="text-slate-500">{c.email}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 -mx-4 -mb-4">
                        <Pagination
                          totalItems={eligibleRecipients.length}
                          currentPage={recipientsPage}
                          onPageChange={setRecipientsPage}
                          pageSize={10}
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Next: Schedule →
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Schedule */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 text-xs text-slate-700">
                  The backend generates a random waiting interval between{" "}
                  <strong>{minDelay}s</strong> and <strong>{maxDelay}s</strong> between each
                  consecutive recipient and stores every send timestamp in PostgreSQL.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Minimum Delay (seconds)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={86400}
                      value={minDelay}
                      onChange={(e) => setMinDelay(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Maximum Delay (seconds)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={86400}
                      value={maxDelay}
                      onChange={(e) => setMaxDelay(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="text-xs text-slate-600">
                  Estimated total campaign duration for {eligibleRecipients.length} recipient(s):{" "}
                  <strong>
                    ~
                    {Math.round(
                      ((eligibleRecipients.length * ((Number(minDelay) + Number(maxDelay)) / 2)) /
                        60) *
                        10
                    ) / 10}{" "}
                    minutes
                  </strong>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Next: Review →
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Review */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div>
                    <span className="text-slate-500">Campaign Name</span>
                    <div className="font-semibold text-slate-900 mt-0.5">{name}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Sender Email</span>
                    <div className="font-semibold text-slate-900 mt-0.5">{senderEmail}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Recipients</span>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {eligibleRecipients.length} consenting contact(s)
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Random Delay Range</span>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {minDelay}s – {maxDelay}s
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Scheduled Send Date & Start Time</span>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {sendDate
                        ? `${sendDate} at ${startTime || "09:00"} (auto-starts at that time)`
                        : "Start Immediately"}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Subject</span>
                    <div className="font-semibold text-slate-900 mt-0.5">{subject}</div>
                  </div>
                  {attachments.length > 0 && (
                    <div className="col-span-2">
                      <span className="text-slate-500">Attachments</span>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {attachments.map((a) => `${a.filename} (${formatFileSize(a.file_size)})`).join(", ")}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Back
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveOrLaunch(false)}
                      className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="button"
                      disabled={busy || eligibleRecipients.length === 0}
                      onClick={() => handleSaveOrLaunch(true)}
                      className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      {busy ? "Launching..." : "Start Campaign"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Column: Campaign Settings + Upload Contacts (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Campaign Settings */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <SettingsIcon className="w-4 h-4 text-blue-600" />
              <span>Campaign Settings</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <label className="text-slate-600 font-medium">Minimum Delay</label>
                <div className="flex items-center gap-2 w-44">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <select
                    value={minDelay}
                    onChange={(e) => setMinDelay(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-medium outline-none"
                  >
                    {DELAY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="text-slate-600 font-medium">Maximum Delay</label>
                <div className="flex items-center gap-2 w-44">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <select
                    value={maxDelay}
                    onChange={(e) => setMaxDelay(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-medium outline-none"
                  >
                    {DELAY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="text-slate-600 font-medium">Recipient Group</label>
                <div className="flex items-center gap-2 w-44">
                  <Users className="w-4 h-4 text-blue-500 shrink-0" />
                  <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-medium outline-none"
                  >
                    <option value="">All Contacts</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.member_count})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Schedule Send Day & Time</span>
                  {(sendDate || startTime) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSendDate("");
                        setStartTime("");
                      }}
                      className="text-[11px] text-blue-600 hover:underline cursor-pointer"
                    >
                      Send Now
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="text-slate-500">Send Date</label>
                  <div className="flex items-center gap-2 w-44">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="date"
                      value={sendDate}
                      onChange={(e) => {
                        setSendDate(e.target.value);
                        if (e.target.value && !startTime) setStartTime("09:00");
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-medium outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="text-slate-500">Start Time</label>
                  <div className="flex items-center gap-2 w-44">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-medium outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  {sendDate
                    ? `Emails will start sending automatically on ${sendDate} at ${startTime || "09:00"}.`
                    : "Leave date blank to start sending immediately."}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || (step === 4 && eligibleRecipients.length === 0)}
              onClick={() => {
                if (step < 4) setStep(step + 1);
                else handleSaveOrLaunch(true);
              }}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <span>{nextStepButtonLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Upload Contacts */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <UploadCloud className="w-4 h-4 text-blue-600" />
              <span>Upload Contacts</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploadingContacts) setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (uploadingContacts) return;
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFileUpload(dropped);
              }}
              className={`border-2 border-dashed rounded-xl p-5 text-center transition ${
                uploadingContacts
                  ? "border-blue-400 bg-blue-50/70"
                  : dragOver
                    ? "border-blue-500 bg-blue-50/70"
                    : "border-slate-200 bg-slate-50/40"
              }`}
            >
              {uploadingContacts ? (
                <div className="py-3 flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-semibold text-blue-700">
                    Uploading & cleaning duplicates / fake emails...
                  </p>
                  <p className="text-[11px] text-slate-500">Please wait until completed</p>
                </div>
              ) : (
                <>
                  <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-2">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-medium text-slate-700">
                    Drag & drop your CSV file here
                  </p>
                  <p className="text-[11px] text-slate-400 my-1">or</p>
                  <label className="inline-block px-3.5 py-1.5 bg-white border border-slate-200 hover:border-blue-400 rounded-lg text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer">
                    Choose File
                    <input
                      type="file"
                      accept=".csv,.xlsx"
                      disabled={uploadingContacts}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Supported format: CSV, XLSX
                  </p>
                </>
              )}
            </div>

            {uploadReport && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 space-y-1">
                <div>
                  Imported <strong>{uploadReport.imported_count}</strong> · Duplicates removed:{" "}
                  <strong>{uploadReport.duplicate_count}</strong> · Fake/Invalid removed:{" "}
                  <strong>{uploadReport.invalid_count}</strong>
                </div>
                {uploadReport.invalid_records?.length > 0 && (
                  <div className="text-rose-700 max-h-20 overflow-y-auto space-y-0.5 pt-1 border-t border-emerald-200/70">
                    {uploadReport.invalid_records.slice(0, 5).map((rec, i) => (
                      <div key={i} className="truncate">
                        Row {rec.row} ({rec.email || "empty"}): {rec.reason}
                      </div>
                    ))}
                    {uploadReport.invalid_records.length > 5 && (
                      <div>+{uploadReport.invalid_records.length - 5} more removed</div>
                    )}
                  </div>
                )}
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      api
                        .downloadCleanContacts("csv", groupId ? Number(groupId) : null)
                        .catch((err) => setFeedback({ type: "error", text: err.message }))
                    }
                    className="py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      api
                        .downloadCleanContacts("xlsx", groupId ? Number(groupId) : null)
                        .catch((err) => setFeedback({ type: "error", text: err.message }))
                    }
                    className="py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download XLSX
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Campaigns + Campaign Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Campaigns (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <BarChart2 className="w-4 h-4 text-blue-600" />
              <span>Recent Campaigns</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("campaigns")}
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {campaigns.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No campaigns yet. Use <strong>Create New Campaign</strong> above to launch your
              first scheduled campaign.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Recipients</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Started At</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginateItems(campaigns, recentPage, 10).items.map((camp) => (
                    <tr key={camp.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-medium text-slate-900">{camp.name}</td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {camp.stats?.total_recipients || 0}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            STATUS_PILL[camp.status] || STATUS_PILL.draft
                          }`}
                        >
                          {camp.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        <div>
                          {formatDateTime(
                            camp.scheduled_start_at || camp.started_at || camp.created_at
                          )}
                        </div>
                        {camp.completed_at ? (
                          <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                            {formatCompletedAgo(camp.completed_at)}
                          </div>
                        ) : (
                          formatStartsIn(camp.scheduled_start_at) && (
                            <div className="text-[11px] font-semibold text-blue-600 mt-0.5">
                              {formatStartsIn(camp.scheduled_start_at)}
                            </div>
                          )
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId(openMenuId === camp.id ? null : camp.id)
                          }
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openMenuId === camp.id && (
                          <div className="absolute right-6 top-10 z-20 w-36 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs text-left">
                            {camp.status === "draft" && (
                              <button
                                onClick={() => handleRowAction(api.startCampaign, camp.id)}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 text-blue-600 font-medium text-left cursor-pointer"
                              >
                                Start
                              </button>
                            )}
                            {camp.status === "running" && (
                              <button
                                onClick={() => handleRowAction(api.pauseCampaign, camp.id)}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 text-amber-600 font-medium text-left cursor-pointer"
                              >
                                Pause
                              </button>
                            )}
                            {camp.status === "paused" && (
                              <button
                                onClick={() => handleRowAction(api.resumeCampaign, camp.id)}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 text-emerald-600 font-medium text-left cursor-pointer"
                              >
                                Resume
                              </button>
                            )}
                            {["draft", "running", "paused"].includes(camp.status) && (
                              <button
                                onClick={() => handleRowAction(api.cancelCampaign, camp.id)}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 text-rose-600 font-medium text-left cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenCampaignLogs?.(camp.id);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 text-left cursor-pointer"
                            >
                              View Logs
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                totalItems={campaigns.length}
                currentPage={recentPage}
                onPageChange={setRecentPage}
                pageSize={10}
              />
            </div>
          )}
        </div>

        {/* Campaign Analytics Chart (4 cols) */}
        <div className="lg:col-span-4">
          <CampaignAnalyticsChart campaigns={campaigns} />
        </div>
      </div>
    </div>
  );
}
