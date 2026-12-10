import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { theme } from "../../styles/theme"
import { supabase } from "../../lib/supabase"
import { useAuth } from "../../contexts/AuthContext"
import { useScopedUserId } from "../../contexts/OfficeManagerScopeContext"
import { useProjectHubAccess } from "../../hooks/useProjectHubAccess"
import { resolveAccountStructureOwnerId } from "../../lib/accountStructureOwner"
import { notifyProfileMetadataApplied } from "../../lib/profileMetadataEvents"
import { loadLinkableOrgUsers, type LinkableOrgUser } from "../../lib/orgChartMembers"
import {
  loadExternalContactsFromMetadata,
  mergeExternalContactsMetadata,
  upsertExternalContact,
  type ExternalContact,
  type ExternalContactsDoc,
} from "../../lib/externalContacts"
import {
  allocateProjectDisplayId,
  correspondenceBelongsToProject,
  createBusinessProject,
  loadBusinessProjectsFromMetadata,
  mergeBusinessProjectsMetadata,
  persistBusinessProjectsLibraryOnto,
  projectLabel,
  projectsForStatus,
  resolveProjectWorkflowDoc,
  upsertBusinessProject,
  upsertNodeAssignees,
  type BusinessProject,
  type BusinessProjectStatus,
  type ProjectStepAssignee,
} from "../../lib/businessProjects"
import { loadProjectWorkflowsFromMetadata } from "../../lib/projectWorkflows"
import { loadProjectHubPrefsFromMetadata, PROJECT_HUB_OPTIONAL_FIELD_DEFS } from "../../lib/projectHubPrefs"
import { consumeQueuedProjectFocus } from "../../lib/projectNavigation"
import { queueCustomerProfile } from "../../lib/customerNavigation"
import { loadCustomerCalendarEventsForProfile } from "../../lib/calendarEventProfile"
import { formatAppError } from "../../lib/formatAppError"
import { formatDocumentNumber, parseDocumentNumberSettings } from "../../lib/documentNumberFormat"
import {
  loadProjectViewSettingsFromMetadata,
  mergeProjectViewSettingsMetadata,
  PROJECT_EXTERNAL_FIELD_DEFS,
  type ProjectViewSettingsV1,
} from "../../lib/projectViewSettings"
import CreateProjectModal from "../../components/CreateProjectModal"
import ProjectViewSettingsPanel from "../../components/ProjectViewSettingsPanel"

type Props = { setPage: (page: string) => void }

type CommRow = {
  id: string
  created_at: string | null
  event_type: string | null
  subject: string | null
  body: string | null
  direction: string | null
  customer_id: string | null
  metadata?: unknown
}

type ExternalDraft = {
  nodeId: string
  slotIndex: number | null
  name: string
  email: string
  phone: string
  title: string
  company: string
}

const secondaryBtn: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: "var(--scheme-on-light-surface)",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
}

function emptyDraft(nodeId: string, slotIndex: number | null): ExternalDraft {
  return { nodeId, slotIndex, name: "", email: "", phone: "", title: "", company: "" }
}

function selectValue(a: ProjectStepAssignee): string {
  if (a.kind === "user" && a.userId) return `user:${a.userId}`
  if (a.kind === "external" && a.externalContactId) return `ext:${a.externalContactId}`
  return ""
}

function parseSelectValue(raw: string, keepId: string): ProjectStepAssignee | null {
  if (!raw || raw === "__new_external__") return null
  if (raw.startsWith("user:")) {
    const userId = raw.slice(5)
    return { id: keepId || `asg-${userId}`, kind: "user", userId, externalContactId: null }
  }
  if (raw.startsWith("ext:")) {
    const externalContactId = raw.slice(4)
    return { id: keepId || `asg-${externalContactId}`, kind: "external", userId: null, externalContactId }
  }
  return null
}

function assigneesForNode(project: BusinessProject, nodeId: string, fallback: ProjectStepAssignee[]): ProjectStepAssignee[] {
  const stored = project.stepAssignments.find((a) => a.nodeId === nodeId)?.assignees
  if (stored && stored.length) return stored
  return fallback
}

export default function CustomersProjectsPage({ setPage }: Props) {
  const { user } = useAuth()
  const userId = useScopedUserId() ?? user?.id ?? null
  const access = useProjectHubAccess()
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [ownerMeta, setOwnerMeta] = useState<unknown>(null)
  const [projects, setProjects] = useState(() => loadBusinessProjectsFromMetadata(null))
  const [section, setSection] = useState<BusinessProjectStatus>("active")
  const [selectedId, setSelectedId] = useState<string | null>(() => consumeQueuedProjectFocus())
  const [members, setMembers] = useState<LinkableOrgUser[]>([])
  const [externalsDoc, setExternalsDoc] = useState<ExternalContactsDoc>(() => loadExternalContactsFromMetadata(null))
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({})
  const [comms, setComms] = useState<CommRow[]>([])
  const [calendarTitles, setCalendarTitles] = useState<Array<{ id: string; title: string }>>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [assignAfter, setAssignAfter] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [viewSettings, setViewSettings] = useState<ProjectViewSettingsV1>(() => loadProjectViewSettingsFromMetadata(null))
  const [createOpen, setCreateOpen] = useState(false)
  const [externalDraft, setExternalDraft] = useState<ExternalDraft | null>(null)

  const reload = useCallback(async () => {
    if (!supabase || !userId) return
    const oid = await resolveAccountStructureOwnerId(supabase, userId)
    setOwnerId(oid)
    const { data, error } = await supabase.from("profiles").select("metadata").eq("id", oid).maybeSingle()
    if (error) throw error
    setOwnerMeta(data?.metadata ?? null)
    setProjects(loadBusinessProjectsFromMetadata(data?.metadata))
    setExternalsDoc(loadExternalContactsFromMetadata(data?.metadata))
    setViewSettings(loadProjectViewSettingsFromMetadata(data?.metadata))
    const { data: selfRow } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
    setAssignAfter(loadProjectHubPrefsFromMetadata(selfRow?.metadata).assign_worksteps_after_create)
    const team = await loadLinkableOrgUsers(supabase, oid)
    setMembers(team)
  }, [userId])

  useEffect(() => {
    void reload().catch((e: unknown) => setErr(formatAppError(e)))
  }, [reload])

  const listed = useMemo(() => projectsForStatus(projects, section), [projects, section])
  const selected = listed.find((p) => p.id === selectedId) ?? projects.projects.find((p) => p.id === selectedId) ?? null
  const workflowLib = useMemo(() => loadProjectWorkflowsFromMetadata(ownerMeta), [ownerMeta])
  const workflowDoc = useMemo(
    () => (selected ? resolveProjectWorkflowDoc(selected, ownerMeta, workflowLib) : null),
    [selected, ownerMeta, workflowLib],
  )
  const idPreview = useMemo(() => {
    const settings = parseDocumentNumberSettings(
      ownerMeta && typeof ownerMeta === "object" && !Array.isArray(ownerMeta) ? (ownerMeta as Record<string, unknown>) : {},
      "project",
    )
    return settings.enabled ? formatDocumentNumber(settings) : null
  }, [ownerMeta])

  useEffect(() => {
    if (!selected && listed[0]) setSelectedId(listed[0].id)
  }, [listed, selected])

  useEffect(() => {
    if (!supabase || !ownerId || !selected) {
      setComms([])
      setCalendarTitles([])
      return
    }
    let cancelled = false
    const project = selected
    void (async () => {
      const ids = project.customerIds
      const nameMap: Record<string, string> = {}
      if (ids.length) {
        const { data } = await supabase.from("customers").select("id, display_name").eq("user_id", ownerId).in("id", ids)
        for (const row of data ?? []) {
          nameMap[String(row.id)] = (row.display_name as string | null)?.trim() || "Customer"
        }
      }
      if (!cancelled) setCustomerNames(nameMap)

      const byId = new Map<string, CommRow>()
      const pushRow = (row: Record<string, unknown>) => {
        const mapped: CommRow = {
          id: String(row.id),
          created_at: typeof row.created_at === "string" ? row.created_at : null,
          event_type: typeof row.event_type === "string" ? row.event_type : null,
          subject: typeof row.subject === "string" ? row.subject : null,
          body: typeof row.body === "string" ? row.body : null,
          direction: typeof row.direction === "string" ? row.direction : null,
          customer_id: typeof row.customer_id === "string" ? row.customer_id : null,
          metadata: row.metadata,
        }
        if (correspondenceBelongsToProject(project, mapped, "communication")) byId.set(mapped.id, mapped)
      }

      if (project.linkedCommunicationIds.length) {
        const { data } = await supabase
          .from("communication_events")
          .select("id, created_at, event_type, subject, body, direction, customer_id, metadata")
          .eq("user_id", ownerId)
          .in("id", project.linkedCommunicationIds)
        for (const row of data ?? []) pushRow(row as Record<string, unknown>)
      }

      const { data: tagged } = await supabase
        .from("communication_events")
        .select("id, created_at, event_type, subject, body, direction, customer_id, metadata")
        .eq("user_id", ownerId)
        .filter("metadata->>project_id", "eq", project.id)
        .order("created_at", { ascending: false })
        .limit(80)
      for (const row of tagged ?? []) pushRow(row as Record<string, unknown>)

      if (ids.length) {
        const { data: evs } = await supabase
          .from("communication_events")
          .select("id, created_at, event_type, subject, body, direction, customer_id, metadata")
          .eq("user_id", ownerId)
          .in("customer_id", ids)
          .order("created_at", { ascending: false })
          .limit(120)
        for (const row of evs ?? []) pushRow(row as Record<string, unknown>)
      }

      if (!cancelled) {
        setComms(
          [...byId.values()].sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""))),
        )
      }

      const cal = new Map<string, string>()
      if (project.linkedEventIds.length) {
        const { data } = await supabase.from("calendar_events").select("id, title, metadata").eq("user_id", ownerId).in("id", project.linkedEventIds)
        for (const ev of data ?? []) {
          if (correspondenceBelongsToProject(project, { id: String(ev.id), metadata: ev.metadata }, "communication") || project.linkedEventIds.includes(String(ev.id))) {
            cal.set(String(ev.id), String(ev.title ?? "Job"))
          }
        }
      }
      const { data: taggedCal } = await supabase
        .from("calendar_events")
        .select("id, title, metadata")
        .eq("user_id", ownerId)
        .filter("metadata->>project_id", "eq", project.id)
        .limit(40)
      for (const ev of taggedCal ?? []) cal.set(String(ev.id), String(ev.title ?? "Job"))
      for (const cid of ids) {
        const events = await loadCustomerCalendarEventsForProfile(supabase, ownerId, cid, 30)
        for (const ev of events) {
          if (correspondenceBelongsToProject(project, ev, "communication") || project.linkedEventIds.includes(ev.id)) {
            cal.set(ev.id, ev.title)
          }
        }
      }
      if (!cancelled) setCalendarTitles([...cal.entries()].map(([id, title]) => ({ id, title })))
    })()
    return () => {
      cancelled = true
    }
  }, [ownerId, selected])

  async function persistOwnerMeta(mutator: (prev: Record<string, unknown>) => Record<string, unknown>) {
    if (!supabase || !ownerId) return
    setBusy(true)
    setErr("")
    try {
      const { data } = await supabase.from("profiles").select("metadata").eq("id", ownerId).maybeSingle()
      const prev =
        data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
          ? { ...(data.metadata as Record<string, unknown>) }
          : {}
      const merged = mutator(prev)
      const { error } = await supabase.from("profiles").update({ metadata: merged }).eq("id", ownerId)
      if (error) throw error
      notifyProfileMetadataApplied(ownerId, merged)
      setOwnerMeta(merged)
      setProjects(loadBusinessProjectsFromMetadata(merged))
      setExternalsDoc(loadExternalContactsFromMetadata(merged))
      setViewSettings(loadProjectViewSettingsFromMetadata(merged))
    } catch (e: unknown) {
      setErr(formatAppError(e))
    } finally {
      setBusy(false)
    }
  }

  async function saveProject(next: BusinessProject) {
    await persistOwnerMeta((prev) => mergeBusinessProjectsMetadata(prev, upsertBusinessProject(projects, next)))
  }

  async function handleCreate(input: {
    name: string
    useMainWorkflow: boolean
    projectWorkflowId: string | null
    customFields: Parameters<typeof createBusinessProject>[0]["customFields"]
  }) {
    if (!supabase || !ownerId) return
    setBusy(true)
    setErr("")
    try {
      const { displayId, nextMeta } = await allocateProjectDisplayId(supabase, ownerId)
      const project = createBusinessProject({
        name: input.name,
        displayId,
        useMainWorkflow: input.useMainWorkflow,
        projectWorkflowId: input.projectWorkflowId,
        customFields: input.customFields,
      })
      const nextLib = upsertBusinessProject(projects, project)
      const merged = await persistBusinessProjectsLibraryOnto(supabase, ownerId, nextLib, nextMeta)
      notifyProfileMetadataApplied(ownerId, merged)
      setOwnerMeta(merged)
      setProjects(nextLib)
      setSelectedId(project.id)
      setCreateOpen(false)
    } catch (e: unknown) {
      setErr(formatAppError(e))
    } finally {
      setBusy(false)
    }
  }

  function nodeFallbackAssignees(nodeId: string): ProjectStepAssignee[] {
    const n = workflowDoc?.nodes.find((row) => row.id === nodeId)
    const out: ProjectStepAssignee[] = []
    if (n?.assignedUserId) {
      out.push({ id: `asg-${n.assignedUserId}`, kind: "user", userId: n.assignedUserId, externalContactId: null })
    }
    return out
  }

  function saveNodeAssignees(nodeId: string, assignees: ProjectStepAssignee[]) {
    if (!selected) return
    void saveProject({ ...selected, stepAssignments: upsertNodeAssignees(selected.stepAssignments, nodeId, assignees.filter(Boolean)) })
  }

  async function saveExternalAssignee(draft: ExternalDraft) {
    if (!selected) return
    const req = viewSettings.external_fields
    if (!draft.name.trim()) {
      setErr("Name is required for an external assignee.")
      return
    }
    if (req.email === "required" && !draft.email.trim()) {
      setErr("Email is required for an external assignee.")
      return
    }
    if (req.phone === "required" && !draft.phone.trim()) {
      setErr("Phone number is required for an external assignee.")
      return
    }
    if (req.title === "required" && !draft.title.trim()) {
      setErr("Title is required for an external assignee.")
      return
    }
    if (req.company === "required" && !draft.company.trim()) {
      setErr("Company is required for an external assignee.")
      return
    }
    const contact: ExternalContact = {
      id: `ext-${crypto.randomUUID().slice(0, 8)}`,
      displayName: draft.name.trim(),
      email: draft.email.trim() || null,
      phone: draft.phone.trim() || null,
      role: draft.title.trim() || null,
      company: draft.company.trim() || null,
    }
    const current = assigneesForNode(selected, draft.nodeId, nodeFallbackAssignees(draft.nodeId))
    const nextAssignee: ProjectStepAssignee = {
      id: `asg-${contact.id}`,
      kind: "external",
      userId: null,
      externalContactId: contact.id,
    }
    const nextAssignees =
      draft.slotIndex != null && draft.slotIndex >= 0 && draft.slotIndex < current.length
        ? current.map((a, i) => (i === draft.slotIndex ? nextAssignee : a))
        : [...current.filter((a) => selectValue(a)), nextAssignee]
    await persistOwnerMeta((prev) => {
      const nextExt = upsertExternalContact(loadExternalContactsFromMetadata(prev), contact)
      const withExt = mergeExternalContactsMetadata(prev, nextExt)
      const nextProj = { ...selected, stepAssignments: upsertNodeAssignees(selected.stepAssignments, draft.nodeId, nextAssignees) }
      return mergeBusinessProjectsMetadata(withExt, upsertBusinessProject(projects, nextProj))
    })
    setExternalDraft(null)
  }

  if (!access.includeProjectWorkflows) {
    return (
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "16px 20px 40px" }}>
        <button type="button" onClick={() => setPage("customers")} style={secondaryBtn}>
          ← Customers
        </button>
        <h1 style={{ margin: "16px 0 8px", fontSize: 22, fontWeight: 800 }}>Project View</h1>
        <p style={{ color: "#64748b", fontSize: 14 }}>
          Turn on &quot;Include advanced Project Workflows and views&quot; in My Business Workflow → Settings, or ask your
          account owner to share it in Team Management.
        </p>
      </div>
    )
  }

  const visibleExternalFields = PROJECT_EXTERNAL_FIELD_DEFS.filter((d) => viewSettings.external_fields[d.key] !== "hidden")

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 20px 40px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 16 }}>
        <button type="button" onClick={() => setPage("customers")} style={secondaryBtn}>
          ← Customers
        </button>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, flex: 1 }}>Project View</h1>
        <button type="button" onClick={() => setCreateOpen(true)} style={secondaryBtn}>
          Create project
        </button>
        <button type="button" onClick={() => setSettingsOpen(true)} style={secondaryBtn}>
          Settings
        </button>
      </div>
      {err ? <p style={{ color: "#b91c1c" }}>{err}</p> : null}

      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {(["active", "completed", "cancelled"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSection(s)}
            style={{
              ...secondaryBtn,
              borderColor: section === s ? theme.primary : theme.border,
              color: section === s ? theme.primary : theme.text,
              textTransform: "capitalize",
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: 16, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 8 }}>
          {listed.length === 0 ? (
            <p style={{ color: "#94a3b8", fontSize: 13 }}>No {section} projects.</p>
          ) : (
            listed.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                style={{
                  textAlign: "left",
                  padding: "12px 12px",
                  borderRadius: 10,
                  border: `1px solid ${selectedId === p.id ? theme.primary : theme.border}`,
                  background: selectedId === p.id ? "#fff7ed" : "#fff",
                  color: "var(--scheme-on-light-surface)",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 14, color: "inherit" }}>{projectLabel(p)}</div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
                  {p.customerIds.length} customer{p.customerIds.length === 1 ? "" : "s"} ·{" "}
                  {p.useMainWorkflow ? "Main workflow" : "Project workflow"}
                </div>
              </button>
            ))
          )}
        </div>

        <div>
          {!selected ? (
            <p style={{ color: "#94a3b8" }}>Select a project.</p>
          ) : (
            <div style={{ display: "grid", gap: 16 }}>
              <header
                style={{
                  padding: 16,
                  borderRadius: 12,
                  border: `1px solid ${theme.border}`,
                  background: "linear-gradient(135deg, #fff7ed 0%, #ffffff 55%)",
                }}
              >
                <input
                  value={selected.name}
                  onChange={(e) => void saveProject({ ...selected, name: e.target.value })}
                  style={{ ...theme.formInput, fontWeight: 800, fontSize: 18 }}
                />
                {selected.displayId ? (
                  <p style={{ margin: "6px 0 0", fontSize: 12, color: "#475569", fontWeight: 700 }}>{selected.displayId}</p>
                ) : null}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                  <select
                    value={selected.status}
                    onChange={(e) => void saveProject({ ...selected, status: e.target.value as BusinessProjectStatus })}
                    style={theme.formInput}
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <select
                    value={selected.useMainWorkflow ? "main" : selected.projectWorkflowId ?? "main"}
                    onChange={(e) => {
                      const v = e.target.value
                      void saveProject({
                        ...selected,
                        useMainWorkflow: v === "main",
                        projectWorkflowId: v === "main" ? null : v,
                      })
                    }}
                    style={theme.formInput}
                  >
                    <option value="main">Main business workflow</option>
                    {workflowLib.entries.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title}
                      </option>
                    ))}
                  </select>
                </div>
                <p style={{ margin: "8px 0 0", fontSize: 12, color: "#64748b" }}>
                  Workflow steps stay in sync with the chart you selected. Assign people here without changing the template.
                </p>
              </header>

              <section style={cardStyle}>
                <h2 style={h2Style}>Customers on this project</h2>
                {selected.customerIds.length === 0 ? (
                  <p style={empty}>No customers for project yet.</p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {selected.customerIds.map((id) => (
                      <li key={id} style={{ marginBottom: 6 }}>
                        <button
                          type="button"
                          onClick={() => {
                            queueCustomerProfile(id)
                            setPage("customer-profile")
                          }}
                          style={{ background: "none", border: "none", color: theme.primary, fontWeight: 700, cursor: "pointer", padding: 0 }}
                        >
                          {customerNames[id] ?? id.slice(0, 8)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section style={cardStyle}>
                <h2 style={h2Style}>Project communications</h2>
                <p style={hint}>
                  Only emails and messages tagged to this project appear here. A customer can belong to more than one
                  project; untagged correspondence stays on the customer file.
                </p>
                {comms.length === 0 ? (
                  <p style={empty}>No communications for project yet.</p>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {comms.slice(0, 40).map((c) => (
                      <div key={c.id} style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "#f8fafc" }}>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>
                          {(c.event_type || "message").toUpperCase()} · {c.direction || "—"}
                        </div>
                        <div style={{ fontSize: 13, marginTop: 4 }}>{c.subject || c.body?.slice(0, 180) || "—"}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>
                          {c.created_at ? new Date(c.created_at).toLocaleString() : ""}
                          {c.customer_id && customerNames[c.customer_id] ? ` · ${customerNames[c.customer_id]}` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section style={cardStyle}>
                <h2 style={h2Style}>Scheduled jobs</h2>
                {calendarTitles.length === 0 ? (
                  <p style={empty}>No calendar jobs for this project yet.</p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {calendarTitles.map((ev) => (
                      <li key={ev.id}>{ev.title}</li>
                    ))}
                  </ul>
                )}
              </section>

              <section style={cardStyle}>
                <h2 style={h2Style}>Workflow steps</h2>
                <p style={hint}>
                  {assignAfter
                    ? "Assign organization users or external people after the project exists. Use Settings to choose required external fields and whether steps may have more than one assignee."
                    : "Template assignments apply here; you can still change them per project."}
                </p>
                {!workflowDoc || workflowDoc.nodes.length === 0 ? (
                  <p style={empty}>No workflow steps to assign.</p>
                ) : (
                  <div style={{ display: "grid", gap: 12 }}>
                    {[...workflowDoc.nodes]
                      .sort((a, b) => a.order - b.order)
                      .map((n) => {
                        const rows = assigneesForNode(selected, n.id, nodeFallbackAssignees(n.id))
                        const shown = rows.length ? rows : [{ id: `asg-empty-${n.id}`, kind: "user" as const, userId: null, externalContactId: null }]
                        return (
                          <div key={n.id} style={{ padding: 10, borderRadius: 10, border: `1px solid ${theme.border}`, background: "#f8fafc" }}>
                            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{n.label}</div>
                            {shown.map((a, idx) => (
                              <div key={`${a.id}-${idx}`} style={{ display: "grid", gap: 6, marginBottom: 8 }}>
                                <select
                                  value={selectValue(a)}
                                  onChange={(e) => {
                                    const v = e.target.value
                                    if (v === "__new_external__") {
                                      setExternalDraft(emptyDraft(n.id, idx))
                                      return
                                    }
                                    const parsed = parseSelectValue(v, a.id)
                                    const next = [...shown]
                                    if (parsed) next[idx] = parsed
                                    else next.splice(idx, 1)
                                    saveNodeAssignees(n.id, next)
                                  }}
                                  style={theme.formInput}
                                  disabled={busy}
                                >
                                  <option value="">Unassigned</option>
                                  {members.map((m) => (
                                    <option key={m.id} value={`user:${m.id}`}>
                                      {m.displayName}
                                    </option>
                                  ))}
                                  {externalsDoc.contacts.map((c) => (
                                    <option key={c.id} value={`ext:${c.id}`}>
                                      {c.displayName} (External)
                                    </option>
                                  ))}
                                  <option value="__new_external__">Add new External Assignee…</option>
                                </select>
                                {viewSettings.allow_multiple_assignees && idx === shown.length - 1 ? (
                                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 600 }}>
                                    <input
                                      type="checkbox"
                                      checked={false}
                                      onChange={(e) => {
                                        if (!e.target.checked) return
                                        saveNodeAssignees(n.id, [
                                          ...shown.filter((row) => selectValue(row)),
                                          { id: `asg-${crypto.randomUUID().slice(0, 8)}`, kind: "user", userId: null, externalContactId: null },
                                        ])
                                      }}
                                    />
                                    Add additional assignee
                                  </label>
                                ) : null}
                              </div>
                            ))}
                            {externalDraft?.nodeId === n.id ? (
                              <div style={{ display: "grid", gap: 8, marginTop: 4, padding: 10, borderRadius: 8, background: "#fff", border: `1px solid ${theme.border}` }}>
                                {visibleExternalFields.map((d) => (
                                  <label key={d.key} style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                                    {d.label}
                                    {viewSettings.external_fields[d.key] === "required" ? " *" : ""}
                                    <input
                                      value={
                                        d.key === "name"
                                          ? externalDraft.name
                                          : d.key === "email"
                                            ? externalDraft.email
                                            : d.key === "phone"
                                              ? externalDraft.phone
                                              : d.key === "title"
                                                ? externalDraft.title
                                                : externalDraft.company
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value
                                        setExternalDraft((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                name: d.key === "name" ? val : prev.name,
                                                email: d.key === "email" ? val : prev.email,
                                                phone: d.key === "phone" ? val : prev.phone,
                                                title: d.key === "title" ? val : prev.title,
                                                company: d.key === "company" ? val : prev.company,
                                              }
                                            : prev,
                                        )
                                      }}
                                      style={theme.formInput}
                                    />
                                  </label>
                                ))}
                                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                                  <button type="button" onClick={() => setExternalDraft(null)} style={secondaryBtn}>
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void saveExternalAssignee(externalDraft)}
                                    style={{ ...secondaryBtn, background: theme.primary, borderColor: theme.primary, color: "#fff" }}
                                  >
                                    Save external assignee
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        )
                      })}
                  </div>
                )}
              </section>

              <section style={cardStyle}>
                <h2 style={h2Style}>Project fields</h2>
                {PROJECT_HUB_OPTIONAL_FIELD_DEFS.map((d) => (
                  <label key={d.key} style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 10 }}>
                    {d.label}
                    {d.key === "notes" ? (
                      <textarea
                        value={selected.customFields[d.key] ?? ""}
                        onChange={(e) =>
                          void saveProject({ ...selected, customFields: { ...selected.customFields, [d.key]: e.target.value } })
                        }
                        rows={3}
                        style={theme.formInput}
                      />
                    ) : (
                      <input
                        value={selected.customFields[d.key] ?? ""}
                        onChange={(e) =>
                          void saveProject({ ...selected, customFields: { ...selected.customFields, [d.key]: e.target.value } })
                        }
                        style={theme.formInput}
                      />
                    )}
                  </label>
                ))}
              </section>
            </div>
          )}
        </div>
      </div>

      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        customerName=""
        projectLibrary={workflowLib}
        displayIdPreview={idPreview}
        busy={busy}
        error={err}
        onCreate={(input) => void handleCreate(input)}
      />
      <ProjectViewSettingsPanel
        open={settingsOpen}
        settings={viewSettings}
        busy={busy}
        onClose={() => setSettingsOpen(false)}
        onChange={setViewSettings}
        onSave={() => {
          void persistOwnerMeta((prev) => mergeProjectViewSettingsMetadata(prev, viewSettings)).then(() => setSettingsOpen(false))
        }}
      />
    </div>
  )
}

const cardStyle: CSSProperties = {
  padding: 16,
  borderRadius: 12,
  border: `1px solid ${theme.border}`,
  background: "#fff",
}

const h2Style: CSSProperties = { margin: "0 0 8px", fontSize: 15, fontWeight: 800 }
const empty: CSSProperties = { margin: 0, fontSize: 13, color: "#94a3b8" }
const hint: CSSProperties = { margin: "0 0 10px", fontSize: 12, color: "#64748b", lineHeight: 1.45 }
