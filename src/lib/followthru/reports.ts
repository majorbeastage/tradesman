import {
  contactLabel,
  dispositionLabel,
  formatDuration,
  formatWhen,
  fullAddress,
  nodeLabel,
  partyName,
  typeLabel,
  umbrellaIds,
  type FollowThruState,
  type ReportChart,
  type ReportQuery,
  type ReportSource,
} from "./model"

export type ReportColumnDef = { id: string; label: string; source: ReportSource }
export type ReportRow = { cells: Record<string, string>; numbers: Record<string, number> }
export type ChartBucket = { group: string; series: string; value: number }

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export function scheduleLabel(report: ReportQuery): string {
  const schedule = report.schedule
  if (!schedule) return "Not scheduled"
  const when = schedule.time || "07:00"
  const cadence = schedule.frequency === "daily"
    ? `Every day at ${when}`
    : schedule.frequency === "weekly"
      ? `Every ${WEEKDAYS[schedule.weekday] ?? "Monday"} at ${when}`
      : `Day ${schedule.dayOfMonth || 1} of each month at ${when}`
  return schedule.enabled ? cadence : `Stopped · was ${cadence}`
}

export function columnCatalog(state: FollowThruState, source: ReportSource): ReportColumnDef[] {
  if (source === "items") {
    const cols: ReportColumnDef[] = [
      { id: "item.name", label: "Name", source },
      { id: "item.type", label: "Type", source },
      { id: "item.status", label: "Status", source },
      { id: "item.parent", label: "Parent", source },
      { id: "item.phone", label: "Phone line", source },
      { id: "item.mailbox", label: "Email address", source },
    ]
    for (const fmt of state.idFormats) {
      if (fmt.scope === "node" && fmt.enabled) cols.push({ id: `ref.${fmt.id}`, label: fmt.label, source })
    }
    for (const criterion of state.criteria) {
      if (criterion.target === "node" && criterion.enabled) cols.push({ id: `field.${criterion.id}`, label: criterion.label, source })
    }
    return cols
  }
  if (source === "contacts") {
    const cols: ReportColumnDef[] = [
      { id: "contact.name", label: "Name", source },
      { id: "contact.company", label: "Company", source },
      { id: "contact.role", label: "Role", source },
      { id: "contact.phone", label: "Phone number", source },
      { id: "contact.email", label: "Email address", source },
      { id: "contact.region", label: "Region", source },
      { id: "contact.escalation", label: "Escalation contact", source },
      { id: "contact.items", label: "Assigned items", source },
    ]
    for (const criterion of state.criteria) {
      if (criterion.target === "contact" && criterion.enabled && criterion.id.startsWith("crit_") && !["crit_name", "crit_company", "crit_role", "crit_phone", "crit_email", "crit_region", "crit_escalation"].includes(criterion.id)) {
        cols.push({ id: `field.${criterion.id}`, label: criterion.label, source })
      }
    }
    return cols
  }
  if (source === "calls") {
    const cols: ReportColumnDef[] = [
      { id: "call.when", label: "When", source },
      { id: "call.item", label: "Item", source },
      { id: "call.from", label: "From", source },
      { id: "call.to", label: "To", source },
      { id: "call.result", label: "Result", source },
      { id: "call.duration", label: "Duration", source },
      { id: "call.summary", label: "Summary request", source },
      { id: "call.callerNote", label: "Caller note", source },
      { id: "call.answerNote", label: "Answer note", source },
    ]
    for (const criterion of state.criteria) {
      if (criterion.target === "call" && criterion.enabled) cols.push({ id: `field.${criterion.id}`, label: criterion.label, source })
    }
    return cols
  }
  if (source === "tickets") {
    return [
      { id: "ticket.number", label: "Ticket number", source },
      { id: "ticket.when", label: "When", source },
      { id: "ticket.kind", label: "Kind", source },
      { id: "ticket.status", label: "Status", source },
      { id: "ticket.subject", label: "Subject", source },
      { id: "ticket.from", label: "From", source },
      { id: "ticket.parsed", label: "Parsed id", source },
      { id: "ticket.item", label: "Item", source },
      { id: "ticket.body", label: "Body", source },
    ]
  }
  return [
    { id: "step.title", label: "Step", source },
    { id: "step.item", label: "Item", source },
    { id: "step.status", label: "Status", source },
    { id: "step.required", label: "Required", source },
    { id: "step.owner", label: "Owner", source },
    { id: "step.detail", label: "Detail", source },
    { id: "step.mailbox", label: "Step email", source },
  ]
}

export function scopeIds(state: FollowThruState, query: Pick<ReportQuery, "nodeId" | "includeChildren">): Set<string> {
  if (!query.nodeId || !state.nodes.some((node) => node.id === query.nodeId)) return new Set(state.nodes.map((node) => node.id))
  if (!query.includeChildren) return new Set([query.nodeId])
  return new Set(umbrellaIds(state, query.nodeId))
}

export function reportRows(state: FollowThruState, query: Pick<ReportQuery, "source" | "nodeId" | "includeChildren">): ReportRow[] {
  const ids = scopeIds(state, query)
  if (query.source === "items") {
    return state.nodes.filter((node) => ids.has(node.id)).map((node) => {
      const cells: Record<string, string> = {
        "item.name": node.name,
        "item.type": typeLabel(state, node.typeId),
        "item.status": node.status,
        "item.parent": node.parentId ? nodeLabel(state.nodes.find((item) => item.id === node.parentId)) : "",
        "item.phone": node.phone,
        "item.mailbox": node.mailbox ? fullAddress(state, node.mailbox) : "",
      }
      for (const [key, value] of Object.entries(node.refs)) cells[`ref.${key}`] = value
      for (const [key, value] of Object.entries(node.fields)) cells[`field.${key}`] = value
      return { cells, numbers: {} }
    })
  }
  if (query.source === "contacts") {
    return state.contacts.filter((contact) => contact.nodeIds.some((id) => ids.has(id))).map((contact) => {
      const escalation = state.contacts.find((item) => item.id === contact.escalationContactId)
      const cells: Record<string, string> = {
        "contact.name": contactLabel(contact),
        "contact.company": contact.company,
        "contact.role": contact.role,
        "contact.phone": contact.phone,
        "contact.email": contact.email,
        "contact.region": contact.region,
        "contact.escalation": escalation ? contactLabel(escalation) : "",
        "contact.items": contact.nodeIds.map((id) => nodeLabel(state.nodes.find((node) => node.id === id))).join(", "),
      }
      for (const [key, value] of Object.entries(contact.fields)) cells[`field.${key}`] = value
      return { cells, numbers: {} }
    })
  }
  if (query.source === "calls") {
    return state.calls.filter((call) => ids.has(call.nodeId)).map((call) => ({
      cells: {
        "call.when": formatWhen(call.at),
        "call.item": nodeLabel(state.nodes.find((node) => node.id === call.nodeId)),
        "call.from": partyName(state, call.fromContactId, call.fromName),
        "call.to": partyName(state, call.toContactId, call.toName),
        "call.result": dispositionLabel(state, call.dispositionId),
        "call.duration": formatDuration(call.durationSec),
        "call.summary": call.summaryRequest,
        "call.callerNote": call.initiatorNote,
        "call.answerNote": call.answererNote,
        ...Object.fromEntries(Object.entries(call.fields).map(([key, value]) => [`field.${key}`, value])),
      },
      numbers: { duration: call.durationSec },
    }))
  }
  if (query.source === "tickets") {
    const everything = !query.nodeId || !state.nodes.some((node) => node.id === query.nodeId)
    return state.tickets.filter((ticket) => (everything && !ticket.nodeId) || (ticket.nodeId && ids.has(ticket.nodeId))).map((ticket) => ({
      cells: {
        "ticket.number": ticket.number,
        "ticket.when": formatWhen(ticket.at),
        "ticket.kind": ticket.kind,
        "ticket.status": ticket.status,
        "ticket.subject": ticket.subject,
        "ticket.from": ticket.fromEmail,
        "ticket.parsed": ticket.parsedRef,
        "ticket.item": nodeLabel(state.nodes.find((node) => node.id === ticket.nodeId)),
        "ticket.body": ticket.body,
      },
      numbers: {},
    }))
  }
  return state.steps.filter((step) => ids.has(step.nodeId)).map((step) => ({
    cells: {
      "step.title": step.title,
      "step.item": nodeLabel(state.nodes.find((node) => node.id === step.nodeId)),
      "step.status": step.status,
      "step.required": step.required ? "Required" : "Optional",
      "step.owner": contactLabel(state.contacts.find((contact) => contact.id === step.ownerContactId)),
      "step.detail": step.detail,
      "step.mailbox": step.mailboxLocal ? fullAddress(state, step.mailboxLocal) : "",
    },
    numbers: {},
  }))
}

export function chartBuckets(rows: ReportRow[], chart: ReportChart): ChartBucket[] {
  const map = new Map<string, number>()
  for (const row of rows) {
    const group = row.cells[chart.groupBy]?.trim() || "—"
    const series = chart.kind === "compare" && chart.compareBy ? row.cells[chart.compareBy]?.trim() || "—" : "Total"
    const key = `${group}|||${series}`
    const add = chart.metric === "duration" ? row.numbers.duration || 0 : 1
    map.set(key, (map.get(key) ?? 0) + add)
  }
  return [...map.entries()].map(([key, value]) => {
    const [group, series] = key.split("|||")
    return { group: group || "—", series: series || "Total", value }
  })
}
