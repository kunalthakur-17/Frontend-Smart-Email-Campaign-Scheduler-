import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  Send,
  FileText,
  ClipboardList,
  Settings,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "contacts", label: "Contacts", icon: Users },
  { id: "cleaner", label: "Email Cleaner", icon: ShieldCheck },
  { id: "finder", label: "Company Finder", icon: Building2 },
  { id: "campaigns", label: "Campaigns", icon: Send },
  { id: "templates", label: "Templates", icon: FileText },
  { id: "logs", label: "Logs", icon: ClipboardList },
  { id: "settings", label: "Settings", icon: Settings },
];

function getInitials(name, email) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function Sidebar({ user, activeTab, onSelectTab, onLogout }) {
  return (
    <aside className="w-64 bg-[#141e38] text-slate-200 flex flex-col shrink-0 min-h-screen select-none">
      {/* Brand */}
      <div className="px-5 py-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center shadow-md shadow-blue-900/40">
          <Send className="w-5 h-5 text-white -rotate-12" />
        </div>
        <div>
          <div className="text-lg font-bold text-white leading-tight tracking-tight">
            MailFlow
          </div>
          <div className="text-[11px] text-slate-400">Smart Email Scheduler</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md shadow-blue-950/50"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User & Logout */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {getInitials(user?.name, user?.email)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {user?.name || "User"}
            </div>
            <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export function ToastBanner({ toast, onDismiss }) {
  if (!toast?.text) return null;
  const isError = toast.type === "error";
  return (
    <div
      className={`mb-5 px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-sm ${
        isError
          ? "bg-rose-50 border-rose-200 text-rose-800"
          : "bg-emerald-50 border-emerald-200 text-emerald-800"
      }`}
    >
      <div className="flex items-center gap-2">
        {isError ? (
          <AlertCircle className="w-4 h-4 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0" />
        )}
        <span>{toast.text}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
