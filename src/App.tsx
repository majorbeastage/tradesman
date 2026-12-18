import { useState, useEffect, useCallback, useMemo, useRef, type MutableRefObject } from "react"
import { ViewProvider } from "./contexts/ViewContext"
import AppLayout from "./layout/AppLayout"
import CustomersPage from "./modules/customers/CustomersPage"
import CustomersProjectsPage from "./modules/customers/CustomersProjectsPage"
import LeadsPage from "./modules/leads/LeadsPage"
import ConversationsPage from "./modules/conversations/ConversationsPage"
import QuotesPage from "./modules/quotes/QuotesPage"
import CalendarPage from "./modules/calendar/CalendarPage"
import WebSupportPage from "./modules/web-support/WebSupportPage"
import TechSupportPage from "./modules/tech-support/TechSupportPage"
import AccountPage from "./modules/account/AccountPage"
import PaymentsPage from "./modules/payments/PaymentsPage"
import VoicemailBoxPage from "./modules/account/VoicemailBoxPage"
import InsuranceOptionsPage from "./modules/insurance/InsuranceOptionsPage"
import ReportingPage from "./modules/reporting/ReportingPage"
import BusinessWorkflowPage from "./modules/workflow/BusinessWorkflowPage"
import OrganizationChartPage from "./modules/org-chart/OrganizationChartPage"
import OperationsPage from "./modules/operations/OperationsPage"
import { OPEN_INVOICES_EVENT } from "./lib/workflowNavigation"
import GrowthPage from "./modules/growth/GrowthPage"
import WebsiteBuilderPage from "./modules/website-builder/WebsiteBuilderPage"
import WebsiteBuilderPopoutPage from "./modules/website-builder/WebsiteBuilderPopoutPage"
import MarketingHomePage from "./modules/home/MarketingHomePage"
import MarketingHomePreviewPage from "./modules/home/MarketingHomePreviewPage"
import LoginPage from "./modules/auth/LoginPage"
import DemoPage from "./modules/demo/DemoPage"
import TrainingPage from "./modules/training/TrainingPage"
import SignupPage from "./modules/auth/SignupPage"
import ResetPasswordPage from "./modules/auth/ResetPasswordPage"
import AcceptTeamInvitePage from "./modules/auth/AcceptTeamInvitePage"
import AboutUsPage from "./modules/public/AboutUsPage"
import PricingPage from "./modules/public/PricingPage"
import OfficeManagerApp from "./modules/office-manager/OfficeManagerApp"
import AdminApp from "./modules/admin/AdminApp"
import SmsConsentPage from "./modules/public/SmsConsentPage"
import PrivacyPage from "./modules/public/PrivacyPage"
import AccountDeletionPage from "./modules/public/AccountDeletionPage"
import TermsPage from "./modules/public/TermsPage"
import SoleLegalPage from "./modules/sole/SoleLegalPage"
import EmbedLeadPage from "./modules/public/EmbedLeadPage"
import PublicBusinessWebProfilePage from "./modules/public/PublicBusinessWebProfilePage"
import EstimateEsignPage from "./modules/public/EstimateEsignPage"
import VoicePromptStudioPage from "./modules/public/VoicePromptStudioPage"
import ConferencePortalPage from "./modules/public/ConferencePortalPage"
import FollowThruApp from "./modules/followthru/FollowThruApp"
import { isReservedBusinessWebProfileSlug } from "./lib/businessPublicProfile"
import { recordMarketingPageView } from "./lib/siteTrafficBeacon"
import { useAuth, type UserRole } from "./contexts/AuthContext"
import { shouldUseOfficeManagerPortal, isAdminPortalRole, isOfficeManagerLikeRole } from "./lib/profileRoles"
import { ErrorBoundary } from "./ErrorBoundary"
import { usePortalTabs } from "./hooks/usePortalTabs"
import { useManagedByOfficeManager } from "./hooks/useManagedByOfficeManager"
import { useManagedOmCalendarPolicy } from "./hooks/useManagedOmCalendarPolicy"
import { usePortalViewOptional } from "./contexts/PortalViewContext"
import { isSandboxDemoUserId } from "./lib/sandboxDemoTeam"
import { useIsMobile } from "./hooks/useIsMobile"
import {
  endUserHasSeparateBillingPortal,
  filterPortalTabsForV2,
  filterUserPortalTabsForManagedPaymentsPolicy,
  getPortalTabListForConfig,
  getPageActionVisible,
  getOmPageActionVisible,
  isPortalTabVisibleInV2,
  parseOperationsSubTabFromPage,
  type PortalConfig,
  type PortalTab,
} from "./types/portal-builder"
import { filterPortalTabsForOmCalendarPolicy, omCalendarPolicyNavContext } from "./lib/teamCalendarPolicy"
import BillingDueDashboardBanner from "./components/BillingDueDashboardBanner"
import DashboardQuickActions from "./components/DashboardQuickActions"
import DashboardTodayWorkPreview from "./components/DashboardTodayWorkPreview"
import DashboardReportsPreview from "./components/DashboardReportsPreview"
import CustomerProfilePage from "./modules/customers/CustomerProfilePage"
import CustomersEmailInboxPage from "./modules/customers/CustomersEmailInboxPage"
import { useEmailClientLayoutFlags } from "./lib/customersEmailClientNav"
import SetupGuideModal from "./components/SetupGuideModal"
import GlobalAssistantFab from "./components/GlobalAssistantFab"
import CustomerProfileReturnBar from "./components/CustomerProfileReturnBar"
import HelpDeskChatPanel from "./components/HelpDeskChatPanel"
import SandboxControlPanel, { SandboxTrainingBanner, SandboxTrainingProvider } from "./components/SandboxControlPanel"
import { isSandboxProfile } from "./lib/sandboxEnvironment"
import { GlobalAssistantProvider } from "./contexts/GlobalAssistantContext"
import { SetupWizardProvider } from "./contexts/SetupWizardContext"
import RegisterSetupGuideOpener from "./components/RegisterSetupGuideOpener"
import { supabase } from "./lib/supabase"
import { withTimeout } from "./lib/withTimeout"
import { useLocale } from "./i18n/LocaleContext"
import { dashboardPaymentsQuickLabel, formatPortalTabLabel } from "./i18n/navLabel"
import { PRODUCT_PACKAGE_IDS, SIGNUP_OPEN_PRODUCT_ADVISOR_KEY, SIGNUP_PRODUCT_PACKAGE_STORAGE_KEY, type ProductPackageId } from "./lib/productPackages"
import { normalizePasswordRecoveryUrlInBrowser } from "./lib/authRedirectBase"
import { theme } from "./styles/theme"
import { useEffectivePortalConfig, useEffectiveUserId, useEffectiveClientId, useEffectiveViewRole, PortalViewProvider } from "./contexts/PortalViewContext"
import { AppSchemeProvider } from "./contexts/AppSchemeContext"
import type { PortalShell } from "./lib/portalViewRules"
import { AppNavigationProvider, useAppNavigation } from "./contexts/AppNavigationContext"
import { APP_NAV_PREFIX, parseAppHash } from "./lib/appNavigationHistory"
import { JobTypesModalProvider } from "./contexts/JobTypesModalContext"
import {
  hasAppNavDeepLink,
  isAdminLoginPath,
  isAdminLoginRouteHash,
  isContractorLoginRouteHash,
  prepareAppDeepLinkHash,
  setAdminLoginRoute,
  setAppHomeRoute,
  setContractorLoginRoute,
  stripLoginRouteHash,
  stripAppNavHashFromLocation,
} from "./lib/loginRouting"
import { isIosNativeApp } from "./lib/publicSite"

type View = "home" | "login" | "admin-login" | "demo" | "training" | "signup" | "about" | "pricing" | "app" | "office" | "admin"

function isBuiltinAppPage(page: string): boolean {
  const exact = new Set([
    "dashboard",
    "leads",
    "conversations",
    "quotes",
    "calendar",
    "customers",
    "customers-email",
    "customers-projects",
    "customer-profile",
    "payments",
    "voicemail-box",
    "account",
    "web-support",
    "tech-support",
    "settings",
    "insurance-options",
    "reporting",
    "growth",
    "website",
    "business-workflow",
    "organization-chart",
  ])
  if (exact.has(page)) return true
  return page === "operations" || page.startsWith("operations-")
}

function beginAdminLogin(ref: MutableRefObject<"admin" | "contractor" | null>) {
  ref.current = "admin"
  stripAppNavHashFromLocation()
  setAdminLoginRoute()
}

function endLoginFlow(ref: MutableRefObject<"admin" | "contractor" | null>) {
  ref.current = null
  stripLoginRouteHash()
}

function beginContractorLogin(ref: MutableRefObject<"admin" | "contractor" | null>) {
  ref.current = "contractor"
  if (!hasAppNavDeepLink()) {
    setContractorLoginRoute()
  }
}

function resolveLoginIntent(
  view: View,
  ref: MutableRefObject<"admin" | "contractor" | null>,
): "admin" | "contractor" | null {
  if (ref.current === "admin" || view === "admin-login" || isAdminLoginPath() || isAdminLoginRouteHash()) return "admin"
  if (ref.current === "contractor" || view === "login" || isContractorLoginRouteHash()) return "contractor"
  return null
}

function readInitialAppView(): View {
  if (typeof window === "undefined") return "home"
  if (isAdminLoginPath()) return "admin-login"
  const hash = window.location.hash
  if (hasAppNavDeepLink(hash)) return "home"
  if (isAdminLoginRouteHash(hash)) return "admin-login"
  if (isContractorLoginRouteHash(hash)) return "login"
  // App Store binary is sign-in only. Marketing / pricing / signup stay on the website.
  if (isIosNativeApp()) return "login"
  return "home"
}

function loginIntentFromInitialView(initial: View): "admin" | "contractor" | null {
  if (initial === "admin-login") return "admin"
  if (initial === "login") return "contractor"
  return null
}

function consumeSignupPackagePreset(): string | null {
  try {
    const raw = sessionStorage.getItem(SIGNUP_PRODUCT_PACKAGE_STORAGE_KEY)
    if (!raw) return null
    sessionStorage.removeItem(SIGNUP_PRODUCT_PACKAGE_STORAGE_KEY)
    if (PRODUCT_PACKAGE_IDS.includes(raw as ProductPackageId)) return raw
  } catch {
    /* ignore */
  }
  return null
}

function SignupRoutePage() {
  const [packagePreset] = useState(() => consumeSignupPackagePreset())
  return (
    <SignupPage
      onBack={() => {
        window.location.href = "/"
      }}
      initialProductPackage={packagePreset}
    />
  )
}

function IosBusinessSignInOnly({ onLogin }: { onLogin: () => void }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#f8fafc",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ maxWidth: 440, display: "grid", gap: 14 }}>
        <h1 style={{ margin: 0, fontSize: 28, color: "#0f172a" }}>Tradesman</h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "#475569" }}>
          This app is for employees of a contracting company that already uses Tradesman. New accounts are not
          created here. Sign in with the seat your company already issued.
        </p>
        <button
          type="button"
          onClick={onLogin}
          style={{
            padding: "12px 16px",
            borderRadius: 10,
            border: "none",
            background: "#ea580c",
            color: "#fff",
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          Sign in
        </button>
      </div>
    </div>
  )
}

/** Contractor portal (user + office shells) with shared view-as context. */
function AppSchemeBridge({ children }: { children: React.ReactNode }) {
  const effectiveUserId = useEffectiveUserId()
  const { user } = useAuth()
  return <AppSchemeProvider profileUserId={effectiveUserId || user?.id}>{children}</AppSchemeProvider>
}

function ContractorPortal({
  initialShell,
  setView,
}: {
  initialShell: PortalShell
  setView: (v: View) => void
}) {
  const [shell, setShell] = useState<PortalShell>(initialShell)

  useEffect(() => {
    setShell(initialShell)
  }, [initialShell])

  const handleShellChange = useCallback(
    (next: PortalShell) => {
      setShell(next)
      setView(next === "office" ? "office" : "app")
    },
    [setView],
  )

  return (
    <ViewProvider setView={setView}>
      <PortalViewProvider onShellChange={handleShellChange}>
        <AppSchemeBridge>
          {shell === "office" ? <OfficeManagerApp /> : <MainApp />}
        </AppSchemeBridge>
      </PortalViewProvider>
    </ViewProvider>
  )
}

/** Admin portal: amber Train FAB for vocabulary (mic hidden here — use contractor login for voice assistant). */
function AdminPortalWithAssistantTrain({ setView }: { setView: (v: View) => void }) {
  const { user } = useAuth()
  const [profileMetadata, setProfileMetadata] = useState<Record<string, unknown>>({
    global_assistant_mic_enabled: false,
  })

  useEffect(() => {
    if (!user?.id || !supabase) return
    let cancelled = false
    void supabase
      .from("profiles")
      .select("metadata")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        const meta = data?.metadata
        const base =
          meta && typeof meta === "object" && !Array.isArray(meta) ? (meta as Record<string, unknown>) : {}
        setProfileMetadata({ ...base, global_assistant_mic_enabled: false })
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  return (
    <ViewProvider setView={setView}>
      <GlobalAssistantProvider
        setPage={() => {}}
        profileUserId={user?.id ?? null}
        profileMetadata={profileMetadata}
        onMetadataPatch={setProfileMetadata}
        platform="admin"
        isAdmin
      >
        <AdminApp />
        <GlobalAssistantFab />
        <HelpDeskChatPanel />
      </GlobalAssistantProvider>
    </ViewProvider>
  )
}

function buildPortalTabsFromConfig(portalConfig: PortalConfig | null): Array<{ tab_id: string; label: string | null }> | undefined {
  if (!portalConfig) return undefined
  const hasTabs = (portalConfig.tabs && Object.keys(portalConfig.tabs).length > 0) || (portalConfig.customTabs?.length ?? 0) > 0
  if (!hasTabs) return undefined
  const ordered = getPortalTabListForConfig(portalConfig)
  const visible = ordered.filter(({ tab_id }) => isPortalTabVisibleInV2(tab_id, portalConfig))
  return visible.length > 0 ? visible : undefined
}

function MainApp() {
  const [page, setPageState] = useState("dashboard")
  return (
    <AppNavigationProvider page={page} setPage={setPageState}>
      <MainAppInner />
    </AppNavigationProvider>
  )
}

function MainAppInner() {
  const { page, navigatePage: setPage } = useAppNavigation()
  const [connectionStatus, setConnectionStatus] = useState<"checking" | "ok" | "failed" | "no-config">("checking")
  const [connectionError, setConnectionError] = useState<string>("")
  const { role: authRole, user, loading: authLoading } = useAuth()
  const effectiveUserId = useEffectiveUserId()
  const effectiveClientId = useEffectiveClientId()
  const effectiveViewRole = useEffectiveViewRole()
  const portalConfig = useEffectivePortalConfig()
  const { tabs: portalTabsFromApi } = usePortalTabs(effectiveClientId, "user")
  const managedByOfficeManager = useManagedByOfficeManager()
  const omCalendarPolicy = useManagedOmCalendarPolicy()
  const portalView = usePortalViewOptional()
  const viewAsDemoUserId =
    portalView?.showViewBar && portalView.targetUserId && isSandboxDemoUserId(portalView.targetUserId)
      ? portalView.targetUserId
      : null
  const omPolicyNavContext = omCalendarPolicyNavContext(viewAsDemoUserId, managedByOfficeManager)
  const managedSchedulingToolsEnabled =
    managedByOfficeManager &&
    (omCalendarPolicy.scheduling_tools === true || omCalendarPolicy.advanced_scheduling_tools === true)
  const isMobile = useIsMobile()
  const { t } = useLocale()
  const mergedTabs = useMemo(() => {
    const fromConfig = buildPortalTabsFromConfig(portalConfig)
    if (fromConfig) return fromConfig
    if (portalTabsFromApi.length > 0) {
      return portalTabsFromApi.map((t: PortalTab) => ({ tab_id: t.tab_id, label: t.label }))
    }
    return getPortalTabListForConfig({})
  }, [portalConfig, portalTabsFromApi])
  const portalTabs = useMemo(() => {
    let t = filterUserPortalTabsForManagedPaymentsPolicy(mergedTabs, portalConfig, managedByOfficeManager)
    t = filterPortalTabsForV2(t, portalConfig)
    t = filterPortalTabsForOmCalendarPolicy(t, omCalendarPolicy, omPolicyNavContext)
    return t
  }, [mergedTabs, portalConfig, managedByOfficeManager, omCalendarPolicy, omPolicyNavContext])
  const estimateToolsOnlyPackage = portalConfig?.estimate_tools_only_package === true
  const separateBillingProfile = endUserHasSeparateBillingPortal(portalConfig, managedByOfficeManager)
  const paymentsTabAvailable = portalTabs.some((t) => t.tab_id === "payments")
  const calendarTabAvailable = portalTabs.some((t) => t.tab_id === "calendar")
  const showTimeClockShortcut = calendarTabAvailable && !estimateToolsOnlyPackage
  const showCustomReceiptShortcut =
    calendarTabAvailable &&
    !estimateToolsOnlyPackage &&
    getPageActionVisible(portalConfig, "calendar", "custom_receipt") &&
    getOmPageActionVisible(portalConfig, "calendar", "custom_receipt")
  const customReceiptQuickLabel = portalConfig?.controlLabels?.custom_receipt?.trim() || null

  useEffect(() => {
    if (page === "settings") setPage("dashboard")
  }, [page, setPage])

  useEffect(() => {
    if (page !== "payments") return
    if (!portalTabs.some((t) => t.tab_id === "payments")) setPage("dashboard")
  }, [page, portalTabs])

  useEffect(() => {
    if (!estimateToolsOnlyPackage) return
    if (page === "customers" || page === "calendar" || page === "customers-email" || page === "customers-projects") setPage("dashboard")
  }, [page, estimateToolsOnlyPackage, setPage])

  useEffect(() => {
    if (page === "web-support") setPage("tech-support")
  }, [page, setPage])

  useEffect(() => {
    if (page === "work_orders") setPage("operations-work_orders")
    else if (page === "purchase_orders") setPage("operations-purchase_orders")
    else if (page === "parts_inventory") setPage("operations-inventory")
  }, [page, setPage])

  useEffect(() => {
    const onOpenInvoices = () => setPage("operations-invoicing")
    window.addEventListener(OPEN_INVOICES_EVENT, onOpenInvoices)
    return () => window.removeEventListener(OPEN_INVOICES_EVENT, onOpenInvoices)
  }, [setPage])

  useEffect(() => {
    if (page === "operations" || page.startsWith("operations-")) {
      const hasOpsTab = portalTabs.some(
        (t) => t.tab_id === "operations" || t.tab_id === "work_orders" || t.tab_id === "purchase_orders",
      )
      if (!hasOpsTab) setPage("dashboard")
      return
    }
    if (!isPortalTabVisibleInV2(page, portalConfig)) {
      if (
        page === "leads" ||
        page === "conversations" ||
        page === "web-support" ||
        page === "work_orders" ||
        page === "purchase_orders" ||
        page === "parts_inventory"
      ) {
        setPage("dashboard")
      }
    }
  }, [page, portalConfig, portalTabs, setPage])

  useEffect(() => {
    if (!supabase) {
      setConnectionStatus("no-config")
      return
    }
    if (authLoading) {
      setConnectionStatus("checking")
      return
    }
    let cancelled = false
    setConnectionError("")
    void (async () => {
      try {
        const uid = user?.id?.trim()
        const probe = uid
          ? supabase.from("profiles").select("id").eq("id", uid).maybeSingle()
          : supabase.from("profiles").select("id").limit(1)
        const { error } = await withTimeout(Promise.resolve(probe), 3500)
        if (cancelled) return
        if (!error) {
          setConnectionStatus("ok")
          return
        }
        throw new Error(error.message)
      } catch (err: unknown) {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : String(err)
        // Signed-in shell must not stay behind this banner while the Data API is hung.
        if (user?.id) {
          setConnectionStatus("ok")
          return
        }
        setConnectionStatus("failed")
        setConnectionError(
          /schema cache|PGRST002/i.test(msg)
            ? t("app.connection.schemaCache")
            : msg,
        )
      }
    })()
    return () => {
      cancelled = true
    }
  }, [authLoading, user?.id, t])

  const currentTabMeta = portalTabs?.find((x) => x.tab_id === page)
  const currentPageTitle =
    page === "customers-email"
      ? t("nav.emailClient")
      : page === "customers-projects"
        ? t("nav.projectView")
        : formatPortalTabLabel(page, currentTabMeta?.label ?? null, t)
  const customersTabAvailable = portalTabs.some((t) => t.tab_id === "customers")
  const showEmailClientShortcut = customersTabAvailable && !estimateToolsOnlyPackage
  const emailLayout = useEmailClientLayoutFlags(page)
  const [profileMetadata, setProfileMetadata] = useState<Record<string, unknown>>({})
  const [setupGuideOpen, setSetupGuideOpen] = useState(false)

  useEffect(() => {
    if (!effectiveUserId || !supabase) {
      setProfileMetadata({})
      return
    }
    let cancelled = false
    void supabase
      .from("profiles")
      .select("metadata")
      .eq("id", effectiveUserId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        const meta = data?.metadata
        setProfileMetadata(meta && typeof meta === "object" && !Array.isArray(meta) ? (meta as Record<string, unknown>) : {})
      })
    return () => {
      cancelled = true
    }
  }, [effectiveUserId])

  return (
    <JobTypesModalProvider>
    <SetupWizardProvider
      setPage={setPage}
      userId={effectiveUserId || null}
      profileMetadata={profileMetadata}
      onMetadataPatch={setProfileMetadata}
    >
    <GlobalAssistantProvider
      setPage={setPage}
      profileUserId={effectiveUserId || null}
      profileMetadata={profileMetadata}
      onMetadataPatch={setProfileMetadata}
      platform="user"
      availableTabIds={portalTabs.map((t) => t.tab_id)}
      isAdmin={authRole === "admin" && effectiveUserId === user?.id}
      currentPage={page}
      portalConfig={portalConfig}
      accountRole={effectiveViewRole}
    >
    <RegisterSetupGuideOpener onOpen={() => setSetupGuideOpen(true)} />
    <SetupGuideModal
      open={setupGuideOpen}
      onClose={() => setSetupGuideOpen(false)}
      userId={effectiveUserId || null}
      profileMetadata={profileMetadata}
      onMetadataPatch={setProfileMetadata}
      setPage={setPage}
    />
    {!emailLayout.standalone ? <GlobalAssistantFab /> : null}
    {!emailLayout.standalone ? <HelpDeskChatPanel /> : null}
    <SandboxTrainingProvider
      profileUserId={user?.id ?? null}
      profileMetadata={profileMetadata}
      portalConfig={portalConfig}
      authRole={authRole}
    >
    {!emailLayout.standalone ? <SandboxControlPanel /> : null}
    <AppLayout
      setPage={setPage}
      portalTabs={portalTabs}
      currentPage={currentPageTitle}
      activePage={page}
      hideSidebar={emailLayout.hideSidebar && !isMobile}
      hidePortalChrome={emailLayout.hidePortalChrome}
    >
      {authRole === "demo_user" || portalConfig?.demo_account === true ? (
        <div
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            borderRadius: 8,
            background: "#fef3c7",
            border: "1px solid #fcd34d",
            color: "#92400e",
            fontSize: 14,
            lineHeight: 1.45,
          }}
        >
          <strong>{t("dashboard.demoLabel")}</strong> {t("dashboard.demoBanner")}
        </div>
      ) : null}

      {isSandboxProfile(portalConfig, profileMetadata, authRole) ? (
        <SandboxTrainingBanner setPage={setPage} />
      ) : null}

      {connectionStatus !== "ok" && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          padding: "8px 16px",
          background: connectionStatus === "checking" ? "#e5e7eb" : connectionStatus === "no-config" ? "#fef3c7" : "#fecaca",
          color: connectionStatus === "failed" ? "#991b1b" : "#92400e",
          fontSize: "14px",
          zIndex: 9999,
          textAlign: "center"
        }}>
          {connectionStatus === "checking" && t("app.connection.checking")}
          {connectionStatus === "no-config" && t("app.connection.noConfig")}
          {connectionStatus === "failed" && (
            <>
              {t("app.connection.failed")}
              {connectionError ? ` ${t("app.connection.errorPrefix")} ${connectionError}` : ""}
            </>
          )}
        </div>
      )}

      {page === "dashboard" && (
        <>
          <h1 style={{ marginBottom: 10, fontSize: "1.75rem", fontWeight: 700, color: theme.text }}>{t("dashboard.title")}</h1>
          <BillingDueDashboardBanner
            profileUserId={effectiveUserId || null}
            separateBillingProfile={separateBillingProfile}
            paymentsTabAvailable={paymentsTabAvailable}
            onOpenPayments={paymentsTabAvailable ? () => setPage("payments") : undefined}
          />
          {!estimateToolsOnlyPackage && authRole !== "new_user" ? (
          <>
          <DashboardQuickActions
            isMobile={isMobile}
            setPage={setPage}
            sectionTitle={t("dashboard.quickSection")}
            authRole={authRole}
            managedByOfficeManager={managedByOfficeManager}
            managedSchedulingToolsEnabled={managedSchedulingToolsEnabled}
            showSettingsShortcut={false}
            showPaymentsShortcut={paymentsTabAvailable}
            showTimeClockShortcut={showTimeClockShortcut}
            showCustomReceiptShortcut={showCustomReceiptShortcut}
            showEmailClientShortcut={showEmailClientShortcut}
            profileUserId={effectiveUserId || null}
            dashboardDataUserId={effectiveUserId || null}
            labels={{
              customers: t("dashboard.quickCustomers"),
              estimates: t("dashboard.quickEstimates"),
              calendar: t("dashboard.quickCalendar"),
              teamManagement: t("dashboard.quickTeamManagement"),
              schedulingTools: t("dashboard.quickSchedulingTools"),
              settings: t("dashboard.quickSettings"),
              payments: dashboardPaymentsQuickLabel(t("dashboard.quickPayments")),
              insurance: t("dashboard.quickInsurance"),
              customerPaymentsSoon: t("dashboard.quickCustomerPaymentsSoon"),
              reporting: t("dashboard.quickReporting"),
              jobTypes: t("dashboard.quickJobTypes"),
              todayTodo: t("dashboard.quickTodayTodo"),
              timeClock: t("dashboard.quickTimeClock"),
              customReceipt: customReceiptQuickLabel || t("dashboard.quickCustomReceipt"),
              businessWorkflow: t("dashboard.quickBusinessWorkflow"),
              businessWorkflowSub: t("dashboard.quickBusinessWorkflowSub"),
              organizationChart: t("dashboard.quickOrganizationChart"),
              operations: t("dashboard.quickOperations"),
              operationsWorkOrders: t("dashboard.quickOperationsWorkOrders"),
              operationsPurchaseOrders: t("dashboard.quickOperationsPurchaseOrders"),
              operationsInvoicing: t("dashboard.quickOperationsInvoicing"),
              operationsInventory: t("dashboard.quickOperationsInventory"),
              growth: t("dashboard.quickGrowth"),
              growthSub: t("dashboard.quickGrowthSub"),
              emailClient: t("dashboard.quickEmailClient"),
              customizeHint: t("dashboard.customizeQuickLinks"),
              customizeDone: t("dashboard.customizeQuickLinksDone"),
              customizeRestart: t("dashboard.customizeRestart"),
              customizeVisibleTitle: t("dashboard.customizeVisibleTitle"),
              customizeHiddenTitle: t("dashboard.customizeHiddenTitle"),
              customizePaletteTitle: t("dashboard.customizePaletteTitle"),
              customizeAddHint: t("dashboard.customizeAddHint"),
              customizeRemove: t("dashboard.customizeRemove"),
              savedCloud: t("dashboard.quickLinksSavedCloud"),
              savedDeviceOnly: t("dashboard.quickLinksSavedLocal"),
              cardLookLabel: t("dashboard.cardLookLabel"),
              cardLookHint: t("dashboard.cardLookHint"),
              cardLookEmber: t("dashboard.cardLookEmber"),
              cardLookOcean: t("dashboard.cardLookOcean"),
              cardLookSlate: t("dashboard.cardLookSlate"),
              cardLookPaper: t("dashboard.cardLookPaper"),
              setupGuide: t("dashboard.quickSetupGuide"),
              assistantPlaceholder: t("dashboard.assistantPlaceholder"),
            }}
            onOpenSetupGuide={() => setSetupGuideOpen(true)}
          />
          <DashboardTodayWorkPreview
            isMobile={isMobile}
            dataUserId={effectiveUserId || null}
            viewerUserId={user?.id ?? null}
            setPage={setPage}
            reportingAllowed={isOfficeManagerLikeRole(authRole)}
            onOpenReporting={() => setPage("reporting")}
            onOpenCustomers={() => setPage("customers")}
            onOpenCalendar={() => setPage("calendar")}
            onOpenGrowth={() => setPage("growth")}
            labels={{
              title: t("dashboard.todayWorkTitle"),
              viewAllReports: t("dashboard.todayWorkViewReports"),
              loading: t("dashboard.todayWorkLoading"),
              noUser: t("dashboard.todayWorkNoUser"),
              todayJobs: t("dashboard.todayWorkTodayJobs"),
              weekJobs: t("dashboard.todayWorkWeekJobs"),
              priorityAlerts: t("dashboard.todayWorkPriority"),
              neglected: t("dashboard.todayWorkNeglected"),
              recentlyAdded: t("dashboard.todayWorkRecent"),
              nothingToday: t("dashboard.todayWorkNothingToday"),
              noPriority: t("dashboard.todayWorkNoPriority"),
              noNeglected: t("dashboard.todayWorkNoNeglected"),
              noRecent: t("dashboard.todayWorkNoRecent"),
              openCustomers: t("dashboard.todayWorkOpenCustomers"),
              openCalendar: t("dashboard.todayWorkOpenCalendar"),
              nextUp: t("dashboard.todayWorkNextUp"),
              nextUpEmpty: t("dashboard.todayWorkNextUpEmpty"),
              manageTasks: t("dashboard.todayWorkManageTasks"),
            }}
          />
          {isOfficeManagerLikeRole(authRole) ? (
            <DashboardReportsPreview
              isMobile={isMobile}
              dataUserId={effectiveUserId || null}
              onOpenReporting={() => setPage("reporting")}
              labels={{
                title: t("dashboard.reportsPreviewTitle"),
                viewAll: t("dashboard.reportsPreviewViewAll"),
                loading: t("dashboard.reportsPreviewLoading"),
                noUser: t("dashboard.reportsPreviewNoUser"),
                openReport: t("dashboard.reportsPreviewOpen"),
              }}
            />
          ) : null}
          </>
          ) : null}
        </>
      )}

      {page === "customers" && <CustomersPage setPage={setPage} />}
      {page === "customers-email" && <CustomersEmailInboxPage setPage={setPage} />}
      {page === "customers-projects" && <CustomersProjectsPage setPage={setPage} />}
      {page === "customer-profile" && <CustomerProfilePage setPage={setPage} />}
      {page === "leads" && <LeadsPage setPage={setPage} />}
      {page === "conversations" && <ConversationsPage />}
      {page === "quotes" && <QuotesPage setPage={setPage} />}
      {(page === "operations" || page.startsWith("operations-")) && (
        <OperationsPage setPage={setPage} initialTab={parseOperationsSubTabFromPage(page)} />
      )}
      {page === "calendar" && <CalendarPage setPage={setPage} />}
      {page === "web-support" && <WebSupportPage />}
      {page === "tech-support" && <TechSupportPage />}
      {page === "payments" && <PaymentsPage />}
      {page === "voicemail-box" && <VoicemailBoxPage />}
      {page === "insurance-options" && <InsuranceOptionsPage />}
      {page === "reporting" && <ReportingPage />}
      {page === "growth" && <GrowthPage setPage={setPage} />}
      {page === "website" && <WebsiteBuilderPage />}
      {page === "business-workflow" && <BusinessWorkflowPage setPage={setPage} />}
      {page === "organization-chart" && <OrganizationChartPage setPage={setPage} />}
      {page === "account" && <AccountPage />}
      {!isBuiltinAppPage(page) && (
        <div style={{ padding: 24 }}>
          <h1 style={{ color: "var(--text, #1f2937)" }}>{page}</h1>
          <p style={{ color: "var(--text, #6b7280)", margin: "0 0 8px" }}>{t("app.customTab.title")}</p>
          <p style={{ color: "var(--text, #6b7280)", margin: 0 }}>{t("app.customTab.body")}</p>
        </div>
      )}
    </AppLayout>
    {!emailLayout.standalone ? <CustomerProfileReturnBar page={page} onNavigate={setPage} /> : null}
    </SandboxTrainingProvider>
    </GlobalAssistantProvider>
    </SetupWizardProvider>
    </JobTypesModalProvider>
  )
}

function App() {
  if (typeof window !== "undefined") normalizePasswordRecoveryUrlInBrowser()
  const { refetchProfile, user, role, loading: authLoading } = useAuth()
  const initialView = readInitialAppView()
  const [view, setView] = useState<View>(initialView)
  const [signupPackagePreset, setSignupPackagePreset] = useState<string | null>(null)
  const [loginError, setLoginError] = useState("")
  const loginIntentRef = useRef<"admin" | "contractor" | null>(loginIntentFromInitialView(initialView))
  /** Prevents hash strip after login from bouncing view back to home via syncViewFromHash. */
  const completingLoginRef = useRef(false)
  const viewRef = useRef(view)
  viewRef.current = view
  const rawPathname = typeof window !== "undefined" ? window.location.pathname : "/"
  const pathname = rawPathname.toLowerCase()
  const hostname = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : ""
  const customDomainSlug = (() => {
    const host = hostname.replace(/^www\./, "").split(":")[0] || ""
    const map: Record<string, string> = {
      "hairplumbing.com": "hairplumbing",
    }
    return map[host] || null
  })()

  useEffect(() => {
    if (typeof window === "undefined") return
    const p = window.location.pathname.toLowerCase()
    if (p === "/pricing") {
      recordMarketingPageView("pricing", p)
      return
    }
    if (p === "/about") {
      recordMarketingPageView("about", p)
      return
    }
    if (p === "/signup") {
      recordMarketingPageView("signup", p)
      return
    }
    if (p === "/trial") {
      recordMarketingPageView("trial", p)
      return
    }
    const bizMatch = /^\/([^/]+)\/?$/i.exec(p)
    if (bizMatch) {
      const slug = decodeURIComponent(bizMatch[1] || "").trim().toLowerCase()
      if (slug && !isReservedBusinessWebProfileSlug(slug)) {
        recordMarketingPageView(`profile:${slug}`, p)
        return
      }
    }

    const viewKeys: Partial<Record<View, string>> = {
      home: "home",
      about: "about",
      pricing: "pricing",
      signup: "signup",
      demo: "demo",
      training: "training",
    }
    const key = viewKeys[view]
    if (key) recordMarketingPageView(key)
  }, [view])

  useEffect(() => {
    try {
      prepareAppDeepLinkHash()

      const path = window.location.pathname.toLowerCase().replace(/\/+$/, "") || "/"
      if (path === "/admin-login") {
        beginAdminLogin(loginIntentRef)
        setView("admin-login")
        return
      }

      const advisor = sessionStorage.getItem(SIGNUP_OPEN_PRODUCT_ADVISOR_KEY)
      if (advisor === "1") {
        setView("signup")
        return
      }
      if (isAdminLoginRouteHash()) {
        beginAdminLogin(loginIntentRef)
        setView("admin-login")
        return
      }
      const raw = sessionStorage.getItem(SIGNUP_PRODUCT_PACKAGE_STORAGE_KEY)
      if (!raw) return
      sessionStorage.removeItem(SIGNUP_PRODUCT_PACKAGE_STORAGE_KEY)
      if (PRODUCT_PACKAGE_IDS.includes(raw as ProductPackageId)) {
        setSignupPackagePreset(raw)
        setView("signup")
      }
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    const syncViewFromHash = () => {
      if (completingLoginRef.current) return
      const hash = window.location.hash
      if (hasAppNavDeepLink(hash)) return
      if (isAdminLoginRouteHash(hash)) {
        beginAdminLogin(loginIntentRef)
        setView("admin-login")
        return
      }
      if (isContractorLoginRouteHash(hash)) {
        loginIntentRef.current = "contractor"
        setView("login")
        return
      }
      // Do NOT bounce login → home when #/login is cleared. That race was sending
      // successful sign-ins back to the marketing page. Back uses setAppHomeRoute + setView.
    }
    window.addEventListener("hashchange", syncViewFromHash)
    return () => window.removeEventListener("hashchange", syncViewFromHash)
  }, [])

  /** Deep links like #/app/customers-email?standalone=1 must open the portal, not the marketing home page. */
  useEffect(() => {
    if (authLoading) return
    if (view === "admin" || view === "admin-login") return
    if (typeof window === "undefined" || !window.location.hash.startsWith(APP_NAV_PREFIX)) return
    const parsed = parseAppHash(window.location.hash)
    if (!parsed.page) return
    if (!user) {
      if (loginIntentRef.current === "admin" || isAdminLoginRouteHash()) return
      beginContractorLogin(loginIntentRef)
      setView("login")
      return
    }
    // #/app/* links always open the contractor portal (email pop-out, dashboard, etc.) — never the admin shell.
    if (shouldUseOfficeManagerPortal(role ?? "user")) setView("office")
    else setView("app")
  }, [authLoading, user, role, view])

  // No auto-redirect when logged in: if the user navigates to home, they stay on home and can choose to open a portal or log in as someone else.

  const ctaMatch = /^\/(?:cta|embed\/lead)\/([^/]+)\/?$/i.exec(pathname)

  if (pathname === "/followthru" || pathname === "/followthru/") {
    return <FollowThruApp />
  }

  // Platform conference portal — must run before custom-domain and /:slug business sites.
  if (pathname === "/conference" || pathname === "/conference/") {
    return <ConferencePortalPage />
  }
  const conferenceInviteMatch = /^\/conference\/([^/]+)\/?$/i.exec(rawPathname)
  if (conferenceInviteMatch) {
    const inviteToken = decodeURIComponent(conferenceInviteMatch[1] || "").replace(/[.…),;:!?>\]}'"]+$/g, "").trim()
    if (inviteToken) return <ConferencePortalPage inviteToken={inviteToken} />
  }

  // Client domains on this Vercel project → hosted business site (not Tradesman marketing).
  if (customDomainSlug) {
    const subMatch = /^\/(about|contact)\/?$/i.exec(pathname)
    if (subMatch) {
      return (
        <PublicBusinessWebProfilePage
          slug={customDomainSlug}
          page={(subMatch[1] || "about").toLowerCase() as "about" | "contact"}
        />
      )
    }
    const customPageMatch = /^\/page\/([^/]+)\/?$/i.exec(pathname)
    if (customPageMatch?.[1]) {
      const pageId = customPageMatch[1].toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40)
      if (pageId) {
        return <PublicBusinessWebProfilePage slug={customDomainSlug} page={`custom:${pageId}`} />
      }
    }
    return <PublicBusinessWebProfilePage slug={customDomainSlug} page="home" />
  }

  if (ctaMatch) {
    return <EmbedLeadPage slug={decodeURIComponent(ctaMatch[1] || "")} />
  }

  if (pathname === "/reset-password") {
    return <ResetPasswordPage onDone={() => { window.history.replaceState(null, "", "/"); window.location.assign("/") }} />
  }

  if (pathname === "/accept-invite") {
    return <AcceptTeamInvitePage />
  }

  if (pathname === "/website-builder-preview") {
    return <WebsiteBuilderPopoutPage />
  }

  const soleLegalMatch = /^\/sole\/legal\/([a-z0-9-]+)\/?$/.exec(pathname)
  if (soleLegalMatch) {
    return <SoleLegalPage slug={soleLegalMatch[1] || ""} />
  }

  if (pathname === "/privacy") {
    return <PrivacyPage />
  }
  if (pathname === "/account-deletion") {
    return <AccountDeletionPage />
  }
  if (pathname === "/terms") {
    return <TermsPage />
  }
  if (pathname === "/sms-consent" || pathname === "/sms") {
    return <SmsConsentPage />
  }
  if (pathname === "/about") {
    return <AboutUsPage onBack={() => (window.location.href = "/")} />
  }
  if (pathname === "/home-preview" || pathname.startsWith("/home-preview/")) {
    return (
      <MarketingHomePreviewPage
        onLogin={() => {
          window.location.href = "/"
        }}
        onTrial={() => {
          window.location.href = "/trial"
        }}
        onPricing={() => {
          window.location.href = "/pricing"
        }}
      />
    )
  }
  if (pathname === "/pricing") {
    if (isIosNativeApp()) {
      return (
        <IosBusinessSignInOnly
          onLogin={() => {
            window.location.href = "/#/login"
          }}
        />
      )
    }
    return (
      <PricingPage
        onBack={() => {
          window.location.href = "/"
        }}
        onSignup={() => {
          window.location.href = "/signup"
        }}
        onSignupWithPackage={(packageId) => {
          try {
            sessionStorage.setItem(SIGNUP_PRODUCT_PACKAGE_STORAGE_KEY, packageId)
          } catch {
            /* ignore */
          }
          window.location.href = "/signup"
        }}
        onHelpDecidingProduct={() => {
          try {
            sessionStorage.setItem(SIGNUP_OPEN_PRODUCT_ADVISOR_KEY, "1")
          } catch {
            /* ignore */
          }
          window.location.href = "/signup"
        }}
      />
    )
  }
  if (pathname === "/trial") {
    if (isIosNativeApp()) {
      return (
        <IosBusinessSignInOnly
          onLogin={() => {
            window.location.href = "/#/login"
          }}
        />
      )
    }
    return (
      <TrainingPage
        onBack={() => {
          window.location.href = "/"
        }}
        onLogin={() => {
          window.location.href = "/#/login"
        }}
      />
    )
  }
  if (pathname === "/signup") {
    if (isIosNativeApp()) {
      return (
        <IosBusinessSignInOnly
          onLogin={() => {
            window.location.href = "/#/login"
          }}
        />
      )
    }
    return <SignupRoutePage />
  }

  const voiceStudioMatch = /^\/voice-studio\/([^/]+)\/?$/i.exec(rawPathname)
  if (voiceStudioMatch) {
    const publicToken = decodeURIComponent(voiceStudioMatch[1] || "").replace(/[.…),;:!?>\]}'"]+$/g, "").trim()
    if (publicToken) return <VoicePromptStudioPage publicToken={publicToken} />
  }

  // E-sign tokens — use original path (pathname is lowercased for other routes).
  const esignMatch = /^\/e\/([^/]+)\/?$/i.exec(rawPathname)
  if (esignMatch) {
    let esignToken = decodeURIComponent(esignMatch[1] || "").trim()
    // SMS/email clients sometimes append punctuation or an ellipsis when linkifying.
    esignToken = esignToken.replace(/[.…]+$/g, "").replace(/[),.;:!?>\]}'"]+$/g, "").trim()
    const hexOnly = esignToken.match(/[a-f0-9]{16,64}/i)?.[0]
    if (hexOnly) esignToken = hexOnly.toLowerCase()
    if (esignToken) return <EstimateEsignPage token={esignToken} />
  }

  const businessWebProfileSubMatch = /^\/([^/]+)\/(about|contact)\/?$/i.exec(pathname)
  if (businessWebProfileSubMatch) {
    const slug = decodeURIComponent(businessWebProfileSubMatch[1] || "").trim().toLowerCase()
    const sub = (businessWebProfileSubMatch[2] || "").toLowerCase() as "about" | "contact"
    if (!isReservedBusinessWebProfileSlug(slug) && (sub === "about" || sub === "contact")) {
      return <PublicBusinessWebProfilePage slug={slug} page={sub} />
    }
  }

  const businessWebProfileCustomMatch = /^\/([^/]+)\/page\/([^/]+)\/?$/i.exec(pathname)
  if (businessWebProfileCustomMatch) {
    const slug = decodeURIComponent(businessWebProfileCustomMatch[1] || "").trim().toLowerCase()
    const pageId = decodeURIComponent(businessWebProfileCustomMatch[2] || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 40)
    if (!isReservedBusinessWebProfileSlug(slug) && pageId) {
      return <PublicBusinessWebProfilePage slug={slug} page={`custom:${pageId}`} />
    }
  }

  const businessWebProfileMatch = /^\/([^/]+)\/?$/i.exec(pathname)
  if (businessWebProfileMatch) {
    const slug = decodeURIComponent(businessWebProfileMatch[1] || "").trim().toLowerCase()
    if (!isReservedBusinessWebProfileSlug(slug)) {
      return <PublicBusinessWebProfilePage slug={slug} page="home" />
    }
  }

  const handleLoginSuccess = useCallback(async (r: UserRole) => {
    completingLoginRef.current = true
    setLoginError("")
    const intent = resolveLoginIntent(viewRef.current, loginIntentRef)

    const enterPortal = (next: View) => {
      // Set portal view FIRST; clear login hash after without bouncing home.
      loginIntentRef.current = null
      setView(next)
      try {
        stripLoginRouteHash()
      } catch {
        /* ignore */
      }
      window.setTimeout(() => {
        completingLoginRef.current = false
      }, 1500)
    }

    if (intent === "admin") {
      if (!isAdminPortalRole(r)) {
        const { role: refetched, error: fetchErr } = await refetchProfile()
        if (isAdminPortalRole(refetched)) {
          enterPortal("admin")
          return
        }
        completingLoginRef.current = false
        const roleLabel = refetched ?? "none"
        const errDetail = fetchErr ? ` Profile fetch error: ${fetchErr}` : ""
        setLoginError(
          `This account is not an admin. (App sees role: ${roleLabel}.${errDetail} In Supabase Table Editor → profiles, ensure this account's row has role = admin.)`,
        )
        return
      }
      enterPortal("admin")
      return
    }

    if (intent === "contractor") {
      enterPortal(shouldUseOfficeManagerPortal(r) ? "office" : "app")
      return
    }

    if (isAdminPortalRole(r)) enterPortal("admin")
    else if (shouldUseOfficeManagerPortal(r)) enterPortal("office")
    else enterPortal("app")
  }, [refetchProfile])

  if (view === "home") {
    if (isIosNativeApp()) {
      return (
        <LoginPage
          isAdminLogin={false}
          onSuccess={handleLoginSuccess}
          onBack={() => {
            beginContractorLogin(loginIntentRef)
            setView("login")
            setLoginError("")
          }}
          onGoToSignup={() => undefined}
        />
      )
    }
    return (
      <MarketingHomePage
        onLogin={() => { beginContractorLogin(loginIntentRef); setView("login"); setLoginError("") }}
        onSignup={() => {
          window.location.href = "/signup"
        }}
        onTrial={() => {
          window.location.href = "/trial"
        }}
        onAboutUs={() => setView("about")}
        onPricing={() => setView("pricing")}
      />
    )
  }

  if (view === "demo") {
    return <DemoPage onBack={() => setView("home")} />
  }

  if (view === "training") {
    return (
      <TrainingPage
        onBack={() => setView("home")}
        onLogin={() => {
          beginContractorLogin(loginIntentRef)
          setView("login")
          setLoginError("")
        }}
      />
    )
  }

  if (view === "signup") {
    if (isIosNativeApp()) {
      return (
        <IosBusinessSignInOnly
          onLogin={() => {
            beginContractorLogin(loginIntentRef)
            setView("login")
            setLoginError("")
          }}
        />
      )
    }
    return (
      <SignupPage
        onBack={() => {
          setSignupPackagePreset(null)
          setView("home")
        }}
        initialProductPackage={signupPackagePreset}
      />
    )
  }

  if (view === "pricing") {
    if (isIosNativeApp()) {
      return (
        <IosBusinessSignInOnly
          onLogin={() => {
            beginContractorLogin(loginIntentRef)
            setView("login")
            setLoginError("")
          }}
        />
      )
    }
    return (
      <PricingPage
        onBack={() => setView("home")}
        onSignup={() => {
          window.location.href = "/signup"
        }}
        onSignupWithPackage={(packageId) => {
          setSignupPackagePreset(packageId)
          setView("signup")
        }}
        onHelpDecidingProduct={() => {
          setSignupPackagePreset(null)
          try {
            sessionStorage.setItem(SIGNUP_OPEN_PRODUCT_ADVISOR_KEY, "1")
          } catch {
            /* ignore */
          }
          setView("signup")
        }}
      />
    )
  }

  if (view === "about") {
    return <AboutUsPage onBack={() => setView("home")} />
  }

  if (view === "login" || view === "admin-login") {
    return (
      <>
        {loginError && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, padding: 12, background: "#fecaca", color: "#991b1b", textAlign: "center", zIndex: 10000 }}>
            {loginError}
          </div>
        )}
        <LoginPage
          isAdminLogin={view === "admin-login"}
          onSuccess={handleLoginSuccess}
          onBack={() => {
            endLoginFlow(loginIntentRef)
            setAppHomeRoute()
            setView("home")
            setLoginError("")
          }}
          onGoToSignup={() => {
            if (isIosNativeApp()) return
            setSignupPackagePreset(null)
            setLoginError("")
            endLoginFlow(loginIntentRef)
            window.location.assign("/signup")
          }}
        />
      </>
    )
  }

  if (view === "admin") {
    return (
      <ErrorBoundary
        fallback={
          <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16, fontFamily: "sans-serif" }}>
            <h1 style={{ color: "#b91c1c", margin: 0 }}>Something went wrong in the admin portal</h1>
            <p style={{ color: "#6b7280", margin: 0 }}>Check the browser console for details.</p>
            <button
              type="button"
              onClick={() => {
                window.location.assign("/")
              }}
              style={{ padding: "10px 20px", background: "#f97316", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 600 }}
            >
              Back to home
            </button>
          </div>
        }
      >
        <AdminPortalWithAssistantTrain setView={setView} />
      </ErrorBoundary>
    )
  }

  if (view === "office" || view === "app") {
    return <ContractorPortal initialShell={view === "office" ? "office" : "user"} setView={setView} />
  }

  return null
}

export default App
