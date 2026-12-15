import { useSyncExternalStore } from "react"
import {
  STORAGE_KEY,
  allocate,
  contactLabel,
  createSeed,
  launchErrors,
  matchNodeFromText,
  nextLine,
  openRequiredSteps,
  rootId,
  sampleReports,
  slugPart,
  standardTemplate,
  uid,
  type Advice,
  type CallLog,
  type Contact,
  type Criterion,
  type CriterionInput,
  type CriterionTarget,
  type Disposition,
  type EquipmentItem,
  type FollowThruState,
  type IdFormat,
  type IdScope,
  type LevelSection,
  type Mailbox,
  type NodeType,
  type ProjectNode,
  type ReportQuery,
  type Settings,
  type ShellId,
  type TicketKind,
  type TicketStatus,
  type WorkflowStep,
  type WorkflowViewId,
} from "./model"

type Listener = () => void

const listeners = new Set<Listener>()

function normalize(parsed: FollowThruState): FollowThruState {
  if (parsed.shell !== "desk" && parsed.shell !== "dock") parsed.shell = "desk"
  if (!Array.isArray(parsed.reports)) parsed.reports = sampleReports()
  if (!Array.isArray(parsed.templates) || parsed.templates.length === 0) parsed.templates = [standardTemplate()]
  if (!Array.isArray(parsed.equipment)) {
    parsed.equipment = parsed.nodes.some((node) => node.id === "node_main")
      ? [
          { id: "eq_ahu", nodeId: "node_main", name: "Air handler AHU-1", quantity: "1", place: "Mechanical room A", fields: {} },
          { id: "eq_chiller", nodeId: "node_main", name: "Chiller CH-1", quantity: "1", place: "Roof well", fields: {} },
        ]
      : []
  }
  for (const node of parsed.nodes) {
    if (typeof node.pmContactId !== "string") node.pmContactId = node.id === "node_root" ? "ct_dana" : ""
    if (!node.templateId) node.templateId = "tpl_standard"
    if (node.sections != null && !Array.isArray(node.sections)) node.sections = null
  }
  return parsed
}

function load(): FollowThruState {
  if (typeof localStorage === "undefined") return createSeed()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeed()
    const parsed = JSON.parse(raw) as FollowThruState
    if (!parsed || parsed.version !== 1 || !parsed.settings || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.contacts)) {
      return createSeed()
    }
    return normalize(parsed)
  } catch {
    return createSeed()
  }
}

let snapshot: FollowThruState = load()

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    /* private mode or a full disk — the session still works */
  }
}

function emit() {
  for (const listener of listeners) listener()
}

function commit(recipe: (draft: FollowThruState) => void) {
  const draft = structuredClone(snapshot)
  recipe(draft)
  snapshot = draft
  persist()
  emit()
}

function subscribe(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    try {
      const parsed = JSON.parse(event.newValue) as FollowThruState
      if (parsed?.version === 1 && parsed.settings && Array.isArray(parsed.nodes)) {
        snapshot = normalize(parsed)
        emit()
      }
    } catch {
      /* ignore a bad write from another tab */
    }
  })
}

export function useFollowThru(): FollowThruState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function uniqueLocal(draft: FollowThruState, base: string, exceptId = ""): string {
  const root = slugPart(base)
  let local = root
  let n = 2
  while (draft.mailboxes.some((mailbox) => mailbox.localPart === local && mailbox.id !== exceptId)) {
    local = `${root}-${n}`
    n += 1
  }
  return local
}

function upsertNodeMailbox(draft: FollowThruState, node: ProjectNode, localRaw: string) {
  const existing = draft.mailboxes.find((mailbox) => mailbox.kind === "node" && mailbox.nodeId === node.id)
  const local = localRaw.trim()
  if (!local) {
    if (existing) draft.mailboxes = draft.mailboxes.filter((mailbox) => mailbox.id !== existing.id)
    node.mailbox = ""
    return
  }
  const localPart = uniqueLocal(draft, local, existing?.id ?? "")
  node.mailbox = localPart
  if (existing) {
    existing.localPart = localPart
    existing.purpose = node.name
    existing.enabled = true
    return
  }
  draft.mailboxes.push({
    id: uid("mbx"),
    localPart,
    kind: "node",
    nodeId: node.id,
    stepId: "",
    purpose: node.name,
    ticketKind: "thread",
    numberFormatId: "fmt_thread",
    enabled: true,
  })
}

function upsertStepMailbox(draft: FollowThruState, step: WorkflowStep) {
  const existing = draft.mailboxes.find((mailbox) => mailbox.kind === "workflow" && mailbox.stepId === step.id)
  if (!step.mailboxLocal.trim()) {
    if (existing) draft.mailboxes = draft.mailboxes.filter((mailbox) => mailbox.id !== existing.id)
    step.mailboxLocal = ""
    return
  }
  const localPart = uniqueLocal(draft, step.mailboxLocal, existing?.id ?? "")
  step.mailboxLocal = localPart
  if (existing) {
    existing.localPart = localPart
    existing.nodeId = step.nodeId
    existing.purpose = step.title
    existing.enabled = true
    return
  }
  draft.mailboxes.push({
    id: uid("mbx"),
    localPart,
    kind: "workflow",
    nodeId: step.nodeId,
    stepId: step.id,
    purpose: step.title || "Workflow step",
    ticketKind: "thread",
    numberFormatId: "fmt_thread",
    enabled: true,
  })
}

function ticketFormat(draft: FollowThruState, formatId: string, kind: TicketKind): IdFormat | undefined {
  const chosen = draft.idFormats.find((fmt) => fmt.id === formatId && fmt.scope === "ticket")
  if (chosen) return chosen
  if (kind === "escalation") return draft.idFormats.find((fmt) => fmt.id === "fmt_esc")
  if (kind === "status") return draft.idFormats.find((fmt) => fmt.id === "fmt_sts")
  return draft.idFormats.find((fmt) => fmt.scope === "ticket" && fmt.enabled)
}

export const followThru = {
  setShell(shell: ShellId) {
    commit((draft) => {
      draft.shell = shell
    })
  },
  setWorkflowView(workflowView: WorkflowViewId) {
    commit((draft) => {
      draft.workflowView = workflowView
    })
  },
  patchSettings(patch: Partial<Settings>) {
    commit((draft) => {
      draft.settings = { ...draft.settings, ...patch }
      if (patch.emailDomain != null) draft.settings.emailDomain = patch.emailDomain.trim().replace(/^@/, "") || "tradesman-us.com"
      if (patch.productName != null) draft.settings.productName = patch.productName.trim() || "FollowThru"
      if (patch.networkName != null) draft.settings.networkName = patch.networkName.trim() || "Untitled network"
    })
  },
  addCriterion(input: { label: string; target: CriterionTarget; required: boolean; input: CriterionInput; typeIds: string[]; options: string[] }) {
    const label = input.label.trim()
    if (!label) return
    commit((draft) => {
      draft.criteria.push({
        id: uid("crit"),
        label,
        target: input.target,
        input: input.input,
        required: input.required,
        enabled: true,
        locked: false,
        options: input.options.map((option) => option.trim()).filter(Boolean),
        typeIds: input.target === "node" ? input.typeIds : [],
      })
    })
  },
  updateCriterion(id: string, patch: Partial<Criterion>) {
    commit((draft) => {
      const criterion = draft.criteria.find((item) => item.id === id)
      if (!criterion) return
      if (criterion.locked && patch.enabled === false) return
      Object.assign(criterion, patch)
      if (criterion.locked) criterion.enabled = true
    })
  },
  removeCriterion(id: string) {
    commit((draft) => {
      const criterion = draft.criteria.find((item) => item.id === id)
      if (!criterion || criterion.locked) return
      draft.criteria = draft.criteria.filter((item) => item.id !== id)
    })
  },
  addNodeType(input: { label: string; plural: string; root: boolean; phoneLine: boolean; parentTypeIds: string[] }) {
    const label = input.label.trim()
    if (!label) return ""
    const id = uid("type")
    commit((draft) => {
      draft.nodeTypes.push({
        id,
        label,
        plural: input.plural.trim() || `${label}s`,
        root: input.root,
        phoneLine: input.phoneLine,
        childTypeIds: [],
      })
      for (const parentId of input.parentTypeIds) {
        const parent = draft.nodeTypes.find((type) => type.id === parentId)
        if (parent && parent.id !== id && !parent.childTypeIds.includes(id)) parent.childTypeIds.push(id)
      }
    })
    return id
  },
  updateNodeType(id: string, patch: Partial<Pick<NodeType, "label" | "plural" | "root" | "phoneLine" | "childTypeIds">>) {
    commit((draft) => {
      const type = draft.nodeTypes.find((item) => item.id === id)
      if (!type) return
      if (patch.label != null && patch.label.trim()) type.label = patch.label.trim()
      if (patch.plural != null && patch.plural.trim()) type.plural = patch.plural.trim()
      if (patch.root != null) type.root = patch.root
      if (patch.phoneLine != null) type.phoneLine = patch.phoneLine
      if (patch.childTypeIds) type.childTypeIds = patch.childTypeIds.filter((childId) => childId !== id)
    })
  },
  removeNodeType(id: string): string {
    if (snapshot.nodes.some((node) => node.typeId === id)) return "This type is in use. Rename it, or remove the items first."
    if (snapshot.nodeTypes.length <= 1) return "Keep at least one item type."
    commit((draft) => {
      draft.nodeTypes = draft.nodeTypes.filter((type) => type.id !== id)
      for (const type of draft.nodeTypes) type.childTypeIds = type.childTypeIds.filter((childId) => childId !== id)
    })
    return ""
  },
  addIdFormat(input: { label: string; prefix: string; scope: IdScope }) {
    const label = input.label.trim()
    if (!label) return
    commit((draft) => {
      draft.idFormats.push({
        id: uid("fmt"),
        label,
        prefix: input.prefix,
        digits: 4,
        next: 1,
        enabled: true,
        assign: input.scope === "ticket" ? "sequence" : "manual",
        required: false,
        scope: input.scope,
        typeIds: [],
      })
    })
  },
  updateIdFormat(id: string, patch: Partial<IdFormat>) {
    commit((draft) => {
      const fmt = draft.idFormats.find((item) => item.id === id)
      if (!fmt) return
      Object.assign(fmt, patch)
      if (fmt.digits !== 3 && fmt.digits !== 4 && fmt.digits !== 5 && fmt.digits !== 6) fmt.digits = 4
      if (!Number.isFinite(fmt.next) || fmt.next < 1) fmt.next = 1
      fmt.next = Math.floor(fmt.next)
    })
  },
  removeIdFormat(id: string) {
    commit((draft) => {
      draft.idFormats = draft.idFormats.filter((fmt) => fmt.id !== id)
    })
  },
  addDisposition(label: string) {
    const clean = label.trim()
    if (!clean) return
    commit((draft) => {
      draft.dispositions.push({ id: uid("disp"), label: clean, enabled: true, reached: false })
    })
  },
  updateDisposition(id: string, patch: Partial<Disposition>) {
    commit((draft) => {
      const disposition = draft.dispositions.find((item) => item.id === id)
      if (!disposition) return
      Object.assign(disposition, patch)
      if (patch.label != null) disposition.label = patch.label.trim() || disposition.label
    })
  },
  removeDisposition(id: string) {
    if (snapshot.dispositions.length <= 1) return
    commit((draft) => {
      draft.dispositions = draft.dispositions.filter((item) => item.id !== id)
    })
  },
  addNode(input: { parentId: string | null; typeId: string; name: string }): { ok: true; id: string } | { ok: false; error: string } {
    const name = input.name.trim()
    if (!name) return { ok: false, error: "Name the item first." }
    const type = snapshot.nodeTypes.find((item) => item.id === input.typeId)
    if (!type) return { ok: false, error: "Pick an item type." }
    if (!input.parentId && !type.root) return { ok: false, error: `${type.label} cannot sit at the top. Put it under a project, or allow it to be a top-level item in settings.` }
    if (input.parentId) {
      const parent = snapshot.nodes.find((node) => node.id === input.parentId)
      const parentType = snapshot.nodeTypes.find((item) => item.id === parent?.typeId)
      if (!parent || !parentType) return { ok: false, error: "The parent item is missing." }
      if (!parentType.childTypeIds.includes(type.id)) return { ok: false, error: `${parentType.label} cannot contain a ${type.label.toLowerCase()}. Change that in settings.` }
    }
    const id = uid("node")
    commit((draft) => {
      const siblings = draft.nodes.filter((node) => node.parentId === input.parentId)
      const order = siblings.reduce((max, node) => Math.max(max, node.order), -1) + 1
      const refs: Record<string, string> = {}
      for (const fmt of draft.idFormats) {
        if (fmt.scope !== "node" || !fmt.enabled || fmt.assign !== "sequence") continue
        if (fmt.typeIds.length > 0 && !fmt.typeIds.includes(input.typeId)) continue
        refs[fmt.id] = allocate(draft, fmt.id)
      }
      const node: ProjectNode = {
        id,
        typeId: input.typeId,
        parentId: input.parentId,
        name,
        status: "draft",
        order,
        refs,
        phone: "",
        answeringOn: false,
        mailbox: "",
        fields: {},
        pmContactId: "",
        templateId: input.parentId ? draft.nodes.find((node) => node.id === input.parentId)?.templateId || "tpl_standard" : "tpl_standard",
        sections: null,
      }
      upsertNodeMailbox(draft, node, slugPart(name))
      draft.nodes.push(node)
    })
    return { ok: true, id }
  },
  updateNode(id: string, patch: Partial<Pick<ProjectNode, "name" | "status" | "refs" | "fields" | "mailbox" | "typeId">>) {
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === id)
      if (!node) return
      if (patch.name != null && patch.name.trim()) node.name = patch.name.trim()
      if (patch.status) node.status = patch.status
      if (patch.refs) node.refs = { ...node.refs, ...patch.refs }
      if (patch.fields) node.fields = { ...node.fields, ...patch.fields }
      if (patch.typeId && patch.typeId !== node.typeId) {
        const hasChildren = draft.nodes.some((item) => item.parentId === node.id)
        const nextType = draft.nodeTypes.find((type) => type.id === patch.typeId)
        if (nextType && !hasChildren) node.typeId = nextType.id
      }
      if (patch.mailbox != null) upsertNodeMailbox(draft, node, patch.mailbox)
      const mailbox = draft.mailboxes.find((item) => item.kind === "node" && item.nodeId === node.id)
      if (mailbox) mailbox.purpose = node.name
    })
  },
  removeNode(id: string) {
    commit((draft) => {
      const drop = new Set<string>([id])
      let grew = true
      while (grew) {
        grew = false
        for (const node of draft.nodes) {
          if (node.parentId && drop.has(node.parentId) && !drop.has(node.id)) {
            drop.add(node.id)
            grew = true
          }
        }
      }
      draft.nodes = draft.nodes.filter((node) => !drop.has(node.id))
      draft.steps = draft.steps.filter((step) => !drop.has(step.nodeId))
      draft.mailboxes = draft.mailboxes.filter((mailbox) => !drop.has(mailbox.nodeId))
      for (const contact of draft.contacts) contact.nodeIds = contact.nodeIds.filter((nodeId) => !drop.has(nodeId))
    })
  },
  launchLine(nodeId: string): { ok: true } | { ok: false; errors: string[] } {
    const node = snapshot.nodes.find((item) => item.id === nodeId)
    if (node?.answeringOn && node.phone) return { ok: true }
    const errors = launchErrors(snapshot, nodeId)
    if (errors.length) return { ok: false, errors }
    const phone = node?.phone || nextLine(snapshot)
    if (!phone) return { ok: false, errors: ["No Twilio number is free in the local pool."] }
    commit((draft) => {
      const item = draft.nodes.find((entry) => entry.id === nodeId)
      if (!item) return
      item.phone = phone
      item.answeringOn = true
      item.status = "live"
      if (!item.mailbox) upsertNodeMailbox(draft, item, slugPart(item.name))
    })
    return { ok: true }
  },
  setAnswering(nodeId: string, on: boolean) {
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === nodeId)
      if (!node || !node.phone) return
      node.answeringOn = on
      if (!on && node.status === "live") node.status = "paused"
      if (on && node.status !== "closed") node.status = "live"
    })
  },
  releaseLine(nodeId: string) {
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === nodeId)
      if (!node) return
      node.phone = ""
      node.answeringOn = false
      if (node.status === "live") node.status = "paused"
    })
  },
  saveContact(input: Contact): { ok: true; id: string } | { ok: false; error: string } {
    if (!input.name.trim()) return { ok: false, error: "Name is required." }
    if (input.nodeIds.length === 0) return { ok: false, error: "Assign this person to a project, site, or other item." }
    const existing = Boolean(input.id && snapshot.contacts.some((contact) => contact.id === input.id))
    const id = existing ? input.id : uid("ct")
    commit((draft) => {
      const next: Contact = { ...input, id, name: input.name.trim(), fields: { ...input.fields }, nodeIds: [...input.nodeIds] }
      if (existing) draft.contacts = draft.contacts.map((contact) => (contact.id === id ? next : contact))
      else draft.contacts.push(next)
    })
    return { ok: true, id }
  },
  removeContact(id: string) {
    commit((draft) => {
      draft.contacts = draft.contacts.filter((contact) => contact.id !== id)
      for (const contact of draft.contacts) {
        if (contact.escalationContactId === id) contact.escalationContactId = ""
      }
      for (const step of draft.steps) {
        if (step.ownerContactId === id) step.ownerContactId = ""
      }
    })
  },
  logCall(input: Omit<CallLog, "id" | "at" | "fromName" | "toName" | "summaryRequest"> & { at?: string }): string {
    const id = uid("call")
    commit((draft) => {
      const from = draft.contacts.find((contact) => contact.id === input.fromContactId)
      const to = draft.contacts.find((contact) => contact.id === input.toContactId)
      draft.calls.unshift({
        ...input,
        id,
        at: input.at ?? new Date().toISOString(),
        fromName: from ? contactLabel(from) : "Outside the directory",
        toName: to ? contactLabel(to) : "Outside the directory",
        summaryRequest: "none",
        fields: { ...(input.fields ?? {}) },
        durationSec: Math.max(0, Math.round(input.durationSec)),
      })
    })
    return id
  },
  setCallNote(id: string, who: "initiator" | "answerer", text: string) {
    commit((draft) => {
      const call = draft.calls.find((item) => item.id === id)
      if (!call) return
      if (who === "initiator") call.initiatorNote = text
      else call.answererNote = text
    })
  },
  requestSummary(id: string): { ok: true } | { ok: false; error: string } {
    if (!snapshot.settings.summaryEmailEnabled) return { ok: false, error: "Turn on summary emails in settings." }
    const call = snapshot.calls.find((item) => item.id === id)
    if (!call) return { ok: false, error: "That call is missing." }
    if (!snapshot.settings.summaryToInitiator && !snapshot.settings.summaryToAnswerer) {
      return { ok: false, error: "Choose who receives the summary email." }
    }
    commit((draft) => {
      const item = draft.calls.find((entry) => entry.id === id)
      if (item) item.summaryRequest = "queued"
    })
    return { ok: true }
  },
  addDistributionMailbox(input: { localPart: string; purpose: string; ticketKind: TicketKind; numberFormatId: string }) {
    const purpose = input.purpose.trim()
    if (!purpose) return
    commit((draft) => {
      draft.mailboxes.push({
        id: uid("mbx"),
        localPart: uniqueLocal(draft, input.localPart || purpose),
        kind: "distribution",
        nodeId: "",
        stepId: "",
        purpose,
        ticketKind: input.ticketKind,
        numberFormatId: input.numberFormatId,
        enabled: true,
      })
    })
  },
  updateMailbox(id: string, patch: Partial<Pick<Mailbox, "localPart" | "purpose" | "enabled" | "ticketKind" | "numberFormatId">>) {
    commit((draft) => {
      const mailbox = draft.mailboxes.find((item) => item.id === id)
      if (!mailbox) return
      if (patch.purpose != null && patch.purpose.trim()) mailbox.purpose = patch.purpose.trim()
      if (patch.enabled != null) mailbox.enabled = patch.enabled
      if (patch.ticketKind) mailbox.ticketKind = patch.ticketKind
      if (patch.numberFormatId != null) mailbox.numberFormatId = patch.numberFormatId
      if (patch.localPart != null) {
        const localPart = uniqueLocal(draft, patch.localPart, mailbox.id)
        mailbox.localPart = localPart
        if (mailbox.kind === "node") {
          const node = draft.nodes.find((item) => item.id === mailbox.nodeId)
          if (node) node.mailbox = localPart
        }
        if (mailbox.kind === "workflow") {
          const step = draft.steps.find((item) => item.id === mailbox.stepId)
          if (step) step.mailboxLocal = localPart
        }
      }
    })
  },
  removeMailbox(id: string) {
    commit((draft) => {
      const mailbox = draft.mailboxes.find((item) => item.id === id)
      if (!mailbox) return
      if (mailbox.kind === "node") {
        const node = draft.nodes.find((item) => item.id === mailbox.nodeId)
        if (node) node.mailbox = ""
      }
      if (mailbox.kind === "workflow") {
        const step = draft.steps.find((item) => item.id === mailbox.stepId)
        if (step) step.mailboxLocal = ""
      }
      draft.mailboxes = draft.mailboxes.filter((item) => item.id !== id)
    })
  },
  ingestEmail(input: { mailboxId: string; fromEmail: string; subject: string; body: string }): { ok: true; ticketId: string; number: string; nodeId: string; parsedRef: string } | { ok: false; error: string } {
    const mailbox = snapshot.mailboxes.find((item) => item.id === input.mailboxId)
    if (!mailbox) return { ok: false, error: "Pick an address to receive this email." }
    if (!mailbox.enabled) return { ok: false, error: "That address is turned off." }
    if (!input.subject.trim() && !input.body.trim()) return { ok: false, error: "The email needs a subject or a body." }
    const ticketId = uid("tkt")
    let number = ""
    let nodeId = ""
    let parsedRef = ""
    commit((draft) => {
      const box = draft.mailboxes.find((item) => item.id === input.mailboxId)
      if (!box) return
      const match = matchNodeFromText(draft, `${input.subject}\n${input.body}`)
      nodeId = match?.nodeId || box.nodeId || ""
      parsedRef = match?.ref || ""
      const fmt = ticketFormat(draft, box.numberFormatId, box.ticketKind)
      number = fmt ? allocate(draft, fmt.id) : `TKT-${draft.tickets.length + 1}`
      draft.tickets.unshift({
        id: ticketId,
        number,
        formatId: fmt?.id ?? "",
        nodeId,
        mailboxId: box.id,
        kind: box.ticketKind,
        subject: input.subject.trim() || "(no subject)",
        fromEmail: input.fromEmail.trim(),
        body: input.body,
        parsedRef,
        status: "open",
        aiNote: "",
        at: new Date().toISOString(),
        fields: {},
      })
    })
    return { ok: true, ticketId, number, nodeId, parsedRef }
  },
  setTicketStatus(id: string, status: TicketStatus) {
    commit((draft) => {
      const ticket = draft.tickets.find((item) => item.id === id)
      if (ticket) ticket.status = status
    })
  },
  assignTicket(id: string, nodeId: string) {
    commit((draft) => {
      const ticket = draft.tickets.find((item) => item.id === id)
      if (!ticket) return
      ticket.nodeId = nodeId
      const node = draft.nodes.find((item) => item.id === nodeId)
      if (node && !ticket.parsedRef) {
        ticket.parsedRef = node.refs.fmt_internal || node.refs.fmt_client || node.refs.fmt_site || ""
      }
    })
  },
  saveStep(input: WorkflowStep): string {
    const title = input.title.trim()
    if (!title || !input.nodeId) return ""
    const existing = Boolean(input.id && snapshot.steps.some((step) => step.id === input.id))
    const id = existing ? input.id : uid("step")
    commit((draft) => {
      const step: WorkflowStep = {
        ...input,
        id,
        title,
        signals: input.signals.map((signal) => signal.trim()).filter(Boolean),
      }
      if (existing) draft.steps = draft.steps.map((item) => (item.id === id ? step : item))
      else draft.steps.push(step)
      const stored = draft.steps.find((item) => item.id === id)
      if (stored) upsertStepMailbox(draft, stored)
    })
    return id
  },
  removeStep(id: string) {
    commit((draft) => {
      draft.steps = draft.steps.filter((step) => step.id !== id)
      draft.mailboxes = draft.mailboxes.filter((mailbox) => mailbox.stepId !== id)
    })
  },
  setStepStatus(id: string, status: WorkflowStep["status"]) {
    commit((draft) => {
      const step = draft.steps.find((item) => item.id === id)
      if (step) step.status = status
    })
  },
  closeProject(nodeId: string): { ok: true } | { ok: false; error: string } {
    const root = rootId(snapshot, nodeId)
    const open = openRequiredSteps(snapshot, root)
    if (open.length) return { ok: false, error: `Still open: ${open.map((step) => step.title).join(", ")}.` }
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === root)
      if (!node) return
      node.status = "closed"
    })
    return { ok: true }
  },
  applyAdvice(advice: Advice): { ok: true } | { ok: false; error: string } {
    if (advice.kind === "close" && advice.nodeId) return this.closeProject(advice.nodeId)
    commit((draft) => {
      if (advice.kind === "step" && advice.stepId) {
        const step = draft.steps.find((item) => item.id === advice.stepId)
        if (step) {
          step.status = "done"
          step.aiNote = advice.detail
        }
      }
      if (advice.kind === "escalation" && advice.ticketId) {
        const ticket = draft.tickets.find((item) => item.id === advice.ticketId)
        if (ticket) {
          ticket.status = "resolved"
          ticket.aiNote = advice.detail
        }
      }
      if (advice.kind === "reach" && advice.contactId) {
        const contact = draft.contacts.find((item) => item.id === advice.contactId)
        const escalation = draft.contacts.find((item) => item.id === contact?.escalationContactId)
        const fmt = draft.idFormats.find((item) => item.id === "fmt_esc") ?? draft.idFormats.find((item) => item.scope === "ticket" && item.enabled)
        const number = fmt ? allocate(draft, fmt.id) : `ESC-${draft.tickets.length + 1}`
        const nodeId = advice.nodeId || (draft.nodes.find((node) => !node.parentId)?.id ?? "")
        draft.tickets.unshift({
          id: uid("tkt"),
          number,
          formatId: fmt?.id ?? "",
          nodeId,
          mailboxId: draft.mailboxes.find((mailbox) => mailbox.localPart === "escalations")?.id ?? "",
          kind: "escalation",
          subject: `No answer — ${contact ? contactLabel(contact) : "contact"}`,
          fromEmail: `network@${draft.settings.emailDomain}`,
          body: `${advice.detail}${escalation ? `\n\nEscalation contact: ${contactLabel(escalation)} <${escalation.email}>` : ""}`,
          parsedRef: "",
          status: "open",
          aiNote: "Opened from a reach recommendation.",
          at: new Date().toISOString(),
          fields: {},
        })
      }
    })
    return { ok: true }
  },
  runReport(id: string) {
    commit((draft) => {
      const report = draft.reports.find((item) => item.id === id)
      if (report?.schedule) report.schedule.lastRun = new Date().toISOString()
    })
  },
  stopReport(id: string) {
    commit((draft) => {
      const report = draft.reports.find((item) => item.id === id)
      if (report?.schedule) report.schedule.enabled = false
    })
  },
  saveReport(input: ReportQuery) {
    commit((draft) => {
      if (!Array.isArray(draft.reports)) draft.reports = []
      const index = draft.reports.findIndex((item) => item.id === input.id)
      if (index >= 0) draft.reports[index] = input
      else draft.reports.unshift(input)
    })
  },
  removeReport(id: string) {
    commit((draft) => {
      draft.reports = draft.reports.filter((item) => item.id !== id)
    })
  },
  setNodePm(nodeId: string, contactId: string) {
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === nodeId)
      if (node) node.pmContactId = contactId
    })
  },
  applyTemplate(nodeId: string, templateId: string) {
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === nodeId)
      const template = draft.templates.find((item) => item.id === templateId)
      if (!node || !template) return
      node.templateId = template.id
      node.sections = null
    })
  },
  saveNodeSections(nodeId: string, sections: LevelSection[]) {
    commit((draft) => {
      const node = draft.nodes.find((item) => item.id === nodeId)
      if (!node || sections.length === 0) return
      node.sections = sections.map((section) => ({ ...section }))
    })
  },
  addTemplate(name: string, sections: LevelSection[]): string {
    const label = name.trim()
    if (!label || sections.length === 0) return ""
    const id = uid("tpl")
    commit((draft) => {
      draft.templates.push({
        id,
        name: label,
        detail: "Saved from a level.",
        sections: sections.map((section) => ({ ...section, id: uid("sec") })),
      })
    })
    return id
  },
  addEquipment(nodeId: string, name: string) {
    const label = name.trim()
    if (!label) return ""
    const id = uid("eq")
    commit((draft) => {
      if (!Array.isArray(draft.equipment)) draft.equipment = []
      draft.equipment.unshift({ id, nodeId, name: label, quantity: "1", place: "", fields: {} })
    })
    return id
  },
  updateEquipment(id: string, patch: Partial<Pick<EquipmentItem, "name" | "quantity" | "place">>) {
    commit((draft) => {
      const item = draft.equipment.find((entry) => entry.id === id)
      if (!item) return
      if (patch.name != null && patch.name.trim()) item.name = patch.name.trim()
      if (patch.quantity != null) item.quantity = patch.quantity
      if (patch.place != null) item.place = patch.place
    })
  },
  removeEquipment(id: string) {
    commit((draft) => {
      draft.equipment = draft.equipment.filter((item) => item.id !== id)
    })
  },
  restoreSample() {
    snapshot = createSeed()
    persist()
    emit()
  },
}

export type CallPreset = { toContactId: string; nodeId: string }
