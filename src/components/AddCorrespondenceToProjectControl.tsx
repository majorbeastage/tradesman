import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { theme } from "../styles/theme"
import { supabase } from "../lib/supabase"
import { resolveAccountStructureOwnerId } from "../lib/accountStructureOwner"
import { notifyProfileMetadataApplied } from "../lib/profileMetadataEvents"
import { useProjectHubAccess } from "../hooks/useProjectHubAccess"
import {
  activeProjects,
  allocateProjectDisplayId,
  createBusinessProject,
  linkCorrespondenceToProject,
  loadBusinessProjectsFromMetadata,
  persistBusinessProjectsLibraryOnto,
  persistBusinessProjectsLibrary,
  projectLabel,
  tagRowMetadataWithProject,
  upsertBusinessProject,
} from "../lib/businessProjects"
import { loadProjectWorkflowsFromMetadata } from "../lib/projectWorkflows"
import { loadProjectHubPrefsFromMetadata } from "../lib/projectHubPrefs"
import CreateProjectModal from "./CreateProjectModal"
import type { ProjectHubOptionalFieldKey } from "../lib/projectHubPrefs"

type Props = {
  userId: string | null
  customerId: string | null
  customerName: string
  communicationEventId?: string | null
  messageId?: string | null
  subjectHint?: string
}

export default function AddCorrespondenceToProjectControl({
  userId,
  customerId,
  customerName,
  communicationEventId,
  messageId,
  subjectHint,
}: Props) {
  const access = useProjectHubAccess()
  const [open, setOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [projectsLib, setProjectsLib] = useState(() => loadBusinessProjectsFromMetadata(null))
  const [workflowLib, setWorkflowLib] = useState(() => loadProjectWorkflowsFromMetadata(null))
  const [prefs, setPrefs] = useState(() => loadProjectHubPrefsFromMetadata(null))
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [pickedId, setPickedId] = useState("")

  const reload = useCallback(async () => {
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
    if (!access.includeProjectWorkflows || !open) return
    void reload()
  }, [access.includeProjectWorkflows, open, reload])

  const openList = useMemo(() => activeProjects(projectsLib), [projectsLib])

  if (!access.includeProjectWorkflows || (!communicationEventId && !messageId)) return null

  async function tagOnto(projectId: string, lib = projectsLib, oid = ownerId) {
    if (!supabase || !oid) throw new Error("Not signed in")
    const existing = lib.projects.find((p) => p.id === projectId)
    if (!existing) throw new Error("Project not found")
    const nextProj = linkCorrespondenceToProject(existing, {
      customerId,
      communicationEventId,
      messageId,
    })
    const nextLib = upsertBusinessProject(lib, nextProj)
    const merged = await persistBusinessProjectsLibrary(supabase, oid, nextLib)
    notifyProfileMetadataApplied(oid, merged)
    setProjectsLib(nextLib)
    if (communicationEventId) await tagRowMetadataWithProject(supabase, "communication_events", communicationEventId, projectId)
    if (messageId) {
      try {
        await tagRowMetadataWithProject(supabase, "messages", messageId, projectId)
      } catch {
        /* messages.metadata may be missing */
      }
    }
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
        communicationEventId,
        messageId,
        useMainWorkflow: input.useMainWorkflow,
        projectWorkflowId: input.projectWorkflowId,
        customFields: input.customFields,
      })
      const nextLib = upsertBusinessProject(projectsLib, project)
      const merged = await persistBusinessProjectsLibraryOnto(supabase, oid, nextLib, nextMeta)
      notifyProfileMetadataApplied(oid, merged)
      setProjectsLib(nextLib)
      if (communicationEventId) await tagRowMetadataWithProject(supabase, "communication_events", communicationEventId, project.id)
      if (messageId) {
        try {
          await tagRowMetadataWithProject(supabase, "messages", messageId, project.id)
        } catch {
          /* ignore */
        }
      }
      setCreateOpen(false)
      setOpen(false)
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not create project")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        onClick={() => {
          setErr("")
          setOpen((v) => !v)
        }}
        style={linkBtn}
      >
        Add this correspondence to project
      </button>
      {open ? (
        <div style={{ marginTop: 8, display: "grid", gap: 8, padding: 10, borderRadius: 8, border: `1px solid ${theme.border}`, background: "#fff" }}>
          {openList.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>No open projects yet.</p>
          ) : (
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Active project
              <select value={pickedId} onChange={(e) => setPickedId(e.target.value)} style={theme.formInput}>
                <option value="">Select a project…</option>
                {openList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {projectLabel(p)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {err ? <p style={{ margin: 0, color: "#b91c1c", fontSize: 12 }}>{err}</p> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {openList.length > 0 ? (
              <button
                type="button"
                disabled={busy || !pickedId}
                onClick={() => {
                  void (async () => {
                    setBusy(true)
                    setErr("")
                    try {
                      const oid = ownerId ?? (userId ? await resolveAccountStructureOwnerId(supabase!, userId) : null)
                      await tagOnto(pickedId, projectsLib, oid)
                      setOpen(false)
                    } catch (e: unknown) {
                      setErr(e instanceof Error ? e.message : "Could not add to project")
                    } finally {
                      setBusy(false)
                    }
                  })()
                }}
                style={primaryBtn}
              >
                {busy ? "Adding…" : "Add to selected project"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={async () => {
                setCreateOpen(true)
                if (supabase && userId) {
                  const oid = ownerId ?? (await resolveAccountStructureOwnerId(supabase, userId))
                  const { displayId } = await allocateProjectDisplayId(supabase, oid)
                  setPreviewId(displayId)
                }
              }}
              style={secondaryBtn}
            >
              Create new project
            </button>
          </div>
        </div>
      ) : null}
      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        customerName={subjectHint?.trim() || customerName}
        projectLibrary={workflowLib}
        prefs={prefs}
        displayIdPreview={previewId}
        busy={busy}
        error={err}
        onCreate={(input) => void handleCreate(input)}
      />
    </div>
  )
}

const linkBtn: CSSProperties = {
  padding: "4px 0",
  border: "none",
  background: "none",
  color: theme.primary,
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
  textAlign: "left",
}

const secondaryBtn: CSSProperties = {
  padding: "6px 10px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: "var(--scheme-on-light-surface)",
  fontWeight: 600,
  fontSize: 12,
  cursor: "pointer",
}

const primaryBtn: CSSProperties = {
  ...secondaryBtn,
  background: theme.primary,
  borderColor: theme.primary,
  color: "#fff",
}
