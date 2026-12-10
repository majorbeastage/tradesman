import { useEffect, useState, type CSSProperties } from "react"
import { theme } from "../styles/theme"
import type { ProjectHubOptionalFieldKey, ProjectHubPrefsV1 } from "../lib/projectHubPrefs"
import { PROJECT_HUB_OPTIONAL_FIELD_DEFS } from "../lib/projectHubPrefs"
import type { ProjectWorkflowsLibrary } from "../lib/projectWorkflows"

type Props = {
  open: boolean
  onClose: () => void
  customerName: string
  projectLibrary: ProjectWorkflowsLibrary
  prefs?: ProjectHubPrefsV1
  displayIdPreview?: string | null
  busy?: boolean
  error?: string
  onCreate: (input: {
    name: string
    useMainWorkflow: boolean
    projectWorkflowId: string | null
    customFields: Partial<Record<ProjectHubOptionalFieldKey, string>>
  }) => void
}

const overlay: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 13000,
  background: "rgba(15,23,42,0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
}

const card: CSSProperties = {
  width: "min(520px, 100%)",
  maxHeight: "86vh",
  overflow: "auto",
  background: "#fff",
  borderRadius: 14,
  border: `1px solid ${theme.border}`,
  padding: 18,
  boxShadow: "0 24px 48px rgba(15,23,42,0.18)",
}

export default function CreateProjectModal({
  open,
  onClose,
  customerName,
  projectLibrary,
  displayIdPreview,
  busy,
  error,
  onCreate,
}: Props) {
  const [name, setName] = useState("")
  const [source, setSource] = useState<"main" | "project">("main")
  const [projectWorkflowId, setProjectWorkflowId] = useState("")
  const [customFields, setCustomFields] = useState<Partial<Record<ProjectHubOptionalFieldKey, string>>>({})

  const optionalDefs = PROJECT_HUB_OPTIONAL_FIELD_DEFS

  useEffect(() => {
    if (!open) return
    setName(customerName ? `${customerName} project` : "")
    setSource("main")
    setProjectWorkflowId(projectLibrary.entries[0]?.id ?? "")
    setCustomFields({})
  }, [open, customerName, projectLibrary.entries])

  if (!open) return null

  return (
    <div role="dialog" aria-modal aria-labelledby="create-project-title" style={overlay} onClick={onClose}>
      <div style={card} onClick={(e) => e.stopPropagation()}>
        <h2 id="create-project-title" style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: theme.text }}>
          Create project
        </h2>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "#64748b", lineHeight: 1.45 }}>
          {customerName
            ? `Link ${customerName} to a project. The selected workflow stays in sync when you update it on My Business Workflow.`
            : "The selected workflow stays in sync when you update it on My Business Workflow. Correspondence can be tagged onto this project later."}
        </p>
        <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 10 }}>
          Project name
          <input value={name} onChange={(e) => setName(e.target.value)} style={theme.formInput} placeholder="Project name" />
        </label>
        {displayIdPreview ? (
          <p style={{ margin: "0 0 10px", fontSize: 12, color: "#475569" }}>
            Next project ID: <strong>{displayIdPreview}</strong>
          </p>
        ) : null}
        <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 10 }}>
          Workflow
          <select
            value={source === "main" ? "main" : projectWorkflowId}
            onChange={(e) => {
              if (e.target.value === "main") {
                setSource("main")
                return
              }
              setSource("project")
              setProjectWorkflowId(e.target.value)
            }}
            style={theme.formInput}
          >
            <option value="main">Main business workflow (live chart)</option>
            {projectLibrary.entries.length === 0 ? (
              <option value="" disabled>
                No project workflows yet — create one under Project Workflows
              </option>
            ) : (
              projectLibrary.entries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))
            )}
          </select>
        </label>
        {optionalDefs.map((d) => (
          <label key={d.key} style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 10 }}>
            {d.label}
            <input
              value={customFields[d.key] ?? ""}
              onChange={(e) => setCustomFields((prev) => ({ ...prev, [d.key]: e.target.value }))}
              style={theme.formInput}
            />
          </label>
        ))}
        {error ? <p style={{ color: "#b91c1c", fontSize: 13 }}>{error}</p> : null}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
          <button type="button" onClick={onClose} style={secondaryBtn}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !name.trim() || (source === "project" && !projectWorkflowId)}
            onClick={() =>
              onCreate({
                name: name.trim(),
                useMainWorkflow: source === "main",
                projectWorkflowId: source === "project" ? projectWorkflowId : null,
                customFields,
              })
            }
            style={primaryBtn}
          >
            {busy ? "Creating…" : "Create project"}
          </button>
        </div>
      </div>
    </div>
  )
}

const secondaryBtn: CSSProperties = {
  padding: "8px 14px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: "var(--scheme-on-light-surface)",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
}

const primaryBtn: CSSProperties = {
  ...secondaryBtn,
  background: theme.primary,
  borderColor: theme.primary,
  color: "#fff",
}
