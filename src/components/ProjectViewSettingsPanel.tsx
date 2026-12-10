import type { CSSProperties } from "react"
import { theme } from "../styles/theme"
import {
  PROJECT_EXTERNAL_FIELD_DEFS,
  type ProjectFieldRequirement,
  type ProjectViewSettingsV1,
} from "../lib/projectViewSettings"

type Props = {
  open: boolean
  settings: ProjectViewSettingsV1
  busy?: boolean
  onClose: () => void
  onChange: (next: ProjectViewSettingsV1) => void
  onSave: () => void
}

const overlay: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 13000,
  background: "rgba(15,23,42,0.45)",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "flex-end",
}

const panel: CSSProperties = {
  width: "min(420px, 100%)",
  height: "100%",
  overflow: "auto",
  background: "#fff",
  borderLeft: `1px solid ${theme.border}`,
  padding: 18,
  boxShadow: "-12px 0 32px rgba(15,23,42,0.12)",
}

export default function ProjectViewSettingsPanel({ open, settings, busy, onClose, onChange, onSave }: Props) {
  if (!open) return null

  return (
    <div role="dialog" aria-modal aria-labelledby="project-view-settings-title" style={overlay} onClick={onClose}>
      <div style={panel} onClick={(e) => e.stopPropagation()}>
        <h2 id="project-view-settings-title" style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800 }}>
          Project View settings
        </h2>
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#64748b", lineHeight: 1.45 }}>
          Choose which details are required when you add an external assignee on a workstep, and whether a step can have
          more than one assignee.
        </p>

        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, fontWeight: 600, marginBottom: 16 }}>
          <input
            type="checkbox"
            checked={settings.allow_multiple_assignees}
            onChange={(e) => onChange({ ...settings, allow_multiple_assignees: e.target.checked })}
          />
          <span>
            Allow multiple assignees on a workstep
            <span style={{ display: "block", fontWeight: 500, color: "#64748b", marginTop: 4 }}>
              Shows “add additional assignee” next to each step.
            </span>
          </span>
        </label>

        <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 800 }}>External assignee fields</h3>
        <p style={{ margin: "0 0 12px", fontSize: 12, color: "#64748b" }}>
          These apply when you choose “Add new External Assignee” on a workstep.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          {PROJECT_EXTERNAL_FIELD_DEFS.map((d) => (
            <label key={d.key} style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              {d.label}
              <select
                value={settings.external_fields[d.key]}
                disabled={d.lockRequired}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    external_fields: {
                      ...settings.external_fields,
                      [d.key]: e.target.value as ProjectFieldRequirement,
                    },
                  })
                }
                style={theme.formInput}
              >
                <option value="required">Required</option>
                <option value="optional">Optional</option>
                {!d.lockRequired ? <option value="hidden">Hidden</option> : null}
              </select>
            </label>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 20 }}>
          <button type="button" onClick={onClose} style={secondaryBtn}>
            Close
          </button>
          <button type="button" disabled={busy} onClick={onSave} style={primaryBtn}>
            {busy ? "Saving…" : "Save settings"}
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
