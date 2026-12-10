import { useEffect, useMemo, useState, type CSSProperties } from "react"
import WorkOrdersPage from "../work-orders/WorkOrdersPage"
import PurchaseOrdersPage from "../purchase-orders/PurchaseOrdersPage"
import PartsInventoryPage from "../parts-inventory/PartsInventoryPage"
import CalendarTeamManagementPanel from "../calendar/CalendarTeamManagementPanel"
import { theme } from "../../styles/theme"
import { useLocale } from "../../i18n/LocaleContext"
import { useAuth } from "../../contexts/AuthContext"
import { usePortalViewOptional, useEffectiveUserId, useEffectivePortalConfig, useEffectiveViewRole } from "../../contexts/PortalViewContext"
import { isSandboxDemoUserId } from "../../lib/sandboxDemoTeam"
import { useManagedByOfficeManager } from "../../hooks/useManagedByOfficeManager"
import { useManagedOmCalendarPolicy } from "../../hooks/useManagedOmCalendarPolicy"
import { omCalendarPolicyNavContext, operationsSubModuleAllowedByPolicy } from "../../lib/teamCalendarPolicy"
import { isOfficeManagerLikeRole } from "../../lib/profileRoles"
import { useOfficeManagerScopeOptional } from "../../contexts/OfficeManagerScopeContext"
import { operationsSubModuleEnabled, type OperationsSubModuleId } from "../../types/portal-builder"
import OperationsDocumentSearchPanel from "../../components/OperationsDocumentSearchPanel"
import FieldOpsPanel from "../../components/FieldOpsPanel"
import CustomReceiptModal from "../../components/CustomReceiptModal"
import InvoicesWorkspace from "../invoices/InvoicesWorkspace"
import { supabase } from "../../lib/supabase"
import { consumeCustomReceiptCustomerPrefill, consumeOpenCustomReceiptModal } from "../../lib/workflowNavigation"

export type OperationsPageProps = {
  setPage?: (page: string) => void
  initialTab?: OperationsSubModuleId
}

const subNavBtn = (active: boolean): CSSProperties => ({
  padding: "10px 14px",
  borderRadius: 10,
  border: active ? "1px solid #0ea5e9" : `1px solid ${theme.border}`,
  background: active ? "linear-gradient(160deg, #e0f2fe 0%, #f8fafc 75%)" : "#fff",
  color: theme.text,
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textAlign: "left",
})

export default function OperationsPage({ setPage, initialTab = "work_orders" }: OperationsPageProps) {
  const { t } = useLocale()
  const { user } = useAuth()
  const portalConfig = useEffectivePortalConfig()
  const scopeCtx = useOfficeManagerScopeOptional()
  const managedByOfficeManager = useManagedByOfficeManager()
  const omCalendarPolicy = useManagedOmCalendarPolicy()
  const portalView = usePortalViewOptional()
  const effectiveUserId = useEffectiveUserId()
  const effectiveViewRole = useEffectiveViewRole()
  const viewAsDemoUserId =
    portalView?.showViewBar && portalView.targetUserId && isSandboxDemoUserId(portalView.targetUserId)
      ? portalView.targetUserId
      : null
  const omPolicyNavContext = omCalendarPolicyNavContext(viewAsDemoUserId, managedByOfficeManager)
  const isOfficeManagerOrAdmin = isOfficeManagerLikeRole(effectiveViewRole)

  const enabledTabs = useMemo(() => {
    const all: OperationsSubModuleId[] = ["work_orders", "purchase_orders", "invoicing", "inventory", "team_management"]
    return all.filter((id) => {
      if (id === "team_management") {
        return isOfficeManagerOrAdmin && operationsSubModuleEnabled(id, portalConfig)
      }
      if (!operationsSubModuleEnabled(id, portalConfig)) return false
      return operationsSubModuleAllowedByPolicy(id, omCalendarPolicy, omPolicyNavContext)
    })
  }, [portalConfig, isOfficeManagerOrAdmin, omCalendarPolicy, omPolicyNavContext])

  const [tab, setTab] = useState<OperationsSubModuleId>(() =>
    enabledTabs.includes(initialTab) ? initialTab : enabledTabs[0] ?? "work_orders",
  )
  const [showDocumentSearch, setShowDocumentSearch] = useState(false)
  const [showFieldOps, setShowFieldOps] = useState(false)
  const [showCustomReceipt, setShowCustomReceipt] = useState(false)
  const [customReceiptPrefillCustomerId, setCustomReceiptPrefillCustomerId] = useState<string | null>(null)

  useEffect(() => {
    const cid = consumeCustomReceiptCustomerPrefill()
    if (cid) {
      setCustomReceiptPrefillCustomerId(cid)
      setShowDocumentSearch(false)
      setShowCustomReceipt(true)
      setShowFieldOps(false)
      return
    }
    if (consumeOpenCustomReceiptModal()) {
      setCustomReceiptPrefillCustomerId(null)
      setShowDocumentSearch(false)
      setShowCustomReceipt(true)
      setShowFieldOps(false)
    }
  }, [])

  const activeTab = enabledTabs.includes(tab) ? tab : enabledTabs[0] ?? "work_orders"

  const labels: Record<OperationsSubModuleId, string> = {
    work_orders: t("nav.work_orders"),
    purchase_orders: t("nav.purchase_orders"),
    invoicing: t("nav.invoicing"),
    inventory: t("nav.inventory"),
    team_management: t("nav.team_management"),
  }

  if (enabledTabs.length === 0) {
    return (
      <div style={{ padding: 24, maxWidth: 720 }}>
        <h1 style={{ margin: "0 0 8px", color: theme.text }}>{t("nav.operations")}</h1>
        <p style={{ margin: 0, color: "#64748b", lineHeight: 1.5 }}>{t("operations.notEnabled")}</p>
      </div>
    )
  }

  const roster =
    scopeCtx?.clients?.length && effectiveUserId
      ? scopeCtx.clients
      : effectiveUserId
        ? [{ userId: effectiveUserId, label: "My account", email: user?.email ?? null, clientId: null, isSelf: true }]
        : []

  return (
    <div style={{ display: "grid", gap: 16, padding: "8px 0 24px" }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 22, color: theme.text }}>{t("nav.operations")}</h1>
        {t("operations.intro") ? (
          <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.45 }}>{t("operations.intro")}</p>
        ) : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {enabledTabs.map((id) => (
          <button
            key={id}
            type="button"
            style={subNavBtn(!showDocumentSearch && !showCustomReceipt && !showFieldOps && activeTab === id)}
            onClick={() => {
              setTab(id)
              setShowDocumentSearch(false)
              setShowCustomReceipt(false)
              setShowFieldOps(false)
            }}
          >
            {labels[id]}
          </button>
        ))}
        <button
          type="button"
          style={subNavBtn(showDocumentSearch)}
          onClick={() => {
            setShowDocumentSearch(true)
            setShowCustomReceipt(false)
            setShowFieldOps(false)
          }}
        >
          Document search
        </button>
        <button
          type="button"
          style={subNavBtn(showCustomReceipt)}
          onClick={() => {
            setCustomReceiptPrefillCustomerId(null)
            setShowDocumentSearch(false)
            setShowCustomReceipt(true)
            setShowFieldOps(false)
          }}
        >
          Custom receipt
        </button>
        <button
          type="button"
          style={subNavBtn(showFieldOps)}
          onClick={() => {
            setShowFieldOps(true)
            setShowDocumentSearch(false)
            setShowCustomReceipt(false)
          }}
        >
          Maintenance & expenses
        </button>
        {setPage ? (
          <button type="button" style={subNavBtn(false)} onClick={() => setPage("reporting")}>
            Reports
          </button>
        ) : null}
      </div>

      <div style={{ borderTop: `1px solid ${theme.border}`, paddingTop: 8 }}>
        {showFieldOps ? (
          <FieldOpsPanel supabase={supabase} userId={effectiveUserId} />
        ) : showDocumentSearch ? (
          <OperationsDocumentSearchPanel userId={effectiveUserId} setPage={setPage} />
        ) : showCustomReceipt ? (
          <CustomReceiptModal
            open
            variant="inline"
            onClose={() => {
              setShowCustomReceipt(false)
              setCustomReceiptPrefillCustomerId(null)
            }}
            supabase={supabase}
            userId={effectiveUserId}
            initialCustomerId={customReceiptPrefillCustomerId}
          />
        ) : (
          <>
            {activeTab === "work_orders" ? <WorkOrdersPage setPage={setPage} embedded /> : null}
            {activeTab === "purchase_orders" ? <PurchaseOrdersPage setPage={setPage} embedded /> : null}
            {activeTab === "inventory" ? <PartsInventoryPage setPage={setPage} embedded /> : null}
            {activeTab === "invoicing" ? <InvoicesWorkspace supabase={supabase} userId={effectiveUserId} setPage={setPage} /> : null}
            {activeTab === "team_management" && effectiveUserId ? (
              <CalendarTeamManagementPanel
                officeManagerUserId={effectiveUserId}
                viewerUserId={effectiveUserId}
                roster={roster}
                managedOnly={(scopeCtx?.clients ?? []).filter((c) => !c.isSelf)}
                onOpenTimeClockWorkspace={setPage ? () => setPage("calendar") : undefined}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
