import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { theme } from "../styles/theme"
import { supabase } from "../lib/supabase"
import { resolveAccountStructureOwnerId } from "../lib/accountStructureOwner"
import { notifyProfileMetadataApplied } from "../lib/profileMetadataEvents"
import {
  activeProjects,
  addCustomerToProject,
  allocateProjectDisplayId,
  createBusinessProject,
  loadBusinessProjectsFromMetadata,
  persistBusinessProjectsLibrary,
  persistBusinessProjectsLibraryOnto,
  tagCalendarEventWithProject,
  upsertBusinessProject,
} from "../lib/businessProjects"
import { loadProjectWorkflowsFromMetadata } from "../lib/projectWorkflows"
import { loadProjectHubPrefsFromMetadata } from "../lib/projectHubPrefs"
import { useProjectHubAccess } from "../hooks/useProjectHubAccess"
import { navigateToCustomersProjects } from "../lib/projectNavigation"
import CreateProjectModal from "./CreateProjectModal"
import AddToProjectModal from "./AddToProjectModal"
import type { ProjectHubOptionalFieldKey } from "../lib/projectHubPrefs"

type Props = {
  userId: string | null
  customerId: string
  customerName: string
  eventId?: string
  setPage?: (page: string) => void
  buttonStyle?: CSSProperties
}

export default function CustomerProjectActionButtons({
  userId,
  customerId,
  customerName,
  eventId,
  setPage,
  buttonStyle,
}: Props) {
  const access = useProjectHubAccess()
  const [createOpen, setCreateOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [projectsLib, setProjectsLib] = useState(() => loadBusinessProjectsFromMetadata(null))
  const [workflowLib, setWorkflowLib] = useState(() => loadProjectWorkflowsFromMetadata(null))
  const [prefs, setPrefs] = useState(() => loadProjectHubPrefsFromMetadata(null))

  const reloadMeta = useCallback(async () => {
    if (!supabase || !userId) return
    const oid = await resolveAccountStructureOwnerId(supabase, userId)
    setOwnerId(oid)
    const [{ data: owner }, { data: self }] = await Promise.all([
      supabase.from("profiles").select("metadata").eq("id", oid).maybeSingle(),
      supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle(),
    ])
    setProjectsLib(loadBusinessProjectsFromMetadata(owner?.metadata))
    setWorkflowLib(loadProjectWorkflowsFromMetadata(owner?.metadata))
    setPrefs(loadProjectHubPrefsFromMetadata(self?.metadata))
  }, [userId])

  useEffect(() => {
    if (!access.includeProjectWorkflows) return
    void reloadMeta()
  }, [access.includeProjectWorkflows, reloadMeta])

  const openList = useMemo(() => activeProjects(projectsLib), [projectsLib])

  if (!access.includeProjectWorkflows || !customerId) return null

  const style: CSSProperties = buttonStyle ?? {
    padding: "6px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.border}`,
    background: "#fff",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
    color: theme.text,
  }

  async function saveLibrary(next = projectsLib, oid = ownerId) {
    if (!supabase || !oid) throw new Error("Not signed in")
    const merged = await persistBusinessProjectsLibrary(supabase, oid, next)
    notifyProfileMetadataApplied(oid, merged)
    setProjectsLib(next)
    setOwnerId(oid)
  }

  async function handleCreate(input: {
    name: string
    useMainWorkflow: boolean
    projectWorkflowId: string | null
    customFields: Partial<Record<ProjectHubOptionalFieldKey, string>>
  }) {
    if (!supabase || !userId) return
    setBusy(true)
    setErr("")
    try {
      const oid = ownerId ?? (await resolveAccountStructureOwnerId(supabase, userId))
      const { displayId, nextMeta } = await allocateProjectDisplayId(supabase, oid)
      const project = createBusinessProject({
        name: input.name,
        displayId,
        customerId,
        eventId,
        useMainWorkflow: input.useMainWorkflow,
        projectWorkflowId: input.projectWorkflowId,
        customFields: input.customFields,
      })
      const next = upsertBusinessProject(projectsLib, project)
      const merged = await persistBusinessProjectsLibraryOnto(supabase, oid, next, nextMeta)
      notifyProfileMetadataApplied(oid, merged)
      setProjectsLib(next)
      setOwnerId(oid)
      if (eventId) await tagCalendarEventWithProject(supabase, eventId, project.id)
      setCreateOpen(false)
      navigateToCustomersProjects(setPage, project.id)
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not create project")
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd(projectId: string) {
    if (!supabase || !userId) return
    setBusy(true)
    setErr("")
    try {
      const oid = ownerId ?? (await resolveAccountStructureOwnerId(supabase, userId))
      const existing = projectsLib.projects.find((p) => p.id === projectId)
      if (!existing) throw new Error("Project not found")
      const next = upsertBusinessProject(projectsLib, addCustomerToProject(existing, customerId, eventId))
      await saveLibrary(next, oid)
      if (eventId) await tagCalendarEventWithProject(supabase, eventId, projectId)
      setAddOpen(false)
      navigateToCustomersProjects(setPage, projectId)
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not add to project")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => { setErr(""); setCreateOpen(true) }} style={style}>
        Create Project
      </button>
      <button type="button" onClick={() => { setErr(""); setAddOpen(true) }} style={style}>
        Add to Project
      </button>
      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        customerName={customerName}
        projectLibrary={workflowLib}
        prefs={prefs}
        busy={busy}
        error={err}
        onCreate={(input) => void handleCreate(input)}
      />
      <AddToProjectModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        customerName={customerName}
        activeProjects={openList}
        busy={busy}
        error={err}
        onAdd={(id) => void handleAdd(id)}
        onCreateNew={() => {
          setAddOpen(false)
          setCreateOpen(true)
        }}
      />
    </>
  )
}
