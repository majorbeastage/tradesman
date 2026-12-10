/** Account projects — profiles.metadata.business_projects_v1 (account structure owner). */

import type { SupabaseClient } from "@supabase/supabase-js"
import { loadBusinessWorkflowFromMetadata, type BusinessWorkflowDoc, type WorkflowNode } from "./businessWorkflow"
import {
  loadProjectWorkflowsFromMetadata,
  projectWorkflowEntryToDoc,
  type ProjectWorkflowsLibrary,
} from "./projectWorkflows"
import type { ProjectHubOptionalFieldKey } from "./projectHubPrefs"
import { bumpDocumentNumberMeta, formatDocumentNumber, parseDocumentNumberSettings } from "./documentNumberFormat"

export const BUSINESS_PROJECTS_META_KEY = "business_projects_v1"

export type BusinessProjectStatus = "active" | "completed" | "cancelled"

export type ProjectStepAssignee = {
  id: string
  kind: "user" | "external"
  userId?: string | null
  externalContactId?: string | null
}

export type ProjectStepAssignment = {
  nodeId: string
  assignees: ProjectStepAssignee[]
  /** @deprecated migrated into assignees */
  assignedUserId?: string | null
  /** @deprecated migrated into assignees */
  externalContactId?: string | null
}

export type BusinessProject = {
  id: string
  /** Custom formatted ID (PRJ-0001) when numbering is enabled. */
  displayId: string | null
  name: string
  status: BusinessProjectStatus
  customerIds: string[]
  primaryCustomerId: string | null
  /** When true, follow the account live/main workflow (always the latest saved live chart). */
  useMainWorkflow: boolean
  /** Project workflow library id; resolved live from project_workflows_v1 when set. */
  projectWorkflowId: string | null
  stepAssignments: ProjectStepAssignment[]
  customFields: Partial<Record<ProjectHubOptionalFieldKey, string>>
  linkedEventIds: string[]
  linkedCommunicationIds: string[]
  linkedMessageIds: string[]
  created_at: string
  updated_at: string
}

export type BusinessProjectsLibrary = {
  v: 1
  projects: BusinessProject[]
  updated_at: string
}

function emptyLibrary(): BusinessProjectsLibrary {
  return { v: 1, projects: [], updated_at: new Date().toISOString() }
}

function parseStatus(raw: unknown): BusinessProjectStatus {
  if (raw === "completed" || raw === "cancelled" || raw === "active") return raw
  return "active"
}

function parseAssignee(raw: unknown): ProjectStepAssignee | null {
  if (!raw || typeof raw !== "object") return null
  const o = raw as Record<string, unknown>
  const kind = o.kind === "external" ? "external" : o.kind === "user" ? "user" : null
  const userId = typeof o.userId === "string" && o.userId.trim() ? o.userId.trim() : null
  const externalContactId = typeof o.externalContactId === "string" && o.externalContactId.trim() ? o.externalContactId.trim() : null
  if (kind === "user" && userId) {
    return { id: typeof o.id === "string" ? o.id : `asg-${userId}`, kind: "user", userId, externalContactId: null }
  }
  if (kind === "external" && externalContactId) {
    return {
      id: typeof o.id === "string" ? o.id : `asg-${externalContactId}`,
      kind: "external",
      userId: null,
      externalContactId,
    }
  }
  return null
}

function parseAssignments(raw: unknown): ProjectStepAssignment[] {
  if (!Array.isArray(raw)) return []
  const out: ProjectStepAssignment[] = []
  for (const row of raw) {
    if (!row || typeof row !== "object") continue
    const o = row as Record<string, unknown>
    if (typeof o.nodeId !== "string" || !o.nodeId.trim()) continue
    const assignees: ProjectStepAssignee[] = Array.isArray(o.assignees)
      ? o.assignees.map(parseAssignee).filter((a): a is ProjectStepAssignee => a != null)
      : []
    if (assignees.length === 0) {
      if (typeof o.assignedUserId === "string" && o.assignedUserId.trim()) {
        assignees.push({ id: `asg-${o.assignedUserId}`, kind: "user", userId: o.assignedUserId, externalContactId: null })
      }
      if (typeof o.externalContactId === "string" && o.externalContactId.trim()) {
        assignees.push({
          id: `asg-${o.externalContactId}`,
          kind: "external",
          userId: null,
          externalContactId: o.externalContactId,
        })
      }
    }
    out.push({ nodeId: o.nodeId, assignees })
  }
  return out
}

function parseIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((id): id is string => typeof id === "string" && Boolean(id.trim()))
}

function parseCustomFields(raw: unknown): Partial<Record<ProjectHubOptionalFieldKey, string>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const o = raw as Record<string, unknown>
  const out: Partial<Record<ProjectHubOptionalFieldKey, string>> = {}
  for (const key of ["property_address", "parcel_or_unit", "target_close", "notes"] as const) {
    if (typeof o[key] === "string" && o[key].trim()) out[key] = o[key].trim()
  }
  return out
}

export function parseBusinessProjectsLibrary(raw: unknown): BusinessProjectsLibrary {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyLibrary()
  const o = raw as Record<string, unknown>
  if (o.v !== 1 || !Array.isArray(o.projects)) return emptyLibrary()
  const projects: BusinessProject[] = []
  for (const row of o.projects) {
    if (!row || typeof row !== "object") continue
    const e = row as Record<string, unknown>
    if (typeof e.id !== "string" || typeof e.name !== "string") continue
    const customerIds = parseIdList(e.customerIds)
    projects.push({
      id: e.id,
      displayId: typeof e.displayId === "string" && e.displayId.trim() ? e.displayId.trim() : null,
      name: e.name.trim() || "Untitled project",
      status: parseStatus(e.status),
      customerIds,
      primaryCustomerId: typeof e.primaryCustomerId === "string" ? e.primaryCustomerId : customerIds[0] ?? null,
      useMainWorkflow: e.useMainWorkflow === true,
      projectWorkflowId: typeof e.projectWorkflowId === "string" ? e.projectWorkflowId : null,
      stepAssignments: parseAssignments(e.stepAssignments),
      customFields: parseCustomFields(e.customFields),
      linkedEventIds: parseIdList(e.linkedEventIds),
      linkedCommunicationIds: parseIdList(e.linkedCommunicationIds),
      linkedMessageIds: parseIdList(e.linkedMessageIds),
      created_at: typeof e.created_at === "string" ? e.created_at : new Date().toISOString(),
      updated_at: typeof e.updated_at === "string" ? e.updated_at : new Date().toISOString(),
    })
  }
  return { v: 1, projects, updated_at: typeof o.updated_at === "string" ? o.updated_at : new Date().toISOString() }
}

export function loadBusinessProjectsFromMetadata(metadata: unknown): BusinessProjectsLibrary {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return emptyLibrary()
  return parseBusinessProjectsLibrary((metadata as Record<string, unknown>)[BUSINESS_PROJECTS_META_KEY])
}

export function mergeBusinessProjectsMetadata(
  prevMeta: Record<string, unknown>,
  library: BusinessProjectsLibrary,
): Record<string, unknown> {
  return {
    ...prevMeta,
    [BUSINESS_PROJECTS_META_KEY]: { ...library, v: 1, updated_at: new Date().toISOString() },
  }
}

export function upsertBusinessProject(library: BusinessProjectsLibrary, project: BusinessProject): BusinessProjectsLibrary {
  const idx = library.projects.findIndex((p) => p.id === project.id)
  const next = { ...project, updated_at: new Date().toISOString() }
  const projects =
    idx >= 0 ? library.projects.map((p, i) => (i === idx ? { ...next, created_at: p.created_at } : p)) : [...library.projects, next]
  return { v: 1, projects, updated_at: new Date().toISOString() }
}

export function createBusinessProject(input: {
  name: string
  displayId?: string | null
  customerId?: string | null
  eventId?: string | null
  communicationEventId?: string | null
  messageId?: string | null
  useMainWorkflow: boolean
  projectWorkflowId?: string | null
  customFields?: Partial<Record<ProjectHubOptionalFieldKey, string>>
}): BusinessProject {
  const now = new Date().toISOString()
  const customerIds = input.customerId ? [input.customerId] : []
  return {
    id: `prj-${crypto.randomUUID().slice(0, 10)}`,
    displayId: input.displayId?.trim() || null,
    name: input.name.trim() || "Untitled project",
    status: "active",
    customerIds,
    primaryCustomerId: input.customerId ?? null,
    useMainWorkflow: input.useMainWorkflow,
    projectWorkflowId: input.useMainWorkflow ? null : input.projectWorkflowId ?? null,
    stepAssignments: [],
    customFields: input.customFields ?? {},
    linkedEventIds: input.eventId ? [input.eventId] : [],
    linkedCommunicationIds: input.communicationEventId ? [input.communicationEventId] : [],
    linkedMessageIds: input.messageId ? [input.messageId] : [],
    created_at: now,
    updated_at: now,
  }
}

export function addCustomerToProject(project: BusinessProject, customerId: string, eventId?: string | null): BusinessProject {
  const customerIds = project.customerIds.includes(customerId) ? project.customerIds : [...project.customerIds, customerId]
  const linkedEventIds =
    eventId && !project.linkedEventIds.includes(eventId) ? [...project.linkedEventIds, eventId] : project.linkedEventIds
  return {
    ...project,
    customerIds,
    primaryCustomerId: project.primaryCustomerId ?? customerId,
    linkedEventIds,
    updated_at: new Date().toISOString(),
  }
}

export function linkCorrespondenceToProject(
  project: BusinessProject,
  opts: { customerId?: string | null; communicationEventId?: string | null; messageId?: string | null },
): BusinessProject {
  let next = { ...project, updated_at: new Date().toISOString() }
  if (opts.customerId) next = addCustomerToProject(next, opts.customerId)
  if (opts.communicationEventId && !next.linkedCommunicationIds.includes(opts.communicationEventId)) {
    next.linkedCommunicationIds = [...next.linkedCommunicationIds, opts.communicationEventId]
  }
  if (opts.messageId && !next.linkedMessageIds.includes(opts.messageId)) {
    next.linkedMessageIds = [...next.linkedMessageIds, opts.messageId]
  }
  return next
}

export function projectLabel(project: BusinessProject): string {
  return project.displayId ? `${project.displayId} · ${project.name}` : project.name
}

export function activeProjects(library: BusinessProjectsLibrary): BusinessProject[] {
  return library.projects.filter((p) => p.status === "active")
}

export function projectsForStatus(library: BusinessProjectsLibrary, status: BusinessProjectStatus | "all"): BusinessProject[] {
  const rows = status === "all" ? library.projects : library.projects.filter((p) => p.status === status)
  return [...rows].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
}

/** Overlay stored assignments onto the latest source workflow without mutating that source. */
export function applyProjectAssignments(doc: BusinessWorkflowDoc, assignments: ProjectStepAssignment[]): BusinessWorkflowDoc {
  const byNode = new Map(assignments.map((a) => [a.nodeId, a]))
  return {
    ...doc,
    nodes: doc.nodes.map((n) => {
      const a = byNode.get(n.id)
      if (!a) return n
      const firstUser = a.assignees.find((x) => x.kind === "user" && x.userId)
      const firstExt = a.assignees.find((x) => x.kind === "external" && x.externalContactId)
      return {
        ...n,
        assignedUserId: firstUser?.userId ?? a.assignedUserId ?? n.assignedUserId ?? null,
        externalContactId: firstExt?.externalContactId ?? a.externalContactId ?? n.externalContactId ?? null,
      }
    }),
  }
}

export function assignmentsFromNodes(nodes: WorkflowNode[]): ProjectStepAssignment[] {
  return nodes.map((n) => {
    const assignees: ProjectStepAssignee[] = []
    if (n.assignedUserId) {
      assignees.push({ id: `asg-${n.assignedUserId}`, kind: "user", userId: n.assignedUserId, externalContactId: null })
    }
    if (n.externalContactId) {
      assignees.push({
        id: `asg-${n.externalContactId}`,
        kind: "external",
        userId: null,
        externalContactId: n.externalContactId,
      })
    }
    return { nodeId: n.id, assignees }
  })
}

export function upsertNodeAssignees(
  assignments: ProjectStepAssignment[],
  nodeId: string,
  assignees: ProjectStepAssignee[],
): ProjectStepAssignment[] {
  const others = assignments.filter((a) => a.nodeId !== nodeId)
  return [...others, { nodeId, assignees }]
}

/**
 * Resolve the workflow a project currently follows.
 * Main workflow and selected project templates stay live: when the user updates those charts,
 * open projects pick up the new steps. Assignments are stored separately so they survive updates.
 */
export function resolveProjectWorkflowDoc(
  project: BusinessProject,
  metadata: unknown,
  projectLibrary?: ProjectWorkflowsLibrary,
): BusinessWorkflowDoc {
  const live = loadBusinessWorkflowFromMetadata(metadata)
  if (project.useMainWorkflow || !project.projectWorkflowId) {
    return applyProjectAssignments(live, project.stepAssignments)
  }
  const library = projectLibrary ?? loadProjectWorkflowsFromMetadata(metadata)
  const entry = library.entries.find((e) => e.id === project.projectWorkflowId)
  if (!entry) return applyProjectAssignments(live, project.stepAssignments)
  return applyProjectAssignments(projectWorkflowEntryToDoc(entry), project.stepAssignments)
}

export async function allocateProjectDisplayId(
  client: SupabaseClient,
  ownerId: string,
): Promise<{ displayId: string | null; nextMeta: Record<string, unknown> }> {
  const { data, error } = await client.from("profiles").select("metadata").eq("id", ownerId).maybeSingle()
  if (error) throw error
  const prevMeta =
    data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
      ? { ...(data.metadata as Record<string, unknown>) }
      : {}
  const settings = parseDocumentNumberSettings(prevMeta, "project")
  if (!settings.enabled) return { displayId: null, nextMeta: prevMeta }
  const displayId = formatDocumentNumber(settings)
  return { displayId, nextMeta: bumpDocumentNumberMeta(prevMeta, "project", settings.nextSequence) }
}

export async function persistBusinessProjectsLibrary(
  client: SupabaseClient,
  ownerId: string,
  library: BusinessProjectsLibrary,
): Promise<Record<string, unknown>> {
  const { data, error } = await client.from("profiles").select("metadata").eq("id", ownerId).maybeSingle()
  if (error) throw error
  const prevMeta =
    data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
      ? { ...(data.metadata as Record<string, unknown>) }
      : {}
  const merged = mergeBusinessProjectsMetadata(prevMeta, library)
  const { error: upErr } = await client.from("profiles").update({ metadata: merged }).eq("id", ownerId)
  if (upErr) throw upErr
  return merged
}

export async function persistBusinessProjectsLibraryOnto(
  client: SupabaseClient,
  ownerId: string,
  library: BusinessProjectsLibrary,
  baseMeta: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const merged = mergeBusinessProjectsMetadata(baseMeta, library)
  const { error: upErr } = await client.from("profiles").update({ metadata: merged }).eq("id", ownerId)
  if (upErr) throw upErr
  return merged
}

export async function tagCalendarEventWithProject(
  client: SupabaseClient,
  eventId: string,
  projectId: string,
): Promise<void> {
  const { data, error } = await client.from("calendar_events").select("metadata").eq("id", eventId).maybeSingle()
  if (error) throw error
  const next = withMetadataProjectId(data?.metadata, projectId)
  const { error: upErr } = await client.from("calendar_events").update({ metadata: next }).eq("id", eventId)
  if (upErr) throw upErr
}

export function metadataProjectIds(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return []
  const o = metadata as Record<string, unknown>
  const fromArr = parseIdList(o.project_ids)
  const single = typeof o.project_id === "string" && o.project_id.trim() ? o.project_id.trim() : null
  const set = new Set(fromArr)
  if (single) set.add(single)
  return [...set]
}

export function metadataProjectId(metadata: unknown): string | null {
  return metadataProjectIds(metadata)[0] ?? null
}

export function withMetadataProjectId(metadata: unknown, projectId: string): Record<string, unknown> {
  const base =
    metadata && typeof metadata === "object" && !Array.isArray(metadata) ? { ...(metadata as Record<string, unknown>) } : {}
  const ids = metadataProjectIds(base)
  if (!ids.includes(projectId)) ids.push(projectId)
  base.project_id = projectId
  base.project_ids = ids
  return base
}

export function correspondenceBelongsToProject(
  project: BusinessProject,
  row: { id: string; metadata?: unknown },
  kind: "communication" | "message",
): boolean {
  if (metadataProjectIds(row.metadata).includes(project.id)) return true
  if (kind === "communication" && project.linkedCommunicationIds.includes(row.id)) return true
  if (kind === "message" && project.linkedMessageIds.includes(row.id)) return true
  return false
}

export async function tagRowMetadataWithProject(
  client: SupabaseClient,
  table: "communication_events" | "messages" | "calendar_events",
  rowId: string,
  projectId: string,
): Promise<void> {
  const { data, error } = await client.from(table).select("metadata").eq("id", rowId).maybeSingle()
  if (error) throw error
  const next = withMetadataProjectId(data?.metadata, projectId)
  const { error: upErr } = await client.from(table).update({ metadata: next }).eq("id", rowId)
  if (upErr) {
    if (table === "messages" && /metadata|column/i.test(upErr.message ?? "")) return
    throw upErr
  }
}
