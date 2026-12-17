/**
 * V2 Admin Portal subscription packages.
 * Templates stay in this browser until a shared table is added at deploy time.
 * Applying a template writes the user's existing `profiles.portal_config`.
 */
import {
  ACCOUNT_PORTAL_SECTIONS,
  ADMIN_PORTAL_TAB_CATALOG_IDS,
  LEGACY_OPERATIONS_TAB_IDS,
  TAB_ID_LABELS,
  V2_DEPRECATED_PORTAL_TAB_IDS,
  getAccountSectionVisible,
  isPortalTabVisibleInV2,
  operationsSubModuleEnabled,
  type OperationsSubModuleId,
  type PortalConfig,
} from "../types/portal-builder"

export type V2SubscriptionTemplate = {
  id: string
  name: string
  priceLabel: string
  notes: string
  enabledFeatureIds: string[]
  updatedAt: string
}

export type V2PortalFeature = {
  id: string
  kind: "tab" | "myt" | "ops"
  label: string
  group: "Sidebar tabs" | "My T options" | "Operations modules"
}

const STORAGE_KEY = "tradesman.adminV2.subscriptionTemplates.v1"

const EXCLUDED_TAB_IDS = new Set<string>([...V2_DEPRECATED_PORTAL_TAB_IDS, ...LEGACY_OPERATIONS_TAB_IDS])

const TAB_ORDER = [
  "dashboard",
  "voicemail-box",
  "customers",
  "quotes",
  "operations",
  "calendar",
  "payments",
  "growth",
  "website",
  "business-workflow",
  "organization-chart",
  "reporting",
  "account",
  "tech-support",
]

const OPS_MODULES: { id: OperationsSubModuleId; label: string }[] = [
  { id: "work_orders", label: "Work orders" },
  { id: "purchase_orders", label: "Purchase orders" },
  { id: "invoicing", label: "Invoicing" },
  { id: "inventory", label: "Inventory" },
  { id: "team_management", label: "Team management" },
]

export const V2_VOICE_TEMPLATE_ID = "voice-voicemail-hosting"
export const V2_FULL_PORTAL_TEMPLATE_ID = "full-current-portal"

function sortTabIds(ids: string[]): string[] {
  const rank = new Map(TAB_ORDER.map((id, index) => [id, index]))
  return [...ids].sort((a, b) => (rank.get(a) ?? 500) - (rank.get(b) ?? 500) || a.localeCompare(b))
}

export function v2BuilderTabIds(): string[] {
  return sortTabIds(ADMIN_PORTAL_TAB_CATALOG_IDS.filter((id) => !EXCLUDED_TAB_IDS.has(id)))
}

function tabLabel(tabId: string): string {
  if (tabId === "account") return "Account (My T)"
  return TAB_ID_LABELS[tabId] ?? tabId
}

export function v2PortalFeatures(): V2PortalFeature[] {
  const tabs: V2PortalFeature[] = v2BuilderTabIds().map((tabId) => ({
    id: `tab:${tabId}`,
    kind: "tab",
    label: tabLabel(tabId),
    group: "Sidebar tabs",
  }))
  const myt: V2PortalFeature[] = ACCOUNT_PORTAL_SECTIONS.map((section) => ({
    id: `myt:${section.id}`,
    kind: "myt",
    label: section.label,
    group: "My T options",
  }))
  const ops: V2PortalFeature[] = OPS_MODULES.map((mod) => ({
    id: `ops:${mod.id}`,
    kind: "ops",
    label: mod.label,
    group: "Operations modules",
  }))
  return [...tabs, ...myt, ...ops]
}

export function blankV2Template(): V2SubscriptionTemplate {
  return {
    id: "",
    name: "",
    priceLabel: "",
    notes: "",
    enabledFeatureIds: ["tab:dashboard", "tab:account"],
    updatedAt: "",
  }
}

function fullFeatureIds(): string[] {
  return v2PortalFeatures().map((feature) => feature.id)
}

function voiceFeatureIds(): string[] {
  return ["tab:dashboard", "tab:account", "tab:voicemail-box", "myt:voicemail", "myt:call_forwarding"]
}

function seedTemplates(): V2SubscriptionTemplate[] {
  const now = new Date().toISOString()
  return [
    {
      id: V2_VOICE_TEMPLATE_ID,
      name: "Voice and voicemail hosting",
      priceLabel: "",
      notes:
        "Example package. Keeps Dashboard and Account so forwarding and voicemail stay reachable. Every other current tab and My T section is off. Set the price, save, then apply it to the user.",
      enabledFeatureIds: voiceFeatureIds(),
      updatedAt: now,
    },
    {
      id: V2_FULL_PORTAL_TEMPLATE_ID,
      name: "Full current portal",
      priceLabel: "",
      notes: "Every current sidebar tab, My T section, and Operations module. Legacy tabs are not included.",
      enabledFeatureIds: fullFeatureIds(),
      updatedAt: now,
    },
  ]
}

type StoredTemplates = {
  version: 1
  seeded: boolean
  templates: V2SubscriptionTemplate[]
}

function emptyStore(): StoredTemplates {
  return { version: 1, seeded: true, templates: seedTemplates() }
}

export function loadV2SubscriptionTemplates(): V2SubscriptionTemplate[] {
  if (typeof localStorage === "undefined") return seedTemplates()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const initial = emptyStore()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
      return initial.templates
    }
    const parsed = JSON.parse(raw) as Partial<StoredTemplates>
    const templates = Array.isArray(parsed.templates) ? parsed.templates.filter(isTemplate) : []
    if (!parsed.seeded && templates.length === 0) {
      const initial = emptyStore()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
      return initial.templates
    }
    return templates
  } catch {
    return seedTemplates()
  }
}

function isTemplate(value: unknown): value is V2SubscriptionTemplate {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<V2SubscriptionTemplate>
  return typeof row.id === "string" && typeof row.name === "string" && Array.isArray(row.enabledFeatureIds)
}

export function saveV2SubscriptionTemplates(templates: V2SubscriptionTemplate[]): void {
  const payload: StoredTemplates = { version: 1, seeded: true, templates }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}

export function upsertV2SubscriptionTemplate(
  templates: V2SubscriptionTemplate[],
  draft: V2SubscriptionTemplate,
): V2SubscriptionTemplate[] {
  const next: V2SubscriptionTemplate = {
    ...draft,
    id: draft.id || `pkg-${Date.now()}`,
    name: draft.name.trim(),
    priceLabel: draft.priceLabel.trim(),
    notes: draft.notes.trim(),
    enabledFeatureIds: [...new Set(draft.enabledFeatureIds)],
    updatedAt: new Date().toISOString(),
  }
  const without = templates.filter((template) => template.id !== next.id)
  return [next, ...without]
}

export function featureIdsFromPortalConfig(config: PortalConfig | null | undefined): string[] {
  const ids: string[] = []
  for (const feature of v2PortalFeatures()) {
    if (feature.kind === "tab") {
      const tabId = feature.id.slice(4)
      if (isPortalTabVisibleInV2(tabId, config)) ids.push(feature.id)
    } else if (feature.kind === "myt") {
      const sectionId = feature.id.slice(4)
      if (getAccountSectionVisible(config ?? null, sectionId)) ids.push(feature.id)
    } else {
      const sub = feature.id.slice(4) as OperationsSubModuleId
      if (operationsSubModuleEnabled(sub, config)) ids.push(feature.id)
    }
  }
  return ids
}

export function applyV2TemplateToPortalConfig(
  previous: PortalConfig | null | undefined,
  template: Pick<V2SubscriptionTemplate, "id" | "name" | "priceLabel" | "enabledFeatureIds">,
): PortalConfig {
  const prev = previous ?? {}
  const enabled = new Set(template.enabledFeatureIds)
  const tabs: Record<string, boolean> = { ...(prev.tabs ?? {}) }
  for (const tabId of Object.keys(tabs)) tabs[tabId] = false
  for (const custom of prev.customTabs ?? []) tabs[custom.id] = false
  for (const tabId of ADMIN_PORTAL_TAB_CATALOG_IDS) {
    tabs[tabId] = EXCLUDED_TAB_IDS.has(tabId) ? false : enabled.has(`tab:${tabId}`)
  }
  const accountSections: Record<string, boolean> = {}
  for (const section of ACCOUNT_PORTAL_SECTIONS) {
    accountSections[section.id] = enabled.has(`myt:${section.id}`)
  }
  const operationsOn = enabled.has("tab:operations")
  const operations_modules: Partial<Record<OperationsSubModuleId, boolean>> = {}
  for (const mod of OPS_MODULES) {
    operations_modules[mod.id] = operationsOn && enabled.has(`ops:${mod.id}`)
  }
  return {
    ...prev,
    tabs,
    accountSections,
    show_legacy_contractor_leads_conversations: false,
    enable_growth_tab: enabled.has("tab:growth"),
    enable_operations_tab: operationsOn,
    enable_work_orders_tab: false,
    enable_purchase_orders_tab: false,
    enable_parts_inventory_tab: false,
    corporate_package: operationsOn ? prev.corporate_package === true : false,
    estimate_tools_only_package: false,
    operations_modules,
    v2_subscription: {
      templateId: template.id || null,
      name: template.name.trim() || "Custom package",
      priceLabel: template.priceLabel.trim(),
      appliedAt: new Date().toISOString(),
    },
  }
}

export function toggleV2Feature(enabledFeatureIds: string[], featureId: string): string[] {
  const turningOff = enabledFeatureIds.includes(featureId)
  let next = turningOff
    ? enabledFeatureIds.filter((id) => id !== featureId)
    : [...enabledFeatureIds, featureId]
  if (!turningOff && featureId.startsWith("ops:") && !next.includes("tab:operations")) {
    next = [...next, "tab:operations"]
  }
  if (!turningOff && featureId.startsWith("myt:") && !next.includes("tab:account")) {
    next = [...next, "tab:account"]
  }
  if (turningOff && featureId === "tab:operations") {
    next = next.filter((id) => !id.startsWith("ops:"))
  }
  if (turningOff && featureId === "tab:account") {
    next = next.filter((id) => !id.startsWith("myt:"))
  }
  return next
}
