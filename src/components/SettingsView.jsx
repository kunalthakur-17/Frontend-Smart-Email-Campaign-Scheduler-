import { useState } from "react";
import {
  KeyRound,
  Send,
  Plus,
  Star,
  Trash2,
  Edit3,
  MailCheck,
} from "lucide-react";
import { api } from "../api/client";

const EMPTY_FORM = {
  label: "Primary Sender",
  sender_name: "",
  sender_email: "",
  provider: "gmail_smtp",
  smtp_host: "smtp.gmail.com",
  smtp_port: 587,
  smtp_user: "",
  smtp_password: "",
  api_key: "",
  is_default: true,
};

export default function SettingsView({ user, senders = [], providerStatus, onRefresh }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    sender_name: user?.name || "",
    sender_email: user?.email || "",
    smtp_user: user?.email || "",
  });
  const [saving, setSaving] = useState(false);
  const [formFeedback, setFormFeedback] = useState({ type: "", text: "" });

  const [toEmail, setToEmail] = useState(user?.email || "");
  const [testSenderId, setTestSenderId] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [testError, setTestError] = useState("");

  function startEdit(profile) {
    setEditingId(profile.id);
    setForm({
      label: profile.label,
      sender_name: profile.sender_name,
      sender_email: profile.sender_email,
      provider: profile.provider,
      smtp_host: profile.smtp_host || "smtp.gmail.com",
      smtp_port: profile.smtp_port || 587,
      smtp_user: profile.smtp_user || profile.sender_email,
      smtp_password: "",
      api_key: "",
      is_default: profile.is_default,
    });
    setFormFeedback({ type: "", text: "" });
  }

  function resetForm() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      label: senders.length > 0 ? "Additional Sender" : "Primary Sender",
      sender_name: user?.name || "",
      sender_email: "",
      smtp_user: "",
      is_default: senders.length === 0,
    });
  }

  async function handleSaveSender(e) {
    e.preventDefault();
    setFormFeedback({ type: "", text: "" });
    setSaving(true);
    try {
      const payload = {
        label: form.label,
        sender_name: form.sender_name,
        sender_email: form.sender_email,
        provider: form.provider,
        smtp_host: form.smtp_host,
        smtp_port: Number(form.smtp_port) || 587,
        smtp_user: form.smtp_user || form.sender_email,
        is_default: form.is_default,
      };
      if (form.smtp_password.trim()) {
        payload.smtp_password = form.smtp_password.trim();
      }
      if (form.api_key.trim()) {
        payload.api_key = form.api_key.trim();
      }

      if (editingId) {
        await api.updateSender(editingId, payload);
        setFormFeedback({ type: "success", text: "Sender email updated successfully." });
      } else {
        await api.createSender(payload);
        setFormFeedback({ type: "success", text: "Sender profile saved." });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setFormFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickTest(e) {
    e.preventDefault();
    setSending(true);
    setResult(null);
    setTestError("");
    try {
      const res = await api.sendTestEmail({
        to_email: toEmail,
        sender_profile_id: testSenderId ? Number(testSenderId) : null,
        subject: "Smart Email Scheduler - Sender Test",
        body_html:
          "<p>Hello {{name}},</p><p>Your sender email configuration is working!</p>",
        sample_name: user?.name || "There",
      });
      setResult(res);
      await onRefresh();
    } catch (err) {
      setTestError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Sender Emails & Provider Settings</h2>
        <p className="text-sm text-slate-500">
          Add, edit, or switch your sender email anytime without editing server files.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Saved Sender Profiles */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <MailCheck className="w-4 h-4 text-indigo-600" />
                Saved Sender Emails
              </h3>
              <button
                type="button"
                onClick={resetForm}
                className="text-xs px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>

            {senders.length === 0 ? (
              <p className="text-xs text-slate-500">
                No sender profiles saved yet. Add one on the right to customize your sender email.
              </p>
            ) : (
              <div className="space-y-2.5">
                {senders.map((profile) => (
                  <div
                    key={profile.id}
                    className={`p-3.5 rounded-lg border text-sm ${
                      profile.is_default
                        ? "border-indigo-300 bg-indigo-50/40"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 truncate">
                            {profile.label}
                          </span>
                          {profile.is_default && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-700 truncate mt-0.5">
                          {profile.sender_name
                            ? `${profile.sender_name} <${profile.sender_email}>`
                            : profile.sender_email}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Provider: <strong>{profile.provider}</strong>
                          {profile.provider === "gmail_smtp" &&
                            (profile.has_smtp_password
                              ? " · App Password saved"
                              : " · Uses .env or add password")}
                          {(profile.provider === "resend" || profile.provider === "brevo") &&
                            (profile.has_api_key ? " · API Key saved" : " · Uses .env or add key")}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!profile.is_default && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.setDefaultSender(profile.id);
                              await onRefresh();
                            }}
                            title="Set as default sender"
                            className="p-1.5 rounded hover:bg-amber-50 text-slate-400 hover:text-amber-600 cursor-pointer"
                          >
                            <Star className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(profile)}
                          title="Edit sender"
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-indigo-600 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteSender(profile.id);
                            if (editingId === profile.id) resetForm();
                            await onRefresh();
                          }}
                          title="Delete sender"
                          className="p-1.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Add / Edit Sender Form */}
        <form
          onSubmit={handleSaveSender}
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <h3 className="font-semibold text-slate-900">
            {editingId ? "Edit Sender Email" : "Add / Change Sender Email"}
          </h3>

          {formFeedback.text && (
            <div
              className={`p-3 rounded-lg border text-sm ${
                formFeedback.type === "error"
                  ? "bg-rose-50 border-rose-200 text-rose-700"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}
            >
              {formFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Profile Label
              </label>
              <input
                type="text"
                required
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                placeholder="e.g. Work Email / Personal Gmail"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Delivery Provider
              </label>
              <select
                value={form.provider}
                onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="gmail_smtp">Gmail / Custom SMTP</option>
                <option value="resend">Resend API</option>
                <option value="brevo">Brevo API</option>
                <option value="env_default">
                  Server .env Default ({providerStatus?.active_provider || "gmail_smtp"})
                </option>
                <option value="console">Console Mock (Local Dry Run)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Sender Email
              </label>
              <input
                type="email"
                required
                value={form.sender_email}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    sender_email: e.target.value,
                    smtp_user:
                      !f.smtp_user || f.smtp_user === f.sender_email
                        ? e.target.value
                        : f.smtp_user,
                  }))
                }
                placeholder="new-sender@gmail.com"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Sender Display Name
              </label>
              <input
                type="text"
                value={form.sender_name}
                onChange={(e) => setForm((f) => ({ ...f, sender_name: e.target.value }))}
                placeholder="Your Name or Company"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {form.provider === "gmail_smtp" && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-600 mb-1">SMTP Host</label>
                  <input
                    type="text"
                    value={form.smtp_host}
                    onChange={(e) => setForm((f) => ({ ...f, smtp_host: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">SMTP Port</label>
                  <input
                    type="number"
                    value={form.smtp_port}
                    onChange={(e) => setForm((f) => ({ ...f, smtp_port: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">SMTP Username</label>
                  <input
                    type="text"
                    value={form.smtp_user}
                    onChange={(e) => setForm((f) => ({ ...f, smtp_user: e.target.value }))}
                    placeholder="same as sender email"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Gmail App Password {editingId ? "(leave blank to keep existing)" : ""}
                  </label>
                  <input
                    type="password"
                    value={form.smtp_password}
                    onChange={(e) => setForm((f) => ({ ...f, smtp_password: e.target.value }))}
                    placeholder="16-character App Password"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {(form.provider === "resend" || form.provider === "brevo") && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <label className="block text-xs text-slate-600 mb-1">
                {form.provider === "resend" ? "Resend API Key" : "Brevo API Key"}{" "}
                {editingId ? "(leave blank to keep existing)" : ""}
              </label>
              <input
                type="password"
                value={form.api_key}
                onChange={(e) => setForm((f) => ({ ...f, api_key: e.target.value }))}
                placeholder={form.provider === "resend" ? "re_..." : "xkeysib-..."}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              />
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))}
              className="rounded border-slate-300"
            />
            Set as default sender email for new campaigns
          </label>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              {saving ? "Saving..." : editingId ? "Save Changes" : "Save Sender Email"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Quick Test Email */}
      <form
        onSubmit={handleQuickTest}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4"
      >
        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-indigo-600" />
          Verify Email Sending
        </h3>
        {testError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {testError}
          </div>
        )}
        {result && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
            Sent via <strong>{result.provider}</strong> (Message ID:{" "}
            <code className="font-mono text-xs">{result.provider_message_id}</code>)
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="email"
            required
            value={toEmail}
            onChange={(e) => setToEmail(e.target.value)}
            placeholder="Recipient email"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={testSenderId}
            onChange={(e) => setTestSenderId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="">Use Default Sender</option>
            {senders.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} ({s.sender_email})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {sending ? "Sending..." : "Send Test Email"}
          </button>
        </div>
      </form>
    </div>
  );
}
