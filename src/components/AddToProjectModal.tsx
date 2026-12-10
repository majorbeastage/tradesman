import { useEffect, useState, type CSSProperties } from "react"
import { theme } from "../styles/theme"
import { projectLabel, type BusinessProject } from "../lib/businessProjects"

type Props = {
  open: boolean
  onClose: () => void
  customerName: string
  activeProjects: BusinessProject[]
  busy?: boolean
  error?: string
  onAdd: (projectId: string) => void
  onCreateNew: () => void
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
  width: "min(480px, 100%)",
  background: "#fff",
  borderRadius: 14,
  border: `1px solid ${theme.border}`,
  padding: 18,
  boxShadow: "0 24px 48px rgba(15,23,42,0.18)",
}

export default function AddToProjectModal({
  open,
  onClose,
  customerName,
  activeProjects,
  busy,
  error,
  onAdd,
  onCreateNew,
}: Props) {
  const [projectId, setProjectId] = useState("")

  useEffect(() => {
    if (!open) return
    setProjectId(activeProjects[0]?.id ?? "")
  }, [open, activeProjects])

  if (!open) return null

  return (
    <div role="dialog" aria-modal aria-labelledby="add-to-project-title" style={overlay} onClick={onClose}>
      <div style={card} onClick={(e) => e.stopPropagation()}>
        <h2 id="add-to-project-title" style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: theme.text }}>
          Add to project
        </h2>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "#64748b", lineHeight: 1.45 }}>
          Add {customerName} to an open project. Communications stay on the customer file and also show in Project View when tagged.
        </p>
        {activeProjects.length === 0 ? (
          <>
            <p style={{ fontSize: 13, color: "#64748b" }}>No open projects yet.</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" onClick={onClose} style={secondaryBtn}>
                Cancel
              </button>
              <button type="button" onClick={onCreateNew} style={primaryBtn}>
                Create new project
              </button>
            </div>
          </>
        ) : (
          <>
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 10 }}>
              Open project
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} style={theme.formInput}>
                {activeProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {projectLabel(p)}
                  </option>
                ))}
              </select>
            </label>
            {error ? <p style={{ color: "#b91c1c", fontSize: 13 }}>{error}</p> : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" onClick={onClose} style={secondaryBtn}>
                Cancel
              </button>
              <button type="button" onClick={onCreateNew} style={secondaryBtn}>
                Create new project
              </button>
              <button type="button" disabled={busy || !projectId} onClick={() => onAdd(projectId)} style={primaryBtn}>
                {busy ? "Adding…" : "Add to project"}
              </button>
            </div>
          </>
        )}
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
