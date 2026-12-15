import { createContext, useContext, type CSSProperties, type ReactNode } from "react"
import type { Criterion } from "../../lib/followthru/model"

export type Tone = {
  bg: string
  panel: string
  panel2: string
  line: string
  text: string
  muted: string
  accent: string
  accentText: string
  danger: string
  ok: string
  warn: string
  inputBg: string
  inputText: string
  chip: string
}

export const standaloneTone: Tone = {
  bg: "#10161d",
  panel: "#18212b",
  panel2: "#202b38",
  line: "rgba(231,238,246,0.14)",
  text: "#e7eef6",
  muted: "#9aafc3",
  accent: "#3dbea5",
  accentText: "#04241e",
  danger: "#ff9b9b",
  ok: "#8ee0b5",
  warn: "#f0d089",
  inputBg: "#0f1620",
  inputText: "#e7eef6",
  chip: "rgba(61,190,165,0.14)",
}

export const dockTone: Tone = {
  bg: "#e4e7ec",
  panel: "#ffffff",
  panel2: "#f8fafc",
  line: "#e5e7eb",
  text: "#111827",
  muted: "#4b5563",
  accent: "#f97316",
  accentText: "#431407",
  danger: "#b91c1c",
  ok: "#047857",
  warn: "#b45309",
  inputBg: "#ffffff",
  inputText: "#111827",
  chip: "#fff7ed",
}

const ToneContext = createContext<Tone>(standaloneTone)

export function ToneProvider({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <ToneContext.Provider value={tone}>{children}</ToneContext.Provider>
}

export function useTone() {
  return useContext(ToneContext)
}

export function controlStyle(tone: Tone): CSSProperties {
  return {
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 10px",
    borderRadius: 8,
    border: `1px solid ${tone.line}`,
    background: tone.inputBg,
    color: tone.inputText,
    font: "inherit",
    fontSize: 14,
  }
}

export function Panel({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  const tone = useTone()
  return (
    <section style={{ background: tone.panel, border: `1px solid ${tone.line}`, borderRadius: 14, padding: 14, minWidth: 0 }}>
      {title ? (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 16, color: tone.text }}>{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  const tone = useTone()
  return (
    <label style={{ display: "grid", gap: 4, color: tone.muted, fontSize: 12, fontWeight: 650 }}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Btn({
  children,
  onClick,
  kind = "primary",
  disabled,
  title,
}: {
  children: ReactNode
  onClick?: () => void
  kind?: "primary" | "ghost" | "danger" | "quiet"
  disabled?: boolean
  title?: string
}) {
  const tone = useTone()
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: "8px 12px",
        borderRadius: 8,
        font: "inherit",
        fontSize: 13,
        fontWeight: 700,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        border: kind === "primary" ? "none" : `1px solid ${kind === "danger" ? tone.danger : tone.line}`,
        background: kind === "primary" ? tone.accent : "transparent",
        color: kind === "primary" ? tone.accentText : kind === "danger" ? tone.danger : tone.text,
      }}
    >
      {children}
    </button>
  )
}

export function Banner({ children, bad }: { children: ReactNode; bad?: boolean }) {
  const tone = useTone()
  return (
    <div role="status" style={{ padding: "10px 12px", borderRadius: 10, background: bad ? "rgba(255,120,120,0.12)" : tone.chip, color: bad ? tone.danger : tone.text, fontSize: 13, lineHeight: 1.45 }}>
      {children}
    </div>
  )
}

export function Check({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  const tone = useTone()
  return (
    <label style={{ display: "flex", gap: 8, alignItems: "center", color: tone.text, fontSize: 13 }}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  )
}

export function Pill({ children, color }: { children: ReactNode; color?: string }) {
  const tone = useTone()
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 999, background: tone.chip, color: color ?? tone.accent, fontSize: 11, fontWeight: 750, letterSpacing: 0.2 }}>
      {children}
    </span>
  )
}

export function ExtraFields({
  criteria,
  values,
  onChange,
}: {
  criteria: Criterion[]
  values: Record<string, string>
  onChange: (id: string, value: string) => void
}) {
  const tone = useTone()
  const input = controlStyle(tone)
  return (
    <>
      {criteria.map((criterion) => (
        <Field key={criterion.id} label={`${criterion.label}${criterion.required ? " *" : ""}`}>
          {criterion.input === "longtext" ? (
            <textarea style={{ ...input, minHeight: 72 }} value={values[criterion.id] ?? ""} onChange={(event) => onChange(criterion.id, event.target.value)} />
          ) : criterion.input === "select" ? (
            <select style={input} value={values[criterion.id] ?? ""} onChange={(event) => onChange(criterion.id, event.target.value)}>
              <option value="">Select</option>
              {criterion.options.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          ) : (
            <input
              style={input}
              type={criterion.input === "email" ? "email" : criterion.input === "phone" ? "tel" : "text"}
              value={values[criterion.id] ?? ""}
              onChange={(event) => onChange(criterion.id, event.target.value)}
            />
          )}
        </Field>
      ))}
    </>
  )
}

export function stackStyle(): CSSProperties {
  return { display: "grid", gap: 12 }
}

export function columnsStyle(min = 280): CSSProperties {
  return { display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 12, alignItems: "start" }
}
