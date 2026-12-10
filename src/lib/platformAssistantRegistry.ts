/**
 * Platform assistant intent registry (Phase 1).
 * Single source for navigation (intent 1) and configuration wizards (intent 2).
 * Catalog text is reused for Phase 2 LLM routing.
 */

import { TAB_ID_LABELS, USER_PORTAL_TAB_IDS, OFFICE_PORTAL_TAB_IDS } from "../types/portal-builder"
import { SETUP_MINI_WIZARDS, type SetupMiniWizardDef, type SetupMiniWizardId } from "./setupGuideWizards"
import type { ClientPackageContext } from "./clientPackageContext"
import { buildClientPackageAssistantSummary } from "./clientPackageContext"

export type PlatformAssistantPlatform = "user" | "office_manager" | "admin"

export type AdminPanelId =
  | "ops"
  | "traffic"
  | "campaigns"
  | "google_reserve"
  | "voice_studio"
  | "conference"
  | "signup"
  | "communications"
  | "users"
  | "billing"
  | "portal"
  | "tickets"
  | "about"
  | "sole"
  | "v2"

export type PlatformPageIntent = {
  kind: "page"
  page: string
  label: string
  /** Shown in clarify / LLM catalog */
  description: string
  platforms: PlatformAssistantPlatform[]
  patterns: RegExp[]
  /** When set, only match if tab is in the user's visible portal tabs */
  requiresTab?: boolean
}

export type PlatformWizardIntent = {
  kind: "wizard"
  wizardId: SetupMiniWizardId
  def: SetupMiniWizardDef
  patterns: RegExp[]
}

export type PlatformAdminIntent = {
  kind: "admin"
  panel: AdminPanelId
  label: string
  description: string
  patterns: RegExp[]
}

export const ADMIN_PANEL_LABELS: Record<AdminPanelId, string> = {
  ops: "Ops inbox & reporting",
  traffic: "Site traffic",
  campaigns: "Ads & campaigns",
  google_reserve: "Google Reserve",
  voice_studio: "Voice Prompt Studio",
  conference: "Conference line",
  signup: "Sign up requirements",
  communications: "Routing & Access",
  users: "Users & office managers",
  billing: "Billing & payments (admin)",
  portal: "Portal builder",
  tickets: "Trouble tickets",
  about: "About us (admin)",
  sole: "SOLE workspace",
  v2: "V2 Admin Portal",
}

/** Pages the assistant can open inside the user / office manager app shell. */
export const PLATFORM_PAGE_INTENTS: PlatformPageIntent[] = [
  {
    kind: "page",
    page: "dashboard",
    label: "Dashboard",
    description: "Home, quick links, today’s work, platform assistant",
    platforms: ["user", "office_manager"],
    patterns: [/\bdashboard\b/i, /\bhome\b/i, /\bquick\s+links?\b/i, /\btoday\b/i],
  },
  {
    kind: "page",
    page: "customers",
    label: TAB_ID_LABELS.customers,
    description: "Customer list, SMS, automatic replies, lead scoring",
    platforms: ["user", "office_manager"],
    patterns: [
      /\bcustomers?\b/i,
      /\bclients?\b/i,
      /\bclient\s+list\b/i,
      /\bcustomer\s+list\b/i,
      /\bcustomer\s+(page|tab|section)\b/i,
      /\bleads?\b/i,
      /\bincoming\s+leads?\b/i,
      /\bconversations?\b/i,
      /\bmessage\s+threads?\b/i,
      /\binbox\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "quotes",
    label: "Estimates",
    description: "Quotes, estimates, library, line items, job types",
    platforms: ["user", "office_manager"],
    patterns: [
      /\bestimates?\b/i,
      /\bquotes?\b/i,
      /\bquote\s+tool\b/i,
      /\bpricing\b/i,
      /\bestimate\s+library\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "calendar",
    label: TAB_ID_LABELS.calendar,
    description: "Scheduling, calendar, appointments, jobs on calendar",
    platforms: ["user", "office_manager"],
    patterns: [
      /\bcalendar\b/i,
      /\bschedul(e|ing)\b/i,
      /\bappointments?\b/i,
      /\bjob\s+calendar\b/i,
      /\bavailability\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "payments",
    label: TAB_ID_LABELS.payments,
    description: "Payments, Helcim, billing portal",
    platforms: ["user", "office_manager"],
    patterns: [/\bpayments?\b/i, /\bbilling\b/i, /\bhelcim\b/i, /\binvoices?\b/i, /\bmerchant\b/i],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "account",
    label: TAB_ID_LABELS.account,
    description: "My T — business phone, call forwarding, voicemail, profile",
    platforms: ["user", "office_manager"],
    patterns: [
      /\bmy\s*t\b/i,
      /\baccount\b/i,
      /\bbusiness\s+(phone|line|number)\b/i,
      /\bprofile\b/i,
      /\bvoicemail\b/i,
      /\bcall\s+forward/i,
      /\bsettings?\b/i,
      /\bpreferences?\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "tech-support",
    label: TAB_ID_LABELS["tech-support"],
    description: "Technical support and help desk (replaces legacy Web Support tab)",
    platforms: ["user", "office_manager"],
    patterns: [
      /\btech(nical)?\s+support\b/i,
      /\bhelp\s+desk\b/i,
      /\bweb\s+support\b/i,
      /\bget\s+help\b/i,
      /\bcontact\s+support\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "operations",
    label: TAB_ID_LABELS.operations ?? "Operations",
    description: "Work orders, purchase orders, inventory, invoicing, team management",
    platforms: ["user", "office_manager"],
    patterns: [
      /\boperations\b/i,
      /\bwork\s+orders?\b/i,
      /\bpurchase\s+orders?\b/i,
      /\bparts?\s+inventory\b/i,
      /\binvoicing\b/i,
      /\bteam\s+management\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "organization-chart",
    label: TAB_ID_LABELS["organization-chart"],
    description: "Organization chart — roles and reporting lines",
    platforms: ["user", "office_manager"],
    patterns: [/\borganization\s+chart\b/i, /\borg\s+chart\b/i, /\breporting\s+lines?\b/i, /\bcompany\s+structure\b/i],
  },
  {
    kind: "page",
    page: "business-workflow",
    label: TAB_ID_LABELS["business-workflow"],
    description: "Business workflow editor — process steps, arrows, assigned users",
    platforms: ["user", "office_manager"],
    patterns: [
      /\bbusiness\s+workflow\b/i,
      /\bworkflow\s+editor\b/i,
      /\bprocess\s+map\b/i,
      /\bmy\s+business\s+workflow\b/i,
    ],
  },
  {
    kind: "page",
    page: "growth",
    label: TAB_ID_LABELS.growth,
    description: "Growth — SOLE Client applet to grant profile management, plus website, budget, and campaigns",
    platforms: ["user", "office_manager"],
    patterns: [
      /\bgrowth\b/i,
      /\blead\s+acquisition\b/i,
      /\bgoogle\s+business\b/i,
      /\bgbp\b/i,
      /\breview\s+campaign\b/i,
      /\bmarketing\s+roi\b/i,
      /\battribution\b/i,
    ],
    requiresTab: true,
  },
  {
    kind: "page",
    page: "reporting",
    label: "Reporting",
    description: "Variance reports, inspections, specialty reporting",
    platforms: ["user", "office_manager"],
    patterns: [/\breporting\b/i, /\breports?\b/i, /\bvariance\b/i, /\binspection\b/i, /\bspecialty\s+report/i],
  },
  {
    kind: "page",
    page: "insurance-options",
    label: "Insurance",
    description: "Insurance options (often from dashboard)",
    platforms: ["user", "office_manager"],
    patterns: [/\binsurance\b/i],
  },
]

/** Setup mini-wizards (intent 2 — configure). Patterns merged with each wizard def. */
export const PLATFORM_WIZARD_INTENTS: PlatformWizardIntent[] = SETUP_MINI_WIZARDS.map((def) => ({
  kind: "wizard" as const,
  wizardId: def.id,
  def,
  patterns: wizardPatternsForId(def.id),
}))

function wizardPatternsForId(id: SetupMiniWizardId): RegExp[] {
  switch (id) {
    case "customers_auto_replies":
      return [
        /\bautomatic\s+repl/i,
        /\bauto[\s-]?repl/i,
        /\breply\s+automation\b/i,
        /\bauto\s+response\b/i,
        /\blead\s+auto\s+repl/i,
      ]
    case "customers_lead_filters":
      return [
        /\blead\s+filter/i,
        /\bfilter\s+leads/i,
        /\bhot\s+lead/i,
        /\blead\s+scor/i,
        /\blead\s+alert/i,
        /\bscoring\s+rules?\b/i,
      ]
    case "estimates_line_items":
      return [
        /\bline\s+items?\b/i,
        /\bestimate\s+lines?\b/i,
        /\bprice\s+book\b/i,
        /\blibrary\s+lines?\b/i,
        /\breusable\s+lines?\b/i,
      ]
    case "estimates_job_types":
      return [/\bjob\s+types?\b/i, /\btypes?\s+of\s+jobs?\b/i, /\bestimate\s+job\s+type/i]
    case "scheduling_alerts":
      return [
        /\bschedul\w*\s+alerts?\b/i,
        /\bcalendar\s+alerts?\b/i,
        /\bjob\s+notifications?\b/i,
        /\bon[\s-]?the[\s-]?way\b/i,
        /\bpush\s+notifications?\b/i,
      ]
    case "scheduling_add_to_calendar":
      return [
        /\badd\s+to\s+calendar\b/i,
        /\bschedul\w*\s+a\s+job\b/i,
        /\bschedule\s+wizard\b/i,
        /\bbook\s+a\s+job\b/i,
        /\bnew\s+calendar\s+event\b/i,
      ]
    case "scheduling_receipt_template":
      return [
        /\breceipt\s+template\b/i,
        /\bcompletion\s+receipt/i,
        /\breceipt\s+wording\b/i,
        /\bjob\s+receipt\b/i,
      ]
    case "myt_call_forwarding":
      return [/\bcall\s+forward/i, /\bforward\s+calls?\b/i, /\bring\s+my\s+cell\b/i, /\bwhisper\b/i]
    case "myt_voicemail_greeting":
      return [/\bvoicemail\b/i, /\bgreeting\s+recording\b/i, /\bmissed\s+call\s+message\b/i, /\bgreeting\s+text\b/i]
    case "myt_call_screening":
      return [
        /\bcall\s+screen/i,
        /\bauto[\s-]?attendant\b/i,
        /\bivr\b/i,
        /\bscreen\s+calls?\b/i,
        /\bspam\s+screen/i,
        /\binbound\s+menu\b/i,
      ]
    case "operations_team_management":
      return [/\bteam\s+management\b/i, /\bassign\s+technicians?\b/i, /\bcrew\s+assign/i, /\btechnician\s+list\b/i]
    case "organization_chart":
      return [/\borganization\s+chart\b/i, /\borg\s+chart\b/i, /\bcompany\s+structure\b/i]
    case "business_workflow":
      return [/\bbusiness\s+workflow\b/i, /\bprocess\s+map\b/i, /\bworkflow\s+steps?\b/i]
    default:
      return []
  }
}

export const PLATFORM_ADMIN_INTENTS: PlatformAdminIntent[] = [
  {
    kind: "admin",
    panel: "ops",
    label: ADMIN_PANEL_LABELS.ops,
    description: "Ops inbox, reporting, and action items",
    patterns: [/\bops\s+inbox\b/i, /\bops\s+reporting\b/i, /\badmin\s+reporting\b/i],
  },
  {
    kind: "admin",
    panel: "traffic",
    label: ADMIN_PANEL_LABELS.traffic,
    description: "Marketing site traffic and referrers",
    patterns: [/\bsite\s+traffic\b/i, /\bweb\s+traffic\b/i, /\bpage\s+views?\b/i, /\bvisitor\s+stats?\b/i, /\banalytics\b/i],
  },
  {
    kind: "admin",
    panel: "google_reserve",
    label: ADMIN_PANEL_LABELS.google_reserve,
    description: "Manage client Reserve with Google merchant, calendar, Place ID, and feed readiness",
    patterns: [
      /\bgoogle\s+reserve\b/i,
      /\breserve\s+with\s+google\b/i,
      /\bactions\s+center\b/i,
      /\bgoogle\s+booking\b/i,
    ],
  },
  {
    kind: "admin",
    panel: "voice_studio",
    label: ADMIN_PANEL_LABELS.voice_studio,
    description: "Manage human voice scripts, secure recording links, and approved audio takes",
    patterns: [
      /\bvoice\s+(?:prompt\s+)?studio\b/i,
      /\baudio\s+prompts?\b/i,
      /\brecording\s+portal\b/i,
      /\bvoice\s+talent\b/i,
    ],
  },
  {
    kind: "admin",
    panel: "conference",
    label: ADMIN_PANEL_LABELS.conference,
    description: "Schedule a one-time dial-in conference on (863) 341-8778 and email or text the PIN",
    patterns: [/\bconference\s+line\b/i, /\bconference\s+call\b/i, /\bdial[\s-]?in\s+pin\b/i, /\b863[\s-]?341[\s-]?8778\b/],
  },
  {
    kind: "admin",
    panel: "portal",
    label: ADMIN_PANEL_LABELS.portal,
    description: "Configure portal tabs, controls, and options per user or audience",
    patterns: [
      /\bportal\s+builder\b/i,
      /\bportal\s+config/i,
      /\blow[\s-]?code\b/i,
      /\bcontrol\s+items?\b/i,
      /\bcustomize\s+portal\b/i,
      /\badmin\s+portal\b/i,
      /\bopen\s+admin\b/i,
      /\badmin\s+panel\b/i,
      /\bback\s+office\b/i,
    ],
  },
  {
    kind: "admin",
    panel: "users",
    label: ADMIN_PANEL_LABELS.users,
    description: "Manage users, office managers, and profiles",
    patterns: [/\busers?\s+and\s+office/i, /\boffice\s+managers?\b/i, /\bmanage\s+users?\b/i, /\buser\s+list\b/i],
  },
  {
    kind: "admin",
    panel: "communications",
    label: ADMIN_PANEL_LABELS.communications,
    description: "Routing, access, and communications settings",
    patterns: [/\brouting\b/i, /\baccess\s+control\b/i, /\bcommunications?\b/i],
  },
  {
    kind: "admin",
    panel: "signup",
    label: ADMIN_PANEL_LABELS.signup,
    description: "Sign-up requirements and onboarding rules",
    patterns: [/\bsign[\s-]?up\s+req/i, /\bonboarding\s+req/i, /\bregistration\s+req/i],
  },
  {
    kind: "admin",
    panel: "tickets",
    label: ADMIN_PANEL_LABELS.tickets,
    description: "Trouble tickets and support escalations",
    patterns: [/\btrouble\s+tickets?\b/i, /\bsupport\s+tickets?\b/i, /\bticket\s+queue\b/i],
  },
  {
    kind: "admin",
    panel: "billing",
    label: ADMIN_PANEL_LABELS.billing,
    description: "Admin billing and payments configuration",
    patterns: [/\badmin\s+billing\b/i, /\bplatform\s+billing\b/i, /\bmerchant\s+setup\b/i],
  },
  {
    kind: "admin",
    panel: "about",
    label: ADMIN_PANEL_LABELS.about,
    description: "About us content for the public site",
    patterns: [/\babout\s+us\b/i, /\bcompany\s+info\b/i],
  },
  {
    kind: "admin",
    panel: "sole",
    label: ADMIN_PANEL_LABELS.sole,
    description: "Tradesman workspace for sole@tradesman-us.com and marketing site logins",
    patterns: [/\bsole\b/i, /\bsole\s+workspace\b/i, /\bsole@tradesman/i],
  },
]

export const ASSISTANT_ADMIN_PANEL_STORAGE_KEY = "tradesman_assistant_admin_panel"

export function defaultTabIdsForPlatform(platform: PlatformAssistantPlatform): readonly string[] {
  if (platform === "office_manager") return OFFICE_PORTAL_TAB_IDS
  if (platform === "admin") return []
  return USER_PORTAL_TAB_IDS
}

/** Human + machine-readable catalog for clarify messages and Phase 2 LLM system context. */
export function buildPlatformAssistantCatalogText(ctx: {
  platform: PlatformAssistantPlatform
  availableTabIds?: string[]
  isAdmin?: boolean
  currentPage?: string
  selectedCustomerId?: string | null
  selectedCustomerName?: string | null
  selectedQuoteId?: string | null
  clientPackage?: ClientPackageContext | null
}): string {
  const lines: string[] = []
  lines.push("## Tradesman platform assistant — allowed actions")
  lines.push("")
  lines.push(`Current shell: **${ctx.platform}**${ctx.isAdmin ? " (user is admin)" : ""}.`)
  if (ctx.clientPackage) {
    lines.push(`Product package: **${ctx.clientPackage.packageLabel}**${ctx.clientPackage.isCorporate ? " (Corporate)" : ""}.`)
  }
  if (ctx.currentPage?.trim()) {
    lines.push(`Active tab: **${TAB_ID_LABELS[ctx.currentPage] ?? ctx.currentPage}** (\`${ctx.currentPage}\`). Prefer setup wizards on this tab when the user says “open” or “expand” without naming another area.`)
  }
  const selName = ctx.selectedCustomerName?.trim()
  if (ctx.selectedCustomerId?.trim() && selName) {
    lines.push(`Customer record open in UI: **${selName}** — prefer create_estimate / focus_customer_sms without repeating the name; use open_current_customer only to re-focus the row.`)
  }
  const quoteId = ctx.selectedQuoteId?.trim()
  if (quoteId) {
    lines.push(
      `Estimate open in UI (\`${quoteId.slice(0, 8)}…\`) — use **open_specialty_report** for "start report" / variance report (not navigate to Reporting).`,
    )
  }
  lines.push("")

  const tabSet = ctx.availableTabIds?.length ? new Set(ctx.availableTabIds) : null

  lines.push("### Navigate (open app tab)")
  for (const row of PLATFORM_PAGE_INTENTS) {
    if (!row.platforms.includes(ctx.platform) && ctx.platform !== "admin") continue
    if (tabSet && row.requiresTab && !tabSet.has(row.page)) continue
    const examples = row.patterns.slice(0, 2).map((p) => p.source.replace(/\\b/g, "").replace(/\\/g, ""))
    lines.push(`- **${row.label}** (\`${row.page}\`): ${row.description}. Say e.g. ${examples.join(", ")}.`)
  }

  lines.push("")
  lines.push("### Configure (setup mini-wizard)")
  for (const row of PLATFORM_WIZARD_INTENTS) {
    const d = row.def
    lines.push(`- **${d.label}** (\`${row.wizardId}\`): ${d.summary} Location: ${d.locationHint}.`)
  }

  lines.push("")
  lines.push("### Setup guide")
  lines.push("- **setup guide** / **initial setup** / **get started** — full Setup Guide wizard.")

  if (ctx.isAdmin || ctx.platform === "admin") {
    lines.push("")
    lines.push("### Admin portal (admin login only)")
    const seenAdmin = new Set<string>()
    for (const row of PLATFORM_ADMIN_INTENTS) {
      if (seenAdmin.has(row.panel)) continue
      seenAdmin.add(row.panel)
      lines.push(`- **${row.label}** (\`${row.panel}\`): ${row.description}`)
    }
    lines.push("- The in-app **Portal builder assistant** (separate chat) helps edit `controlItems` JSON per tab/control.")
  }

  lines.push("")
  lines.push("### Find customer (assistant)")
  lines.push("- “open customer Johnson”, “find client Mike”, “show customer Smith” — opens Customers and expands their record.")
  lines.push("- “last missed call”, “take me to the customer I missed a call for” — opens Customers and expands the most recent missed inbound call.")
  lines.push("- “this customer” / “expand this customer” — uses the customer row you have open on Customers.")

  lines.push("")
  lines.push("### Do work (customer + estimate + SMS)")
  lines.push("- Estimates: “create an estimate”, “open quote for Mike”, “new proposal for this customer”, “price this job”, “write up a bid”.")
  lines.push("- SMS: “text them”, “send a message”, “open SMS”, “reply by text” (opens compose; does not auto-send).")
  lines.push("- Customer: “open customer Johnson”, “find client Smith”; with someone on screen: “this customer”, “for them”.")
  lines.push("- Help: “what can I do here”, “help me on this screen”, “explain this”.")

  if (ctx.clientPackage) {
    lines.push("")
    lines.push(buildClientPackageAssistantSummary(ctx.clientPackage))
  }

  lines.push("")
  lines.push("### Not yet supported")
  lines.push("- Sending SMS automatically (opens compose only). Bulk actions.")
  return lines.join("\n")
}

export function suggestPhrasesForPlatform(platform: PlatformAssistantPlatform, limit = 8): string[] {
  const phrases: string[] = [
    "create estimate for this customer",
    "text them",
    "last missed call",
    "open customer Smith",
    "help me here",
    "setup guide",
  ]
  if (platform === "user") phrases.push("payments", "tech support")
  if (platform !== "user") phrases.push("scheduling alerts", "estimate line items")
  phrases.push("call forwarding", "portal builder")
  return phrases.slice(0, limit)
}
