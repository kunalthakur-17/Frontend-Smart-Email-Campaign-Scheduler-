import { useCallback, useEffect, useState } from "react";
import { api, getStoredToken, setStoredToken } from "./api/client";
import Sidebar from "./components/Sidebar";
import AuthView from "./components/AuthView";
import DashboardView from "./components/DashboardView";
import ContactsView from "./components/ContactsView";
import EmailCleanerView from "./components/EmailCleanerView";
import CompanyFinderView from "./components/CompanyFinderView";
import CampaignsView from "./components/CampaignsView";
import TemplatesView from "./components/TemplatesView";
import LogsView from "./components/LogsView";
import SettingsView from "./components/SettingsView";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState("dashboard");

  const [contacts, setContacts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [providerStatus, setProviderStatus] = useState(null);
  const [senders, setSenders] = useState([]);

  const [draftTemplate, setDraftTemplate] = useState(null);
  const [logsCampaignId, setLogsCampaignId] = useState(null);

  const loadWorkspaceData = useCallback(async () => {
    const [contactsRes, groupsRes, campaignsRes, providerRes, sendersRes] = await Promise.all([
      api.listContacts(),
      api.listGroups(),
      api.listCampaigns(),
      api.getProviderStatus(),
      api.listSenders(),
    ]);
    setContacts(contactsRes);
    setGroups(groupsRes);
    setCampaigns(campaignsRes);
    setProviderStatus(providerRes);
    setSenders(sendersRes);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then(async (u) => {
        setUser(u);
        await loadWorkspaceData();
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, [loadWorkspaceData]);

  useEffect(() => {
    const hasRunning = campaigns.some((c) => c.status === "running");
    if (!hasRunning) return;
    const timer = setInterval(() => {
      loadWorkspaceData().catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [campaigns, loadWorkspaceData]);

  async function handleAuthenticated(authenticatedUser) {
    setUser(authenticatedUser);
    await loadWorkspaceData();
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f5fb] text-slate-600 text-sm">
        Loading MailFlow — Smart Email Scheduler...
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen flex bg-[#f1f5fb]">
      <Sidebar user={user} activeTab={tab} onSelectTab={setTab} onLogout={handleLogout} />

      <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {tab === "dashboard" && (
            <DashboardView
              user={user}
              campaigns={campaigns}
              contacts={contacts}
              groups={groups}
              senders={senders}
              draftTemplate={draftTemplate}
              onClearDraftTemplate={() => setDraftTemplate(null)}
              onNavigate={setTab}
              onRefresh={loadWorkspaceData}
              onOpenCampaignLogs={(campaignId) => {
                setLogsCampaignId(campaignId);
                setTab("logs");
              }}
            />
          )}
          {tab === "contacts" && (
            <ContactsView
              contacts={contacts}
              groups={groups}
              onRefresh={loadWorkspaceData}
            />
          )}
          {tab === "cleaner" && (
            <EmailCleanerView
              groups={groups}
              onRefresh={loadWorkspaceData}
              onNavigate={setTab}
            />
          )}
          {tab === "finder" && (
            <CompanyFinderView
              groups={groups}
              onRefresh={loadWorkspaceData}
              onNavigate={setTab}
            />
          )}
          {tab === "campaigns" && (
            <CampaignsView
              campaigns={campaigns}
              groups={groups}
              senders={senders}
              onRefresh={loadWorkspaceData}
            />
          )}
          {tab === "templates" && (
            <TemplatesView
              campaigns={campaigns}
              onRefresh={loadWorkspaceData}
              onUseTemplate={(tpl) => {
                setDraftTemplate({
                  campaignName: tpl.name,
                  subject: tpl.subject,
                  bodyText: tpl.bodyText,
                  attachments: tpl.attachments || [],
                });
                setTab("dashboard");
              }}
            />
          )}
          {tab === "logs" && (
            <LogsView
              campaigns={campaigns}
              initialCampaignId={logsCampaignId}
              onRefresh={loadWorkspaceData}
            />
          )}
          {tab === "settings" && (
            <SettingsView
              user={user}
              senders={senders}
              providerStatus={providerStatus}
              onRefresh={loadWorkspaceData}
            />
          )}
        </div>
      </main>
    </div>
  );
}
