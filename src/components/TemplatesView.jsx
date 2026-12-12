import { useState } from "react";
import { FileText, ArrowRight, Plus, Trash2 } from "lucide-react";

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

function loadCustomTemplates() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function TemplatesView({ onUseTemplate }) {
  const [customTemplates, setCustomTemplates] = useState(loadCustomTemplates);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");

  function saveTemplates(next) {
    setCustomTemplates(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function handleCreateTemplate(e) {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !bodyText.trim()) return;
    const item = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      category: "Custom",
      subject: subject.trim(),
      bodyText: bodyText.trim(),
      custom: true,
    };
    saveTemplates([item, ...customTemplates]);
    setName("");
    setSubject("");
    setBodyText("");
    setShowNew(false);
  }

  const allTemplates = [...customTemplates, ...BUILTIN_TEMPLATES];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Email Templates</h2>
          <p className="text-sm text-slate-500">
            Save reusable templates with <code className="font-mono">{"{{name}}"}</code>{" "}
            personalization and load them into the campaign wizard in one click.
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

      {showNew && (
        <form
          onSubmit={handleCreateTemplate}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 max-w-2xl"
        >
          <h3 className="font-semibold text-slate-900">Create Custom Template</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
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
        {allTemplates.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">{tpl.name}</h3>
                    <span className="text-[11px] text-slate-400">{tpl.category}</span>
                  </div>
                </div>
                {tpl.custom && (
                  <button
                    type="button"
                    onClick={() =>
                      saveTemplates(customTemplates.filter((item) => item.id !== tpl.id))
                    }
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Delete custom template"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1.5">
                <div className="font-semibold text-slate-800 truncate">
                  Subject: {tpl.subject}
                </div>
                <div className="whitespace-pre-wrap text-slate-600 line-clamp-4">
                  {tpl.bodyText}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUseTemplate(tpl)}
              className="w-full py-2 px-4 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>Use Template in Campaign</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
