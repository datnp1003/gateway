import { useEffect, useState } from "react"
import Sidebar from "./components/Sidebar"
import Header from "./components/Header"
import OverviewTab from "./components/OverviewTab"
import RoutesTab from "./components/RoutesTab"
import GroupsTab from "./components/GroupsTab"
import EndpointsTab from "./components/EndpointsTab"
import LogsTab from "./components/LogsTab"
import LoginScreen, { SigningIn } from "./components/LoginScreen"
import { Toaster } from "./components/ui/Toaster"
import useAuth from "./hooks/useAuth"
import { clearView, t, takeView } from "./lib/i18n.js"

const pageTitles = { Overview: t("Overview", "Tổng quan"), "API Routes": "Endpoints", Routes: t("Live routes", "Routes đang chạy") }

export default function App() {
  const [activeTab, setActiveTab] = useState(() => takeView().tab ?? "Overview")
  const [logNavigation, setLogNavigation] = useState(null)
  // { id, name } of the endpoint whose API lock page is open inside the Endpoints tab.
  const [access, setAccess] = useState(() => takeView().access ?? null)
  const { authenticated, loading, user, accessDenied, sessionExpired, loginError, login, logout } = useAuth()

  const view = `${activeTab}:${access?.id ?? ""}`
  useEffect(() => { window.scrollTo(0, 0) }, [view])
  useEffect(clearView, [])

  if (loading) return <SigningIn />
  if (!authenticated) {
    return <LoginScreen accessDenied={accessDenied} sessionExpired={sessionExpired} loginError={loginError} onLogin={login} onSignOut={logout} />
  }

  const select = tab => {
    setActiveTab(tab)
    setAccess(null)
    if (tab !== "Logs") setLogNavigation(null)
  }
  const openLogs = filters => { setLogNavigation({ ...filters, nonce: Date.now() }); setActiveTab("Logs") }

  return (
    <>
      <Sidebar active={activeTab} onSelect={select} />
      <div className="lg:pl-62">
        <Header title={access ? t(`API lock: ${access.name}`, `Khóa API: ${access.name}`) : pageTitles[activeTab] ?? activeTab} shortTitle={access && t("API lock", "Khóa API")} view={{ tab: activeTab, access }} user={user} onLogout={logout} />
        <main id="main-content" tabIndex={-1} className="p-8 pb-24 max-lg:p-4 max-lg:pb-[calc(152px+env(safe-area-inset-bottom))]">
          {activeTab === "Overview"   && <OverviewTab onOpenLogs={openLogs} />}
          {activeTab === "Routes"     && <RoutesTab />}
          {activeTab === "Groups"     && <GroupsTab />}
          {activeTab === "API Routes" && <EndpointsTab access={access} onAccess={setAccess} />}
          {activeTab === "Logs"       && <LogsTab navigation={logNavigation} />}
        </main>
      </div>
      <Toaster />
    </>
  )
}
