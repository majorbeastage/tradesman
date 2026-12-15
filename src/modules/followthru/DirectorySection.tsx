import { useMemo, useState } from "react"
import { blankContact, contactGaps, contactLabel, nodesInTreeOrder, umbrellaIds, type Contact } from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Banner, Btn, Check, controlStyle, ExtraFields, Field, Panel, Pill, stackStyle, useTone } from "./tone"

const BUILTIN = new Set(["crit_name", "crit_company", "crit_role", "crit_phone", "crit_email", "crit_region", "crit_escalation"])

export function DirectorySection({ focusId }: { focusId: string }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const [query, setQuery] = useState("")
  const [view, setView] = useState<"item" | "under" | "all">("item")
  const [form, setForm] = useState<Contact | null>(null)
  const [error, setError] = useState("")
  const [confirmId, setConfirmId] = useState("")
  const focus = state.nodes.find((node) => node.id === focusId) ?? state.nodes.find((node) => !node.parentId) ?? null

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const allowed = !focus || view === "all"
      ? null
      : new Set(view === "under" ? umbrellaIds(state, focus.id) : [focus.id])
    return state.contacts.filter((contact) => {
      if (allowed && !contact.nodeIds.some((id) => allowed.has(id))) return false
      if (!q) return true
      const blob = [contact.name, contact.company, contact.role, contact.phone, contact.email, contact.region, contact.fields.crit_trade].join(" ").toLowerCase()
      return blob.includes(q)
    })
  }, [focus, query, state, view])

  const enabled = new Set(state.criteria.filter((criterion) => criterion.enabled && criterion.target === "contact").map((criterion) => criterion.id))
  const requiredLabel = (id: string, fallback: string) => {
    const criterion = state.criteria.find((item) => item.id === id)
    return `${criterion?.label || fallback}${criterion?.required ? " *" : ""}`
  }
  const extras = state.criteria.filter((criterion) => criterion.enabled && criterion.target === "contact" && !BUILTIN.has(criterion.id) && criterion.input !== "contact")
  const tree = nodesInTreeOrder(state)

  function patch(partial: Partial<Contact>) {
    setForm((current) => (current ? { ...current, ...partial } : current))
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
      <Panel
        title="Directory"
        action={<Btn kind="ghost" onClick={() => { setError(""); setForm(blankContact(focusId)) }}>New contact</Btn>}
      >
        <div style={{ color: tone.muted, fontSize: 12, marginBottom: 8 }}>{focus ? focus.name : "No item selected"}</div>
        <select style={{ ...input, marginBottom: 8 }} value={view} onChange={(event) => setView(event.target.value as "item" | "under" | "all")}>
          <option value="item">This item only</option>
          <option value="under">This item and everything under it</option>
          <option value="all">Whole directory</option>
        </select>
        <input style={{ ...input, marginBottom: 10 }} placeholder="Search name, company, role, phone, email" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((contact) => {
            const gaps = contactGaps(state, contact)
            const escalation = state.contacts.find((item) => item.id === contact.escalationContactId)
            return (
              <button
                key={contact.id}
                type="button"
                onClick={() => { setError(""); setForm({ ...contact, fields: { ...contact.fields }, nodeIds: [...contact.nodeIds] }) }}
                style={{
                  textAlign: "left",
                  padding: 10,
                  borderRadius: 10,
                  border: `1px solid ${form?.id === contact.id ? tone.accent : tone.line}`,
                  background: tone.panel2,
                  color: tone.text,
                  cursor: "pointer",
                }}
              >
                <strong>{contactLabel(contact)}</strong>
                <div style={{ color: tone.muted, fontSize: 12, marginTop: 2 }}>{contact.role}{contact.company ? ` · ${contact.company}` : ""}</div>
                <div style={{ color: tone.muted, fontSize: 12 }}>{contact.phone}{contact.region ? ` · ${contact.region}` : ""}</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  {escalation ? <Pill>Escalates to {contactLabel(escalation)}</Pill> : null}
                  {!contact.active ? <Pill color={tone.warn}>Hidden</Pill> : null}
                  {gaps.length ? <Pill color={tone.danger}>Missing {gaps.join(", ")}</Pill> : null}
                </div>
              </button>
            )
          })}
          {rows.length === 0 ? <Banner>No contacts match that search.</Banner> : null}
        </div>
      </Panel>
      <Panel title={form?.id ? "Edit contact" : form ? "New contact" : "Contact"}>
        {!form ? <Banner>Select a contact, or add one. The answering line only reaches people in this directory.</Banner> : (
          <div style={stackStyle()}>
            {error ? <Banner bad>{error}</Banner> : null}
            {enabled.has("crit_name") ? <Field label={requiredLabel("crit_name", "Name")}><input style={input} value={form.name} onChange={(event) => patch({ name: event.target.value })} /></Field> : null}
            {enabled.has("crit_company") ? <Field label={requiredLabel("crit_company", "Company")}><input style={input} value={form.company} onChange={(event) => patch({ company: event.target.value })} /></Field> : null}
            {enabled.has("crit_role") ? <Field label={requiredLabel("crit_role", "Role")}><input style={input} value={form.role} onChange={(event) => patch({ role: event.target.value })} /></Field> : null}
            {enabled.has("crit_phone") ? <Field label={requiredLabel("crit_phone", "Phone number")}><input style={input} type="tel" value={form.phone} onChange={(event) => patch({ phone: event.target.value })} /></Field> : null}
            {enabled.has("crit_email") ? <Field label={requiredLabel("crit_email", "Email address")}><input style={input} type="email" value={form.email} onChange={(event) => patch({ email: event.target.value })} /></Field> : null}
            {enabled.has("crit_region") ? <Field label={requiredLabel("crit_region", "Region")}><input style={input} value={form.region} onChange={(event) => patch({ region: event.target.value })} /></Field> : null}
            {enabled.has("crit_escalation") ? (
            <Field label={requiredLabel("crit_escalation", "Escalation contact")}>
              <select style={input} value={form.escalationContactId} onChange={(event) => patch({ escalationContactId: event.target.value })}>
                <option value="">None</option>
                {state.contacts.filter((contact) => contact.id !== form.id).map((contact) => (
                  <option key={contact.id} value={contact.id}>{contactLabel(contact)}</option>
                ))}
              </select>
            </Field>
            ) : null}
            <ExtraFields criteria={extras} values={form.fields} onChange={(id, value) => patch({ fields: { ...form.fields, [id]: value } })} />
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ color: tone.muted, fontSize: 12, fontWeight: 700 }}>Assigned items</div>
              {tree.map(({ node, depth }) => (
                <label key={node.id} style={{ display: "flex", gap: 8, alignItems: "center", color: tone.text, fontSize: 13, paddingLeft: depth * 14 }}>
                  <input
                    type="checkbox"
                    checked={form.nodeIds.includes(node.id)}
                    onChange={(event) => {
                      const nodeIds = event.target.checked ? [...form.nodeIds, node.id] : form.nodeIds.filter((id) => id !== node.id)
                      patch({ nodeIds })
                    }}
                  />
                  {node.name}
                </label>
              ))}
            </div>
            <Check checked={form.active} onChange={(active) => patch({ active })} label="In the directory" />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Btn onClick={() => {
                const result = followThru.saveContact(form)
                if (!result.ok) { setError(result.error); return }
                setError("")
                const saved = { ...form, id: result.id }
                setForm(saved)
              }}>Save contact</Btn>
              {form.id ? (
                <Btn kind="danger" onClick={() => {
                  if (confirmId !== form.id) { setConfirmId(form.id); return }
                  followThru.removeContact(form.id)
                  setForm(null)
                  setConfirmId("")
                }}>{confirmId === form.id ? "Remove this contact" : "Remove"}</Btn>
              ) : null}
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}
