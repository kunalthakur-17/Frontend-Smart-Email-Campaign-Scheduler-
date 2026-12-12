import { useRef, useState } from "react";
import {
  FileText,
  ArrowRight,
  Plus,
  Trash2,
  Pencil,
  Save,
  RotateCcw,
  Paperclip,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api/client";

const BUILTIN_TEMPLATES = [
  {
    id: "builtin-job",
    name: "Job Opportunity Campaign",
    category: "Hiring",
    subject: "Exciting Software Developer Opportunity!",
    bodyText:
      "Hello {{name}},\n\nWe have an exciting software developer opportunity available.\nIf you are interested, please reply to this email.\n\nRegards,\nHiring Team",
  },
  {
    id: "builtin-product",
    name: "Product Update",
    category: "Announcement",
    subject: "What's new this month, {{name}}",
    bodyText:
      "Hi {{name}},\n\nWe just shipped new automation features to help your team save time every week.\n\nBest regards,\nProduct Team",
  },
  {
    id: "builtin-newsletter",
    name: "Newsletter April",
    category: "Newsletter",
    subject: "April Digest — Top Stories & Updates",
    bodyText:
      "Hello {{name}},\n\nHere are the top highlights from this month curated for {{email}}.\n\nCheers,\nEditorial Team",
  },
  {
    id: "builtin-followup",
    name: "Quick Follow-Up",
    category: "Outreach",
    subject: "Following up, {{name}}",
    bodyText:
      "Hi {{name}},\n\nJust checking in to see if you had a chance to review my previous note.\n\nBest,\nTeam",
  },
];

const STORAGE_KEY = "mailflow_custom_templates";
const BUILTIN_OVERRIDES_KEY = "mailflow_builtin_template_overrides";

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function toHtmlPayload(text) {
  if (/<[a-z][\s\S]*>/i.test(text)) return text;
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function TemplatesView({
  campaigns = [],
  onRefresh,
  onUseTemplate,
}) {
  const [customTemplates, setCustomTemplates] = useState(() => loadJson(STORAGE_KEY, []));
  const [builtinOverrides, setBuiltinOverrides] = useState(() =>
    loadJson(BUILTIN_OVERRIDES_KEY, {})
  );
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Custom");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [newAttachments, setNewAttachments] = useState([]);

  // Edit state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editBodyText, setEditBodyText] = useState("");
  const [editAttachments, setEditAttachments] = useState([]);
  const [selectedCampaignIds, setSelectedCampaignIds] = useState([]);
  const [uploadingFor, setUploadingFor] = useState(null); // "new" | templateId | null
  const [savingEdit, setSavingEdit] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const editBodyRef = useRef(null);

  const editableCampaigns = campaigns.filter((c) =>
    ["draft", "paused", "running"].includes(c.status)
  );

  function saveTemplates(next) {
    setCustomTemplates(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function saveOverrides(next) {
    setBuiltinOverrides(next);
    localStorage.setItem(BUILTIN_OVERRIDES_KEY, JSON.stringify(next));
  }

  function updateTemplateAttachments(tpl, nextAttachments) {
    if (tpl.custom) {
      saveTemplates(
        customTemplates.map((item) =>
          item.id === tpl.id ? { ...item, attachments: nextAttachments } : item
        )
      );
    } else {
      const existingOverride = builtinOverrides[tpl.id] || {};
      saveOverrides({
        ...builtinOverrides,
        [tpl.id]: {
          name: existingOverride.name ?? tpl.name,
          category: existingOverride.category ?? tpl.category,
          subject: existingOverride.subject ?? tpl.subject,
          bodyText: existingOverride.bodyText ?? tpl.bodyText,
          attachments: nextAttachments,
        },
      });
    }
  }

  async function handleUploadAttachments(targetKey, fileList, tpl = null) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setError("");
    setNotice("");
    setUploadingFor(targetKey);
    try {
      const uploaded = await api.uploadAttachments(files);
      if (targetKey === "new") {
        setNewAttachments((prev) => [...prev, ...uploaded]);
      } else if (tpl && editingId === tpl.id) {
        setEditAttachments((prev) => [...prev, ...uploaded]);
      } else if (tpl) {
        const nextAttachments = [...(tpl.attachments || []), ...uploaded];
        updateTemplateAttachments(tpl, nextAttachments);
        setNotice(`Attached ${uploaded.length} file(s) to "${tpl.name}".`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingFor(null);
    }
  }

  function handleRemoveAttachment(targetKey, attachmentId, tpl = null) {
    if (targetKey === "new") {
      setNewAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      api.deleteAttachment(attachmentId).catch(() => {});
      return;
    }
    if (tpl && editingId === tpl.id) {
      setEditAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      return;
    }
    if (tpl) {
      const nextAttachments = (tpl.attachments || []).filter((a) => a.id !== attachmentId);
      updateTemplateAttachments(tpl, nextAttachments);
      api.deleteAttachment(attachmentId).catch(() => {});
      setNotice("Attachment removed from template.");
    }
  }

  function handleCreateTemplate(e) {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !bodyText.trim()) return;
    const item = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      category: category.trim() || "Custom",
      subject: subject.trim(),
      bodyText: bodyText.trim(),
      attachments: newAttachments,
      custom: true,
    };
    saveTemplates([item, ...customTemplates]);
    setName("");
    setCategory("Custom");
    setSubject("");
    setBodyText("");
    setNewAttachments([]);
    setShowNew(false);
    setNotice("Template created.");
  }

  function startEditing(tpl) {
    setError("");
    setNotice("");
    setEditingId(tpl.id);
    setEditName(tpl.name);
    setEditCategory(tpl.category || "Custom");
    setEditSubject(tpl.subject);
    setEditBodyText(tpl.bodyText);
    setEditAttachments(tpl.attachments ? [...tpl.attachments] : []);

    // Pre-select active/draft/paused campaigns whose name or subject matches this template
    const matchingIds = editableCampaigns
      .filter((c) => c.name === tpl.name || c.subject === tpl.subject)
      .map((c) => c.id);
    setSelectedCampaignIds(matchingIds);
  }

  function toggleCampaignSync(campaignId) {
    setSelectedCampaignIds((prev) =>
      prev.includes(campaignId)
        ? prev.filter((id) => id !== campaignId)
        : [...prev, campaignId]
    );
  }

  async function handleSaveEdit(e, tpl) {
    e.preventDefault();
    if (!editName.trim() || !editSubject.trim() || !editBodyText.trim()) return;
    setError("");
    setNotice("");
    setSavingEdit(true);

    try {
      const trimmedName = editName.trim();
      const trimmedCategory = editCategory.trim() || "Custom";
      const trimmedSubject = editSubject.trim();
      const trimmedBody = editBodyText.trim();

      if (tpl.custom) {
        const next = customTemplates.map((item) =>
          item.id === tpl.id
            ? {
                ...item,
                name: trimmedName,
                category: trimmedCategory,
                subject: trimmedSubject,
                bodyText: trimmedBody,
                attachments: editAttachments,
              }
            : item
        );
        saveTemplates(next);
      } else {
        saveOverrides({
          ...builtinOverrides,
          [tpl.id]: {
            name: trimmedName,
            category: trimmedCategory || tpl.category,
            subject: trimmedSubject,
            bodyText: trimmedBody,
            attachments: editAttachments,
          },
        });
      }

      // Sync updated subject, body & attachments to selected draft / paused / scheduled campaigns
      const htmlBody = toHtmlPayload(trimmedBody);
      const attachmentIds = editAttachments.map((a) => a.id);
      let syncedCount = 0;
      for (const cid of selectedCampaignIds) {
        const camp = campaigns.find((c) => c.id === cid);
        if (!camp) continue;
        if (camp.status === "running") {
          await api.pauseCampaign(camp.id);
          await api.updateCampaign(camp.id, {
            subject: trimmedSubject,
            body_html: htmlBody,
            attachment_ids: attachmentIds,
          });
          await api.resumeCampaign(camp.id);
          syncedCount += 1;
        } else if (["draft", "paused"].includes(camp.status)) {
          await api.updateCampaign(camp.id, {
            subject: trimmedSubject,
            body_html: htmlBody,
            attachment_ids: attachmentIds,
          });
          syncedCount += 1;
        }
      }

      if (syncedCount > 0 && onRefresh) {
        await onRefresh();
      }

      setEditingId(null);
      setNotice(
        syncedCount > 0
          ? `Template saved and applied to ${syncedCount} scheduled/draft campaign(s).`
          : "Template saved."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  function handleResetBuiltin(tplId) {
    const next = { ...builtinOverrides };
    delete next[tplId];
    saveOverrides(next);
    if (editingId === tplId) setEditingId(null);
  }

  function insertEditTag(tag) {
    const el = editBodyRef.current;
    if (!el) {
      setEditBodyText((prev) => `${prev}${tag}`);
      return;
    }
    const start = el.selectionStart ?? editBodyText.length;
    const end = el.selectionEnd ?? editBodyText.length;
    setEditBodyText(editBodyText.slice(0, start) + tag + editBodyText.slice(end));
  }

  const resolvedBuiltins = BUILTIN_TEMPLATES.map((tpl) => {
    const override = builtinOverrides[tpl.id];
    return override
      ? { ...tpl, ...override, overridden: true }
      : { ...tpl, attachments: [] };
  });

  const allTemplates = [
    ...customTemplates.map((t) => ({ ...t, attachments: t.attachments || [] })),
    ...resolvedBuiltins,
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Email Templates</h2>
          <p className="text-sm text-slate-500">
            Save, edit, and attach files to reusable templates with{" "}
            <code className="font-mono">{"{{name}}"}</code> personalization, and sync edits into
            pending or scheduled campaigns.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Template
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {notice}
        </div>
      )}

      {showNew && (
        <form
          onSubmit={handleCreateTemplate}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 max-w-2xl"
        >
          <h3 className="font-semibold text-slate-900">Create Custom Template</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Template name"
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category (e.g. Hiring)"
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (supports {{name}})"
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <textarea
            rows={5}
            required
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            placeholder="Hello {{name}}, ..."
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">
                Attachments ({newAttachments.length})
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                {uploadingFor === "new" ? "Uploading..." : "+ Add Attachment"}
                <input
                  type="file"
                  multiple
                  disabled={uploadingFor === "new"}
                  onChange={(e) => {
                    handleUploadAttachments("new", e.target.files);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
            </div>
            {newAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {newAttachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800"
                  >
                    <Paperclip className="w-3 h-3" />
                    <span>{att.filename}</span>
                    <span className="text-blue-500">({formatFileSize(att.file_size)})</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment("new", att.id)}
                      className="text-blue-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={uploadingFor === "new"}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Save Template
            </button>
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-4 py-2 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {allTemplates.map((tpl) => {
          const isEditing = editingId === tpl.id;
          return (
            <div
              key={tpl.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between space-y-4"
            >
              {isEditing ? (
                <form
                  onSubmit={(e) => handleSaveEdit(e, tpl)}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                      Edit Template
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Template Name
                      </label>
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Category
                      </label>
                      <input
                        type="text"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      required
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-500">
                        Email Body
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => insertEditTag("{{name}}")}
                          className="px-2 py-0.5 text-[11px] bg-blue-50 text-blue-700 rounded hover:bg-blue-100 cursor-pointer"
                        >
                          + {"{{name}}"}
                        </button>
                        <button
                          type="button"
                          onClick={() => insertEditTag("{{email}}")}
                          className="px-2 py-0.5 text-[11px] bg-blue-50 text-blue-700 rounded hover:bg-blue-100 cursor-pointer"
                        >
                          + {"{{email}}"}
                        </button>
                      </div>
                    </div>
                    <textarea
                      ref={editBodyRef}
                      rows={5}
                      required
                      value={editBodyText}
                      onChange={(e) => setEditBodyText(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {/* Attachments in Edit Template */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-600">
                        Attachments ({editAttachments.length})
                      </span>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-blue-600" />
                        {uploadingFor === tpl.id ? "Uploading..." : "+ Upload File"}
                        <input
                          type="file"
                          multiple
                          disabled={uploadingFor === tpl.id}
                          onChange={(e) => {
                            handleUploadAttachments(tpl.id, e.target.files, tpl);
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
                              onClick={() => handleRemoveAttachment(tpl.id, att.id, tpl)}
                              className="text-blue-500 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">No attachments on this template.</p>
                    )}
                  </div>

                  {editableCampaigns.length > 0 && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-700">
                        Also update pending/scheduled campaigns with this template:
                      </div>
                      <div className="max-h-28 overflow-y-auto space-y-1.5">
                        {editableCampaigns.map((camp) => (
                          <label
                            key={camp.id}
                            className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={selectedCampaignIds.includes(camp.id)}
                              onChange={() => toggleCampaignSync(camp.id)}
                              className="rounded border-slate-300"
                            />
                            <span className="truncate font-medium">{camp.name}</span>
                            <span className="text-[11px] text-slate-400 capitalize">
                              ({camp.status})
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingEdit || uploadingFor === tpl.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingEdit
                        ? "Saving..."
                        : selectedCampaignIds.length > 0
                          ? `Save & Update ${selectedCampaignIds.length} Campaign(s)`
                          : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => setEditingId(null)}
                      className="px-3.5 py-1.5 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-slate-900 text-sm">{tpl.name}</h3>
                          <span className="text-[11px] text-slate-400">
                            {tpl.category}
                            {tpl.overridden ? " · Edited" : ""}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <label
                          className="p-1.5 text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="Add attachment to template"
                        >
                          <Paperclip className="w-4 h-4" />
                          <input
                            type="file"
                            multiple
                            disabled={uploadingFor === tpl.id}
                            onChange={(e) => {
                              handleUploadAttachments(tpl.id, e.target.files, tpl);
                              e.target.value = "";
                            }}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => startEditing(tpl)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="Edit template"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {tpl.overridden && (
                          <button
                            type="button"
                            onClick={() => handleResetBuiltin(tpl.id)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 cursor-pointer"
                            title="Reset to default template"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                        {tpl.custom && (
                          <button
                            type="button"
                            onClick={() =>
                              saveTemplates(customTemplates.filter((item) => item.id !== tpl.id))
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete custom template"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1.5">
                      <div className="font-semibold text-slate-800 truncate">
                        Subject: {tpl.subject}
                      </div>
                      <div className="whitespace-pre-wrap text-slate-600 line-clamp-4">
                        {tpl.bodyText}
                      </div>
                    </div>

                    {tpl.attachments?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tpl.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-medium text-blue-800"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{att.filename}</span>
                            <span className="text-blue-500">
                              ({formatFileSize(att.file_size)})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(tpl.id, att.id, tpl)}
                              className="text-blue-500 hover:text-rose-600 cursor-pointer"
                              title="Remove attachment"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="w-full py-2 px-4 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <span>Use Template in Campaign</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
