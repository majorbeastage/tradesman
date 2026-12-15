/**
 * FollowThru network model.
 * Standalone product store. A Tradesman account id can be attached later.
 * Records are not written into a customer's jobs, contacts, or workflow chart.
 */

export const STORAGE_KEY = "followthru.network.v1"

export const LINE_POOL = [
  "+1 (484) 555-0142",
  "+1 (484) 555-0177",
  "+1 (484) 555-0194",
  "+1 (484) 555-0118",
  "+1 (484) 555-0160",
]

export type DigitCount = 3 | 4 | 5 | 6
export type ShellId = "desk" | "pyramid" | "switchboard" | "dock"
export type WorkflowViewId = "lanes" | "rail" | "threads" | "gates" | "owners" | "items"
export type SectionId = "overview" | "projects" | "directory" | "calls" | "tickets" | "workflow" | "reports" | "settings"
export type AssignMode = "manual" | "sequence"
export type IdScope = "node" | "ticket"
export type CriterionInput = "text" | "phone" | "email" | "longtext" | "select" | "contact"
export type CriterionTarget = "contact" | "node" | "ticket" | "call"
export type NodeStatus = "draft" | "live" | "paused" | "closed"
export type TicketKind = "escalation" | "status" | "thread" | "general"
export type TicketStatus = "open" | "waiting" | "resolved"
export type StepStatus = "pending" | "active" | "done" | "blocked"
export type MailboxKind = "distribution" | "node" | "workflow"

export type IdFormat = {
  id: string
  label: string
  prefix: string
  digits: DigitCount
  next: number
  enabled: boolean
  assign: AssignMode
  required: boolean
  scope: IdScope
  typeIds: string[]
}

export type Criterion = {
  id: string
  label: string
  target: CriterionTarget
  input: CriterionInput
  required: boolean
  enabled: boolean
  locked: boolean
  options: string[]
  typeIds: string[]
}

export type NodeType = {
  id: string
  label: string
  plural: string
  root: boolean
  phoneLine: boolean
  childTypeIds: string[]
}

export type ProjectNode = {
  id: string
  typeId: string
  parentId: string | null
  name: string
  status: NodeStatus
  order: number
  refs: Record<string, string>
  phone: string
  answeringOn: boolean
  mailbox: string
  fields: Record<string, string>
  pmContactId?: string
  templateId?: string
  /** Null follows the template. An array is this level's own buttons. */
  sections?: LevelSection[] | null
}

export type SectionKind = "locations" | "equipment" | "directory" | "specifications" | "communication" | "workflow" | "custom"

export type LevelSection = {
  id: string
  label: string
  kind: SectionKind
  enabled: boolean
}

export type LevelTemplate = {
  id: string
  name: string
  detail: string
  sections: LevelSection[]
}

export type EquipmentItem = {
  id: string
  nodeId: string
  name: string
  quantity: string
  place: string
  fields: Record<string, string>
}

export type Contact = {
  id: string
  name: string
  company: string
  role: string
  phone: string
  email: string
  region: string
  escalationContactId: string
  nodeIds: string[]
  fields: Record<string, string>
  active: boolean
}

export type Disposition = {
  id: string
  label: string
  enabled: boolean
  reached: boolean
}

export type CallLog = {
  id: string
  nodeId: string
  fromContactId: string
  toContactId: string
  fromName: string
  toName: string
  at: string
  durationSec: number
  dispositionId: string
  summaryRequest: "none" | "queued"
  initiatorNote: string
  answererNote: string
  fields: Record<string, string>
}

export type Mailbox = {
  id: string
  localPart: string
  kind: MailboxKind
  nodeId: string
  stepId: string
  purpose: string
  ticketKind: TicketKind
  numberFormatId: string
  enabled: boolean
}

export type Ticket = {
  id: string
  number: string
  formatId: string
  nodeId: string
  mailboxId: string
  kind: TicketKind
  subject: string
  fromEmail: string
  body: string
  parsedRef: string
  status: TicketStatus
  aiNote: string
  at: string
  fields: Record<string, string>
}

export type WorkflowStep = {
  id: string
  nodeId: string
  title: string
  detail: string
  order: number
  required: boolean
  status: StepStatus
  ownerContactId: string
  mailboxLocal: string
  signals: string[]
  aiNote: string
}

export type Settings = {
  productName: string
  networkName: string
  emailDomain: string
  summaryEmailEnabled: boolean
  summaryToInitiator: boolean
  summaryToAnswerer: boolean
  summarySubject: string
  summaryTemplate: string
  aiEnabled: boolean
  aiCompleteStep: boolean
  aiResolveEscalation: boolean
  aiCloseProject: boolean
  tradesmanAccountId: string
}

export type FollowThruState = {
  version: 1
  settings: Settings
  shell: ShellId
  workflowView: WorkflowViewId
  criteria: Criterion[]
  nodeTypes: NodeType[]
  idFormats: IdFormat[]
  dispositions: Disposition[]
  nodes: ProjectNode[]
  contacts: Contact[]
  calls: CallLog[]
  mailboxes: Mailbox[]
  tickets: Ticket[]
  steps: WorkflowStep[]
  reports: ReportQuery[]
  templates: LevelTemplate[]
  equipment: EquipmentItem[]
}

export type ReportSource = "items" | "contacts" | "calls" | "tickets" | "steps"
export type ChartKind = "bar" | "compare"
export type ScheduleFrequency = "daily" | "weekly" | "monthly"

export type ReportChart = {
  id: string
  title: string
  kind: ChartKind
  groupBy: string
  compareBy: string
  metric: "count" | "duration"
}

export type ReportSchedule = {
  frequency: ScheduleFrequency
  time: string
  weekday: number
  dayOfMonth: number
  enabled: boolean
  lastRun: string
}

export type ReportQuery = {
  id: string
  name: string
  source: ReportSource
  nodeId: string
  includeChildren: boolean
  columns: string[]
  charts: ReportChart[]
  schedule: ReportSchedule | null
}

export type Advice = {
  id: string
  kind: "step" | "escalation" | "close" | "reach"
  title: string
  detail: string
  stepId: string
  ticketId: string
  nodeId: string
  contactId: string
}

export const NAME_IDEAS: { name: string; why: string }[] = [
  { name: "Relayline", why: "A project line that puts the caller through to the right person and logs the handoff." },
  { name: "Closeloop", why: "Every call and email closes the loop without waiting on people to send a manual update." },
  { name: "Handline", why: "The handoff line for a job. One number, the whole directory." },
  { name: "Threadmark", why: "Every call and email thread is marked to a project id." },
]

export const SHELLS: { id: ShellId; label: string; detail: string }[] = [
  { id: "desk", label: "Command desk", detail: "The working board. Click a project, a site, or a person and stay on that item." },
  { id: "dock", label: "Tradesman dock", detail: "The same board, drawn so it can sit inside the Tradesman portal later." },
]

export const WORKFLOW_VIEWS: { id: WorkflowViewId; label: string; detail: string }[] = [
  { id: "lanes", label: "Lanes", detail: "Steps move across status columns." },
  { id: "rail", label: "Rail", detail: "A vertical list with a recommendation beside each step." },
  { id: "threads", label: "Threads", detail: "Each step keeps its own email address and the tickets that landed there." },
  { id: "gates", label: "Gates", detail: "Required steps stay shut until the work is done. Closeout waits on them." },
  { id: "owners", label: "By owner", detail: "Steps sit with the person responsible for them." },
  { id: "items", label: "By item", detail: "Steps sit under the project, site, or sub item they belong to." },
]

export const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "overview", label: "Board" },
  { id: "projects", label: "Projects" },
  { id: "directory", label: "Directory" },
  { id: "calls", label: "Call log" },
  { id: "tickets", label: "Email tickets" },
  { id: "workflow", label: "Workflow" },
  { id: "reports", label: "Reports" },
  { id: "settings", label: "Settings" },
]

export const SAMPLE_EMAILS: { label: string; mailboxLocal: string; fromEmail: string; subject: string; body: string }[] = [
  {
    label: "Escalation",
    mailboxLocal: "escalations",
    fromEmail: "helen.cho@riversidehealth.org",
    subject: "Outpatient wing is behind",
    body: "Project ID: RIV-MED-2026\nSite: SITE-0109\nThe outpatient wing is three days behind. Please escalate to the GC.",
  },
  {
    label: "Step completed",
    mailboxLocal: "site-walk",
    fromEmail: "marcus.hale@halegc.example",
    subject: "Main campus walk",
    body: "Project ID: SITE-0108\nSite walk done this morning. Photos are in the thread.",
  },
  {
    label: "Resolve escalation",
    mailboxLocal: "escalations",
    fromEmail: "dana.ruiz@riversidehealth.org",
    subject: "Recovery date is set",
    body: "Project ID: RIV-MED-2026\nThis escalation is resolved. The recovery date is Friday.",
  },
]

const BUILTIN_CONTACT: Record<string, "name" | "company" | "role" | "phone" | "email" | "region" | "escalation"> = {
  crit_name: "name",
  crit_company: "company",
  crit_role: "role",
  crit_phone: "phone",
  crit_email: "email",
  crit_region: "region",
  crit_escalation: "escalation",
}

export function uid(prefix: string): string {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10)
  return `${prefix}_${rand}`
}

export function clampDigits(raw: number): DigitCount {
  if (raw === 3 || raw === 5 || raw === 6) return raw
  return 4
}

export function cleanPrefix(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)
}

export function formatSequence(prefix: string, digits: number, n: number): string {
  const padded = String(Math.max(1, Math.floor(n))).padStart(digits, "0")
  const p = cleanPrefix(prefix)
  return p ? `${p}-${padded}` : padded
}

export function slugPart(raw: string): string {
  const s = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)
  return s || "item"
}

export function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  if (m <= 0) return `${r}s`
  return `${m}m ${String(r).padStart(2, "0")}s`
}

export function contactLabel(contact: Contact | undefined): string {
  if (!contact) return "Unknown contact"
  return contact.name.trim() || contact.email.trim() || contact.phone.trim() || "Unnamed contact"
}

export function nodeLabel(node: ProjectNode | undefined): string {
  return node?.name.trim() || "Untitled"
}

export function fullAddress(state: FollowThruState, local: string): string {
  const domain = state.settings.emailDomain.trim() || "tradesman-us.com"
  return `${local}@${domain}`
}

export function partyName(state: FollowThruState, contactId: string, stored: string): string {
  const contact = state.contacts.find((c) => c.id === contactId)
  if (contact) return contactLabel(contact)
  return stored.trim() || "Not in the directory"
}

export function dispositionLabel(state: FollowThruState, id: string): string {
  return state.dispositions.find((d) => d.id === id)?.label ?? "Logged"
}

export function typeLabel(state: FollowThruState, typeId: string): string {
  return state.nodeTypes.find((t) => t.id === typeId)?.label ?? "Item"
}

export function descendantIds(state: FollowThruState, id: string): string[] {
  const out: string[] = []
  const walk = (parentId: string) => {
    for (const node of state.nodes) {
      if (node.parentId === parentId) {
        out.push(node.id)
        walk(node.id)
      }
    }
  }
  walk(id)
  return out
}

export function umbrellaIds(state: FollowThruState, id: string): string[] {
  return [id, ...descendantIds(state, id)]
}

export function standardSections(): LevelSection[] {
  return [
    { id: "sec_locations", label: "Locations", kind: "locations", enabled: true },
    { id: "sec_equipment", label: "Equipment inventory", kind: "equipment", enabled: true },
    { id: "sec_directory", label: "Directory", kind: "directory", enabled: true },
    { id: "sec_specs", label: "Specifications", kind: "specifications", enabled: true },
    { id: "sec_comm", label: "Communication", kind: "communication", enabled: true },
    { id: "sec_workflow", label: "Workflow", kind: "workflow", enabled: true },
  ]
}

export function standardTemplate(): LevelTemplate {
  return {
    id: "tpl_standard",
    name: "Standard project",
    detail: "Locations, equipment, directory, specifications, communication, and workflow. Level settings can add, rename, or remove those buttons.",
    sections: standardSections(),
  }
}

export function sectionsFor(state: FollowThruState, node: ProjectNode): LevelSection[] {
  if (Array.isArray(node.sections) && node.sections.length > 0) return node.sections.map((section) => ({ ...section }))
  const template = state.templates.find((item) => item.id === (node.templateId || "tpl_standard")) ?? state.templates[0]
  const sections = template?.sections?.length ? template.sections : standardSections()
  return sections.map((section) => ({ ...section }))
}

export function rootId(state: FollowThruState, id: string): string {
  let current = state.nodes.find((n) => n.id === id)
  const guard = new Set<string>()
  while (current && current.parentId && !guard.has(current.id)) {
    guard.add(current.id)
    const parentId = current.parentId
    const parent = state.nodes.find((n) => n.id === parentId)
    if (!parent) break
    current = parent
  }
  return current?.id ?? id
}

export function depthOf(state: FollowThruState, id: string): number {
  let depth = 0
  let current = state.nodes.find((n) => n.id === id)
  const guard = new Set<string>()
  while (current && current.parentId && !guard.has(current.id)) {
    guard.add(current.id)
    depth += 1
    const parentId = current.parentId
    current = state.nodes.find((n) => n.id === parentId)
  }
  return depth
}

export function ancestorIds(state: FollowThruState, id: string): string[] {
  const ids = [id]
  let current = state.nodes.find((n) => n.id === id)
  const guard = new Set<string>()
  while (current && current.parentId && !guard.has(current.id)) {
    guard.add(current.id)
    const parentId = current.parentId
    ids.push(parentId)
    current = state.nodes.find((n) => n.id === parentId)
  }
  return ids
}

export function nodesInTreeOrder(state: FollowThruState): { node: ProjectNode; depth: number }[] {
  const out: { node: ProjectNode; depth: number }[] = []
  const walk = (parentId: string | null, depth: number) => {
    const kids = state.nodes
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    for (const kid of kids) {
      out.push({ node: kid, depth })
      walk(kid.id, depth + 1)
    }
  }
  walk(null, 0)
  return out
}

export function formatsForNode(state: FollowThruState, node: ProjectNode): IdFormat[] {
  return state.idFormats.filter((fmt) => {
    if (fmt.scope !== "node") return false
    if (fmt.typeIds.length > 0 && !fmt.typeIds.includes(node.typeId)) return false
    return fmt.enabled || Boolean(node.refs[fmt.id]?.trim())
  })
}

export function nextLine(state: FollowThruState): string {
  const used = new Set(state.nodes.map((n) => n.phone).filter(Boolean))
  return LINE_POOL.find((phone) => !used.has(phone)) ?? ""
}

export function allocate(draft: FollowThruState, formatId: string): string {
  const fmt = draft.idFormats.find((f) => f.id === formatId)
  if (!fmt) return ""
  const value = formatSequence(fmt.prefix, fmt.digits, Math.max(1, fmt.next))
  fmt.next = Math.max(1, fmt.next) + 1
  return value
}

export function contactGaps(state: FollowThruState, contact: Contact): string[] {
  const gaps: string[] = []
  for (const criterion of state.criteria) {
    if (criterion.target !== "contact" || !criterion.enabled || !criterion.required) continue
    const key = BUILTIN_CONTACT[criterion.id]
    if (key === "escalation") {
      if (!contact.escalationContactId) gaps.push(criterion.label)
      continue
    }
    if (key) {
      if (!String(contact[key] ?? "").trim()) gaps.push(criterion.label)
      continue
    }
    if (!contact.fields[criterion.id]?.trim()) gaps.push(criterion.label)
  }
  return gaps
}

export function nodeGaps(state: FollowThruState, node: ProjectNode): string[] {
  const gaps: string[] = []
  for (const criterion of state.criteria) {
    if (criterion.target !== "node" || !criterion.enabled || !criterion.required) continue
    if (criterion.typeIds.length > 0 && !criterion.typeIds.includes(node.typeId)) continue
    if (!node.fields[criterion.id]?.trim()) gaps.push(criterion.label)
  }
  return gaps
}

export function launchErrors(state: FollowThruState, nodeId: string): string[] {
  const node = state.nodes.find((n) => n.id === nodeId)
  if (!node) return ["That item is missing."]
  if (node.parentId) return ["Only the top project gets the answering number."]
  const type = state.nodeTypes.find((t) => t.id === node.typeId)
  if (!type?.phoneLine) return ["Turn on “Holds the answering number” for this item type in settings."]
  const errors: string[] = []
  const ids = umbrellaIds(state, node.id)
  for (const id of ids) {
    const item = state.nodes.find((n) => n.id === id)
    if (!item) continue
    for (const fmt of state.idFormats) {
      if (fmt.scope !== "node" || !fmt.enabled || !fmt.required) continue
      if (fmt.typeIds.length > 0 && !fmt.typeIds.includes(item.typeId)) continue
      if (!item.refs[fmt.id]?.trim()) errors.push(`${item.name}: ${fmt.label} is required.`)
    }
    for (const gap of nodeGaps(state, item)) errors.push(`${item.name}: ${gap} is required.`)
  }
  const people = state.contacts.filter((c) => c.active && c.nodeIds.some((id) => ids.includes(id)))
  if (people.length === 0) errors.push("Add at least one directory contact before launch.")
  for (const person of people) {
    const gaps = contactGaps(state, person)
    if (gaps.length) errors.push(`${contactLabel(person)} is missing ${gaps.join(", ")}.`)
  }
  if (!node.phone && !nextLine(state)) errors.push("No Twilio number is free in the local pool.")
  return errors
}

export function blankContact(nodeId = ""): Contact {
  return {
    id: "",
    name: "",
    company: "",
    role: "",
    phone: "",
    email: "",
    region: "",
    escalationContactId: "",
    nodeIds: nodeId ? [nodeId] : [],
    fields: {},
    active: true,
  }
}

export function blankStep(nodeId: string, order: number): WorkflowStep {
  return {
    id: "",
    nodeId,
    title: "",
    detail: "",
    order,
    required: true,
    status: "pending",
    ownerContactId: "",
    mailboxLocal: "",
    signals: [],
    aiNote: "",
  }
}

export function matchNodeFromText(state: FollowThruState, text: string): { nodeId: string; ref: string } | null {
  const hay = text.toLowerCase()
  let best: { nodeId: string; ref: string; depth: number; len: number } | null = null
  for (const node of state.nodes) {
    const depth = depthOf(state, node.id)
    for (const value of Object.values(node.refs)) {
      const ref = value.trim()
      if (ref.length < 3) continue
      if (!hay.includes(ref.toLowerCase())) continue
      if (!best || depth > best.depth || (depth === best.depth && ref.length > best.len)) {
        best = { nodeId: node.id, ref, depth, len: ref.length }
      }
    }
  }
  return best ? { nodeId: best.nodeId, ref: best.ref } : null
}

function saysResolved(text: string): boolean {
  if (/\bnot\s+(yet\s+)?(resolved|fixed|completed|complete)\b/i.test(text)) return false
  return /\b(resolved|fixed|completed|closed out)\b/i.test(text)
}

function corpusForStep(state: FollowThruState, nodeId: string): string {
  const ids = new Set(ancestorIds(state, nodeId))
  const parts: string[] = []
  for (const call of state.calls) {
    if (!ids.has(call.nodeId)) continue
    parts.push(call.initiatorNote, call.answererNote, ...Object.values(call.fields))
  }
  for (const ticket of state.tickets) {
    if (!ticket.nodeId || !ids.has(ticket.nodeId)) continue
    parts.push(ticket.subject, ticket.body, ...Object.values(ticket.fields))
  }
  return parts.join("\n").toLowerCase()
}

export function openRequiredSteps(state: FollowThruState, nodeId: string): WorkflowStep[] {
  const ids = new Set(umbrellaIds(state, rootId(state, nodeId)))
  return state.steps.filter((step) => ids.has(step.nodeId) && step.required && step.status !== "done")
}

export function advise(state: FollowThruState, opts?: { nodeId?: string; includeChildren?: boolean }): Advice[] {
  if (!state.settings.aiEnabled) return []
  const ids = opts?.nodeId
    ? new Set(opts.includeChildren === false ? [opts.nodeId] : umbrellaIds(state, opts.nodeId))
    : new Set(state.nodes.map((n) => n.id))
  const out: Advice[] = []

  if (state.settings.aiCompleteStep) {
    for (const step of state.steps) {
      if (!ids.has(step.nodeId) || step.status === "done") continue
      const blob = corpusForStep(state, step.nodeId)
      const hit = step.signals.find((signal) => signal.trim() && blob.includes(signal.trim().toLowerCase()))
      if (!hit) continue
      out.push({
        id: `step-${step.id}`,
        kind: "step",
        title: `Mark “${step.title}” complete`,
        detail: `“${hit.trim()}” showed up in a call note or an email on this item.`,
        stepId: step.id,
        ticketId: "",
        nodeId: step.nodeId,
        contactId: "",
      })
    }
  }

  if (state.settings.aiResolveEscalation) {
    for (const ticket of state.tickets) {
      if (ticket.status === "resolved") continue
      if (ticket.nodeId && !ids.has(ticket.nodeId)) continue
      if (!ticket.nodeId && opts?.nodeId) continue
      if (ticket.kind !== "escalation" && ticket.kind !== "status") continue
      const text = `${ticket.subject}\n${ticket.body}`
      if (!saysResolved(text)) continue
      out.push({
        id: `esc-${ticket.id}`,
        kind: "escalation",
        title: `Resolve ${ticket.number}`,
        detail: "The email says this is resolved, fixed, or closed out.",
        stepId: "",
        ticketId: ticket.id,
        nodeId: ticket.nodeId,
        contactId: "",
      })
    }

    const missed = new Map<string, number>()
    for (const call of state.calls) {
      if (!ids.has(call.nodeId) || !call.toContactId) continue
      const disposition = state.dispositions.find((d) => d.id === call.dispositionId)
      if (!disposition || disposition.reached || !disposition.enabled) continue
      missed.set(call.toContactId, (missed.get(call.toContactId) ?? 0) + 1)
    }
    for (const [contactId, count] of missed) {
      if (count < 2) continue
      const contact = state.contacts.find((c) => c.id === contactId)
      if (!contact) continue
      const label = contactLabel(contact)
      const already = state.tickets.some((t) => t.status !== "resolved" && t.kind === "escalation" && t.subject.includes(label))
      if (already) continue
      const esc = state.contacts.find((c) => c.id === contact.escalationContactId)
      const lineNode = state.calls.find((c) => c.toContactId === contactId && ids.has(c.nodeId))?.nodeId ?? ""
      out.push({
        id: `reach-${contactId}`,
        kind: "reach",
        title: `Escalate ${label}`,
        detail: `${label} was not reached ${count} times.${esc ? ` Escalation contact is ${contactLabel(esc)}.` : " No escalation contact is set."}`,
        stepId: "",
        ticketId: "",
        nodeId: lineNode,
        contactId,
      })
    }
  }

  if (state.settings.aiCloseProject) {
    const roots = state.nodes.filter((n) => !n.parentId && (ids.has(n.id) || descendantIds(state, n.id).some((id) => ids.has(id))))
    for (const root of roots) {
      if (root.status === "closed") continue
      const open = openRequiredSteps(state, root.id)
      if (open.length > 0) continue
      if (state.steps.filter((s) => umbrellaIds(state, root.id).includes(s.nodeId) && s.required).length === 0) continue
      out.push({
        id: `close-${root.id}`,
        kind: "close",
        title: `Close ${root.name}`,
        detail: "Every required workflow step under this project is done.",
        stepId: "",
        ticketId: "",
        nodeId: root.id,
        contactId: "",
      })
    }
  }

  return out
}

export type RenderedMail = { to: string; subject: string; body: string }

export function renderSummary(state: FollowThruState, call: CallLog, who: "from" | "to"): RenderedMail | { error: string } {
  const contactId = who === "from" ? call.fromContactId : call.toContactId
  const contact = state.contacts.find((c) => c.id === contactId)
  if (!contact?.email.trim()) {
    return { error: who === "from" ? "The person who started the call has no email." : "The person who answered has no email." }
  }
  const project = state.nodes.find((n) => n.id === rootId(state, call.nodeId))
  const map: Record<string, string> = {
    "{{project}}": project?.name ?? "this project",
    "{{internalId}}": project?.refs.fmt_internal || "—",
    "{{clientId}}": project?.refs.fmt_client || "—",
    "{{from}}": partyName(state, call.fromContactId, call.fromName),
    "{{to}}": partyName(state, call.toContactId, call.toName),
    "{{disposition}}": dispositionLabel(state, call.dispositionId).toLowerCase(),
    "{{time}}": formatWhen(call.at),
    "{{name}}": contactLabel(contact),
  }
  const fill = (value: string) => Object.entries(map).reduce((acc, [key, next]) => acc.split(key).join(next), value)
  return {
    to: contact.email.trim(),
    subject: fill(state.settings.summarySubject),
    body: fill(state.settings.summaryTemplate),
  }
}

function ago(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

export function sampleReports(): ReportQuery[] {
  return [
    {
      id: "rpt_directory",
      name: "Directory by item",
      source: "contacts",
      nodeId: "node_root",
      includeChildren: true,
      columns: ["contact.name", "contact.company", "contact.role", "contact.phone", "contact.email", "contact.region", "contact.items"],
      charts: [{ id: "cht_trade", title: "People by trade", kind: "bar", groupBy: "field.crit_trade", compareBy: "", metric: "count" }],
      schedule: null,
    },
    {
      id: "rpt_calls",
      name: "Weekly call log",
      source: "calls",
      nodeId: "node_root",
      includeChildren: true,
      columns: ["call.when", "call.item", "call.from", "call.to", "call.result", "call.duration"],
      charts: [
        { id: "cht_result", title: "Results", kind: "bar", groupBy: "call.result", compareBy: "", metric: "count" },
        { id: "cht_who", title: "Who was called, by result", kind: "compare", groupBy: "call.to", compareBy: "call.result", metric: "count" },
      ],
      schedule: { frequency: "weekly", time: "07:00", weekday: 1, dayOfMonth: 1, enabled: true, lastRun: ago(20) },
    },
  ]
}

export function createSeed(): FollowThruState {
  return {
    version: 1,
    settings: {
      productName: "FollowThru",
      networkName: "Riverside Health",
      emailDomain: "tradesman-us.com",
      summaryEmailEnabled: true,
      summaryToInitiator: true,
      summaryToAnswerer: true,
      summarySubject: "Status note needed — {{project}}",
      summaryTemplate: "{{name}},\n\nYou were on a call that {{disposition}} at {{time}}.\nProject: {{project}}\nClient project ID: {{clientId}}\nOur project ID: {{internalId}}\nBetween: {{from}} and {{to}}\n\nReply with a short note on the status of that conversation. Your reply is filed on the project.",
      aiEnabled: true,
      aiCompleteStep: true,
      aiResolveEscalation: true,
      aiCloseProject: true,
      tradesmanAccountId: "",
    },
    shell: "desk",
    workflowView: "lanes",
    criteria: [
      { id: "crit_name", label: "Name", target: "contact", input: "text", required: true, enabled: true, locked: true, options: [], typeIds: [] },
      { id: "crit_company", label: "Company", target: "contact", input: "text", required: true, enabled: true, locked: false, options: [], typeIds: [] },
      { id: "crit_role", label: "Role", target: "contact", input: "text", required: true, enabled: true, locked: false, options: [], typeIds: [] },
      { id: "crit_phone", label: "Phone number", target: "contact", input: "phone", required: true, enabled: true, locked: true, options: [], typeIds: [] },
      { id: "crit_email", label: "Email address", target: "contact", input: "email", required: true, enabled: true, locked: false, options: [], typeIds: [] },
      { id: "crit_region", label: "Region", target: "contact", input: "text", required: false, enabled: true, locked: false, options: [], typeIds: [] },
      { id: "crit_escalation", label: "Escalation contact", target: "contact", input: "contact", required: false, enabled: true, locked: false, options: [], typeIds: [] },
      { id: "crit_trade", label: "Trade", target: "contact", input: "select", required: false, enabled: true, locked: false, options: ["Owner", "General", "Mechanical", "Electrical", "Controls"], typeIds: [] },
      { id: "crit_address", label: "Address", target: "node", input: "text", required: true, enabled: true, locked: false, options: [], typeIds: ["type_site"] },
      { id: "crit_access", label: "Access notes", target: "node", input: "longtext", required: false, enabled: true, locked: false, options: [], typeIds: ["type_site"] },
      { id: "crit_topic", label: "Call topic", target: "call", input: "text", required: false, enabled: true, locked: false, options: [], typeIds: [] },
    ],
    nodeTypes: [
      { id: "type_project", label: "Project", plural: "Projects", root: true, phoneLine: true, childTypeIds: ["type_site", "type_sub", "type_connection"] },
      { id: "type_sub", label: "Sub-project", plural: "Sub-projects", root: false, phoneLine: false, childTypeIds: ["type_site", "type_connection"] },
      { id: "type_site", label: "Site", plural: "Sites", root: false, phoneLine: false, childTypeIds: ["type_connection"] },
      { id: "type_connection", label: "Connection", plural: "Connections", root: false, phoneLine: false, childTypeIds: [] },
    ],
    idFormats: [
      { id: "fmt_client", label: "Client project ID", prefix: "CL", digits: 4, next: 1, enabled: true, assign: "manual", required: true, scope: "node", typeIds: ["type_project", "type_sub"] },
      { id: "fmt_internal", label: "Internal project ID", prefix: "PRJ", digits: 4, next: 44, enabled: true, assign: "sequence", required: true, scope: "node", typeIds: ["type_project", "type_sub"] },
      { id: "fmt_site", label: "Site ID", prefix: "SITE", digits: 4, next: 110, enabled: true, assign: "sequence", required: true, scope: "node", typeIds: ["type_site"] },
      { id: "fmt_connection", label: "Connection ID", prefix: "CON", digits: 4, next: 8, enabled: true, assign: "sequence", required: false, scope: "node", typeIds: ["type_connection"] },
      { id: "fmt_esc", label: "Escalation", prefix: "ESC", digits: 4, next: 8, enabled: true, assign: "sequence", required: true, scope: "ticket", typeIds: [] },
      { id: "fmt_sts", label: "Status request", prefix: "STS", digits: 4, next: 13, enabled: true, assign: "sequence", required: true, scope: "ticket", typeIds: [] },
      { id: "fmt_thread", label: "Thread", prefix: "THR", digits: 4, next: 5, enabled: true, assign: "sequence", required: true, scope: "ticket", typeIds: [] },
    ],
    dispositions: [
      { id: "connected", label: "Connected", enabled: true, reached: true },
      { id: "voicemail", label: "Voicemail", enabled: true, reached: false },
      { id: "no_answer", label: "No answer", enabled: true, reached: false },
      { id: "busy", label: "Busy", enabled: true, reached: false },
      { id: "failed", label: "Failed", enabled: true, reached: false },
    ],
    nodes: [
      {
        id: "node_root",
        typeId: "type_project",
        parentId: null,
        name: "Riverside Medical HVAC",
        status: "live",
        order: 0,
        refs: { fmt_client: "RIV-MED-2026", fmt_internal: "PRJ-0042" },
        phone: "+1 (484) 555-0142",
        answeringOn: true,
        mailbox: "riverside-hvac",
        fields: {},
        pmContactId: "ct_dana",
        templateId: "tpl_standard",
        sections: null,
      },
      {
        id: "node_main",
        typeId: "type_site",
        parentId: "node_root",
        name: "Main campus",
        status: "live",
        order: 0,
        refs: { fmt_site: "SITE-0108" },
        phone: "",
        answeringOn: false,
        mailbox: "main-campus",
        fields: { crit_address: "1400 Campus Drive, Allentown, PA", crit_access: "Check in at the loading dock. Badges from facilities." },
      },
      {
        id: "node_out",
        typeId: "type_site",
        parentId: "node_root",
        name: "Outpatient wing",
        status: "live",
        order: 1,
        refs: { fmt_site: "SITE-0109" },
        phone: "",
        answeringOn: false,
        mailbox: "outpatient-wing",
        fields: { crit_address: "1410 Campus Drive, Allentown, PA", crit_access: "After-hours entry through the east stair." },
      },
      {
        id: "node_controls",
        typeId: "type_sub",
        parentId: "node_root",
        name: "Controls cutover",
        status: "live",
        order: 2,
        refs: { fmt_client: "RIV-MED-CTL", fmt_internal: "PRJ-0043" },
        phone: "",
        answeringOn: false,
        mailbox: "controls-cutover",
        fields: {},
      },
      {
        id: "node_bas",
        typeId: "type_connection",
        parentId: "node_main",
        name: "BAS network",
        status: "live",
        order: 0,
        refs: { fmt_connection: "CON-0007" },
        phone: "",
        answeringOn: false,
        mailbox: "bas-network",
        fields: {},
      },
    ],
    contacts: [
      {
        id: "ct_helen",
        name: "Helen Cho",
        company: "Riverside Health",
        role: "Owner director",
        phone: "+1 (484) 555-2201",
        email: "helen.cho@riversidehealth.org",
        region: "Lehigh Valley",
        escalationContactId: "",
        nodeIds: ["node_root"],
        fields: { crit_trade: "Owner" },
        active: true,
      },
      {
        id: "ct_dana",
        name: "Dana Ruiz",
        company: "Riverside Health",
        role: "Owner's PM",
        phone: "+1 (484) 555-2208",
        email: "dana.ruiz@riversidehealth.org",
        region: "Lehigh Valley",
        escalationContactId: "ct_helen",
        nodeIds: ["node_root"],
        fields: { crit_trade: "Owner" },
        active: true,
      },
      {
        id: "ct_marcus",
        name: "Marcus Hale",
        company: "Hale GC",
        role: "Superintendent",
        phone: "+1 (484) 555-3310",
        email: "marcus.hale@halegc.example",
        region: "Lehigh Valley",
        escalationContactId: "ct_dana",
        nodeIds: ["node_root", "node_main", "node_out"],
        fields: { crit_trade: "General" },
        active: true,
      },
      {
        id: "ct_priya",
        name: "Priya Shah",
        company: "Shah Mechanical",
        role: "Mechanical lead",
        phone: "+1 (484) 555-4412",
        email: "priya.shah@shahmech.example",
        region: "Lehigh Valley",
        escalationContactId: "ct_marcus",
        nodeIds: ["node_root", "node_main", "node_out"],
        fields: { crit_trade: "Mechanical" },
        active: true,
      },
      {
        id: "ct_andre",
        name: "Andre Brooks",
        company: "Brooks Electric",
        role: "Electrical lead",
        phone: "+1 (484) 555-5520",
        email: "andre.brooks@brookselec.example",
        region: "Berks",
        escalationContactId: "ct_priya",
        nodeIds: ["node_root", "node_controls", "node_bas"],
        fields: { crit_trade: "Electrical" },
        active: true,
      },
    ],
    calls: [
      {
        id: "call_1",
        nodeId: "node_root",
        fromContactId: "ct_marcus",
        toContactId: "ct_priya",
        fromName: "Marcus Hale",
        toName: "Priya Shah",
        at: ago(26),
        durationSec: 420,
        dispositionId: "connected",
        summaryRequest: "queued",
        initiatorNote: "Reviewed the equipment schedule and confirmed lead times.",
        answererNote: "Air handler is on site. Piping crew is tomorrow.",
        fields: { crit_topic: "Equipment schedule" },
      },
      {
        id: "call_2",
        nodeId: "node_root",
        fromContactId: "ct_dana",
        toContactId: "ct_marcus",
        fromName: "Dana Ruiz",
        toName: "Marcus Hale",
        at: ago(20),
        durationSec: 42,
        dispositionId: "voicemail",
        summaryRequest: "queued",
        initiatorNote: "",
        answererNote: "",
        fields: { crit_topic: "Recovery date" },
      },
      {
        id: "call_3",
        nodeId: "node_out",
        fromContactId: "ct_priya",
        toContactId: "ct_andre",
        fromName: "Priya Shah",
        toName: "Andre Brooks",
        at: ago(6),
        durationSec: 0,
        dispositionId: "no_answer",
        summaryRequest: "none",
        initiatorNote: "",
        answererNote: "",
        fields: { crit_topic: "Outpatient power" },
      },
      {
        id: "call_4",
        nodeId: "node_root",
        fromContactId: "ct_andre",
        toContactId: "ct_dana",
        fromName: "Andre Brooks",
        toName: "Dana Ruiz",
        at: ago(2),
        durationSec: 510,
        dispositionId: "connected",
        summaryRequest: "none",
        initiatorNote: "Owner asked for a written recovery date.",
        answererNote: "",
        fields: { crit_topic: "Recovery date" },
      },
      {
        id: "call_5",
        nodeId: "node_controls",
        fromContactId: "ct_dana",
        toContactId: "ct_andre",
        fromName: "Dana Ruiz",
        toName: "Andre Brooks",
        at: ago(1),
        durationSec: 0,
        dispositionId: "no_answer",
        summaryRequest: "none",
        initiatorNote: "",
        answererNote: "",
        fields: { crit_topic: "Controls cutover" },
      },
    ],
    mailboxes: [
      { id: "mbx_esc", localPart: "escalations", kind: "distribution", nodeId: "", stepId: "", purpose: "Escalations", ticketKind: "escalation", numberFormatId: "fmt_esc", enabled: true },
      { id: "mbx_sts", localPart: "statusrequests", kind: "distribution", nodeId: "", stepId: "", purpose: "Status requests", ticketKind: "status", numberFormatId: "fmt_sts", enabled: true },
      { id: "mbx_root", localPart: "riverside-hvac", kind: "node", nodeId: "node_root", stepId: "", purpose: "Riverside Medical HVAC", ticketKind: "thread", numberFormatId: "fmt_thread", enabled: true },
      { id: "mbx_main", localPart: "main-campus", kind: "node", nodeId: "node_main", stepId: "", purpose: "Main campus", ticketKind: "thread", numberFormatId: "fmt_thread", enabled: true },
      { id: "mbx_out", localPart: "outpatient-wing", kind: "node", nodeId: "node_out", stepId: "", purpose: "Outpatient wing", ticketKind: "thread", numberFormatId: "fmt_thread", enabled: true },
      { id: "mbx_ctl", localPart: "controls-cutover", kind: "node", nodeId: "node_controls", stepId: "", purpose: "Controls cutover", ticketKind: "thread", numberFormatId: "fmt_thread", enabled: true },
      { id: "mbx_bas", localPart: "bas-network", kind: "node", nodeId: "node_bas", stepId: "", purpose: "BAS network", ticketKind: "thread", numberFormatId: "fmt_thread", enabled: true },
      { id: "mbx_walk", localPart: "site-walk", kind: "workflow", nodeId: "node_main", stepId: "step_walk", purpose: "Site walk", ticketKind: "thread", numberFormatId: "fmt_thread", enabled: true },
    ],
    tickets: [
      {
        id: "tkt_esc",
        number: "ESC-0007",
        formatId: "fmt_esc",
        nodeId: "node_out",
        mailboxId: "mbx_esc",
        kind: "escalation",
        subject: "Outpatient wing is behind",
        fromEmail: "helen.cho@riversidehealth.org",
        body: "Project ID: RIV-MED-2026\nSite: SITE-0109\nThe outpatient wing is three days behind. Please escalate to the GC.",
        parsedRef: "SITE-0109",
        status: "open",
        aiNote: "",
        at: ago(18),
        fields: {},
      },
      {
        id: "tkt_sts",
        number: "STS-0012",
        formatId: "fmt_sts",
        nodeId: "node_controls",
        mailboxId: "mbx_sts",
        kind: "status",
        subject: "Controls status",
        fromEmail: "dana.ruiz@riversidehealth.org",
        body: "Project ID: PRJ-0043\nStill waiting on the electrician.",
        parsedRef: "PRJ-0043",
        status: "waiting",
        aiNote: "",
        at: ago(5),
        fields: {},
      },
      {
        id: "tkt_walk",
        number: "THR-0004",
        formatId: "fmt_thread",
        nodeId: "node_main",
        mailboxId: "mbx_walk",
        kind: "thread",
        subject: "Main campus walk",
        fromEmail: "marcus.hale@halegc.example",
        body: "Project ID: SITE-0108\nSite walk done this morning. Photos are in the thread.",
        parsedRef: "SITE-0108",
        status: "open",
        aiNote: "",
        at: ago(3),
        fields: {},
      },
    ],
    steps: [
      { id: "step_dir", nodeId: "node_root", title: "Confirm the directory", detail: "Every company on the job is in the directory before the line goes live.", order: 0, required: true, status: "done", ownerContactId: "ct_dana", mailboxLocal: "", signals: ["directory confirmed"], aiNote: "", },
      { id: "step_line", nodeId: "node_root", title: "Launch the answering line", detail: "The top project has a number and the directory can be reached through it.", order: 1, required: true, status: "done", ownerContactId: "ct_dana", mailboxLocal: "", signals: ["line is live"], aiNote: "", },
      { id: "step_walk", nodeId: "node_main", title: "Site walk", detail: "Walk the main campus mechanical rooms and file a note.", order: 2, required: true, status: "active", ownerContactId: "ct_marcus", mailboxLocal: "site-walk", signals: ["site walk done", "walk complete"], aiNote: "", },
      { id: "step_cut", nodeId: "node_controls", title: "Controls cutover", detail: "Electrician confirms the BAS handoff.", order: 3, required: true, status: "pending", ownerContactId: "ct_andre", mailboxLocal: "", signals: ["cutover complete"], aiNote: "", },
      { id: "step_close", nodeId: "node_root", title: "Closeout", detail: "Owner signs the closeout note.", order: 4, required: true, status: "pending", ownerContactId: "ct_helen", mailboxLocal: "", signals: ["closeout signed"], aiNote: "", },
      { id: "step_photo", nodeId: "node_main", title: "Photo the nameplates", detail: "Optional record of equipment nameplates.", order: 5, required: false, status: "pending", ownerContactId: "ct_priya", mailboxLocal: "", signals: ["nameplates photographed"], aiNote: "", },
    ],
    reports: sampleReports(),
    templates: [standardTemplate()],
    equipment: [
      { id: "eq_ahu", nodeId: "node_main", name: "Air handler AHU-1", quantity: "1", place: "Mechanical room A", fields: {} },
      { id: "eq_chiller", nodeId: "node_main", name: "Chiller CH-1", quantity: "1", place: "Roof well", fields: {} },
    ],
  }
}
