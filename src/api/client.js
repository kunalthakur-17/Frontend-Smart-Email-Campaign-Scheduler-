const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const TOKEN_KEY = "smart_email_scheduler_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (!response.ok) {
    const detail = data?.detail;
    const message = Array.isArray(detail)
      ? detail.map((d) => d.msg).join(", ")
      : detail || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export const api = {
  register: (payload) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => request("/auth/me"),

  listGroups: () => request("/contacts/groups"),
  createGroup: (payload) =>
    request("/contacts/groups", { method: "POST", body: JSON.stringify(payload) }),
  deleteGroup: (groupId) =>
    request(`/contacts/groups/${groupId}`, { method: "DELETE" }),

  listContacts: (groupId = null, search = "") => {
    const params = new URLSearchParams();
    if (groupId) params.set("group_id", String(groupId));
    if (search) params.set("search", search);
    const qs = params.toString();
    return request(`/contacts${qs ? `?${qs}` : ""}`);
  },
  createContact: (payload) =>
    request("/contacts", { method: "POST", body: JSON.stringify(payload) }),
  updateContact: (id, payload) =>
    request(`/contacts/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteContact: (id) => request(`/contacts/${id}`, { method: "DELETE" }),
  deleteAllContacts: (groupId = null) => {
    const qs = groupId ? `?group_id=${groupId}` : "";
    return request(`/contacts${qs}`, { method: "DELETE" });
  },
  importContacts: (file, groupId, consentStatus = true) => {
    const form = new FormData();
    form.append("file", file);
    if (groupId) form.append("group_id", String(groupId));
    form.append("consent_status", String(consentStatus));
    return request("/contacts/import", { method: "POST", body: form });
  },
  checkEmailSheet: (file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/contacts/check-sheet", { method: "POST", body: form });
  },
  saveCleanContacts: (payload) =>
    request("/contacts/save-clean", { method: "POST", body: JSON.stringify(payload) }),
  downloadCustomContacts: async (contacts, format = "csv") => {
    const token = getStoredToken();
    const response = await fetch(`${API_BASE}/contacts/export-custom?format=${format}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ contacts }),
    });
    if (!response.ok) {
      throw new Error(`Failed to download ${format.toUpperCase()} (${response.status})`);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `original_cleaned_emails.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  cleanupContacts: () => request("/contacts/cleanup", { method: "POST" }),
  downloadCleanContacts: async (format = "csv", groupId = null) => {
    const token = getStoredToken();
    const params = new URLSearchParams();
    params.set("format", format);
    if (groupId) params.set("group_id", String(groupId));
    const response = await fetch(`${API_BASE}/contacts/export?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error(`Failed to download cleaned ${format.toUpperCase()} (${response.status})`);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `original_cleaned_emails.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  listCampaigns: () => request("/campaigns"),
  createCampaign: (payload) =>
    request("/campaigns", { method: "POST", body: JSON.stringify(payload) }),
  updateCampaign: (id, payload) =>
    request(`/campaigns/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  uploadAttachments: (files) => {
    const form = new FormData();
    for (const file of files) {
      form.append("files", file);
    }
    return request("/campaigns/attachments", { method: "POST", body: form });
  },
  deleteAttachment: (id) =>
    request(`/campaigns/attachments/${id}`, { method: "DELETE" }),
  startCampaign: (id) => request(`/campaigns/${id}/start`, { method: "POST" }),
  pauseCampaign: (id) => request(`/campaigns/${id}/pause`, { method: "POST" }),
  resumeCampaign: (id) => request(`/campaigns/${id}/resume`, { method: "POST" }),
  cancelCampaign: (id) => request(`/campaigns/${id}/cancel`, { method: "POST" }),
  restartCampaign: (id, mode = "all") =>
    request(`/campaigns/${id}/restart?mode=${mode}`, { method: "POST" }),
  deleteCampaign: (id) => request(`/campaigns/${id}`, { method: "DELETE" }),
  getCampaignLogs: (id) => request(`/campaigns/${id}/logs`),
  previewEmail: (payload) =>
    request("/campaigns/preview", { method: "POST", body: JSON.stringify(payload) }),

  getProviderStatus: () => request("/emails/provider-status"),
  sendTestEmail: (payload) =>
    request("/emails/test", { method: "POST", body: JSON.stringify(payload) }),
  listUnsubscribes: () => request("/emails/unsubscribes"),

  listSenders: () => request("/senders"),
  createSender: (payload) =>
    request("/senders", { method: "POST", body: JSON.stringify(payload) }),
  updateSender: (id, payload) =>
    request(`/senders/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  setDefaultSender: (id) =>
    request(`/senders/${id}/set-default`, { method: "POST" }),
  deleteSender: (id) => request(`/senders/${id}`, { method: "DELETE" }),

  searchTechCompanies: (payload) =>
    request("/companies/search", { method: "POST", body: JSON.stringify(payload) }),
  scanCompanyWebsites: (payload) =>
    request("/companies/scan-websites", { method: "POST", body: JSON.stringify(payload) }),
};
