import { useState } from "react"
import {
  contactLabel,
  sectionsFor,
  typeLabel,
  uid,
  type CriterionTarget,
  type LevelSection,
  type SectionKind,
} from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Board } from "./Board"
import { CallsSection } from "./CallsSection"
import { DirectorySection } from "./DirectorySection"
import { TicketsSection } from "./TicketsSection"
import { WorkflowSection } from "./WorkflowSection"
import { ProjectsSection } from "./ProjectsSection"
import { Banner, Btn, Check, controlStyle, ExtraFields, Field, Panel, Pill, useTone } from "./tone"

const KINDS: { id: SectionKind; label: string }[] = [
  { id: "locations", label: "Sub items" },
  { id: "equipment", label: "Equipment inventory" },
  { id: "directory", label: "Directory" },
  { id: "specifications", label: "Specifications" },
  { id: "communication", label: "Communication" },
  { id: "workflow", label: "Workflow" },
  { id: "custom", label: "Custom page" },
]

type FieldGroup = "contact" | "project" | "communication"

function noop() {}

export function LevelDesk({ focusId, onFocus }: { focusId: string; onFocus: (id: string) => void }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const [pane, setPane] = useState("")
  const [comm, setComm] = useState<"phone" | "email">("phone")
  const [group, setGroup] = useState<FieldGroup>("project")
  const [channel, setChannel] = useState<CriterionTarget>("call")
  const [fieldLabel, setFieldLabel] = useState("")
  const [fieldRequired, setFieldRequired] = useState(false)
  const [buttonLabel, setButtonLabel] = useState("")
  const [buttonKind, setButtonKind] = useState<SectionKind>("custom")
  const [templateName, setTemplateName] = useState("")
  const [childName, setChildName] = useState("")
  const [childTypeId, setChildTypeId] = useState("")
  const [equipName, setEquipName] = useState("")
  const [childError, setChildError] = useState("")
  const focus = state.nodes.find((node) => node.id === focusId) ?? state.nodes.find((node) => !node.parentId) ?? null
  const sections = focus ? sectionsFor(state, focus) : []
  const open = pane === "level-settings" || pane === "project-file" || sections.some((section) => section.id === pane && section.enabled) ? pane : ""
  const current = sections.find((section) => section.id === open)
  const children = focus
    ? state.nodes.filter((node) => node.parentId === focus.id).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    : []
  const pm = state.contacts.find((contact) => contact.id === focus?.pmContactId)
  const parentType = state.nodeTypes.find((type) => type.id === focus?.typeId)
  const childTypes = state.nodeTypes.filter((type) => parentType?.childTypeIds.includes(type.id))
  const equipment = state.equipment.filter((item) => item.nodeId === focus?.id)
  const refs = focus ? Object.entries(focus.refs).filter(([, value]) => value) : []

  function saveSections(next: LevelSection[]) {
    if (!focus || next.length === 0) return
    followThru.saveNodeSections(focus.id, next)
  }

  function addField() {
    const label = fieldLabel.trim()
    if (!label) return
    const target: CriterionTarget = group === "contact" ? "contact" : group === "project" ? "node" : channel
    followThru.addCriterion({ label, target, required: fieldRequired, input: "text", typeIds: [], options: [] })
    setFieldLabel("")
    setFieldRequired(false)
  }

  const fieldTarget = group === "contact" ? "contact" : group === "project" ? "node" : ""
  const fields = state.criteria.filter((criterion) => {
    if (!criterion.enabled) return false
    if (group === "communication") return criterion.target === "call" || criterion.target === "ticket"
    return criterion.target === fieldTarget
  })

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ maxHeight: open ? 300 : 680, overflow: "auto" }}>
        <Board focusId={focus?.id ?? ""} onFocus={onFocus} showRail={false} />
      </div>

      {focus ? (
        <section style={{ background: tone.panel, border: `1px solid ${tone.line}`, borderRadius: 14, padding: 12, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "start" }}>
            <div>
              <div style={{ color: tone.muted, fontSize: 12, fontWeight: 700 }}>{typeLabel(state, focus.typeId)}</div>
              <strong style={{ fontSize: 20 }}>{focus.name}</strong>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {refs.map(([key, value]) => <Pill key={key}>{value}</Pill>)}
                {refs.length === 0 ? <Pill>No id yet</Pill> : null}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Btn kind={open === "project-file" ? "primary" : "ghost"} onClick={() => setPane(open === "project-file" ? "" : "project-file")}>Project file</Btn>
              <Btn kind={open === "level-settings" ? "primary" : "ghost"} onClick={() => setPane(open === "level-settings" ? "" : "level-settings")}>Level settings</Btn>
            </div>
          </div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "start" }}>
            <div style={{ minWidth: 180 }}>
              <div style={{ color: tone.muted, fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Sub items</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {children.map((child) => (
                  <Btn key={child.id} kind="quiet" onClick={() => onFocus(child.id)}>{child.name}</Btn>
                ))}
                {children.length === 0 ? <span style={{ color: tone.muted, fontSize: 13 }}>None under this item</span> : null}
              </div>
            </div>
            <div>
              <div style={{ color: tone.muted, fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Overall PM</div>
              <div>{pm ? contactLabel(pm) : "Not set"}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {sections.filter((section) => section.enabled).map((section) => (
              <Btn key={section.id} kind={open === section.id ? "primary" : "quiet"} onClick={() => setPane(open === section.id ? "" : section.id)}>{section.label}</Btn>
            ))}
          </div>
        </section>
      ) : <Banner>Add a project to start the drawing.</Banner>}

      {focus && open === "project-file" ? <ProjectsSection focusId={focus.id} onFocus={onFocus} /> : null}

      {focus && current?.kind === "locations" ? (
        <Panel title={current.label}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
            {children.map((child) => {
              const people = state.contacts.filter((contact) => contact.active && contact.nodeIds.includes(child.id))
              const ref = child.refs.fmt_internal || child.refs.fmt_site || child.refs.fmt_client || child.refs.fmt_connection || ""
              return (
                <button key={child.id} type="button" onClick={() => onFocus(child.id)} style={{ textAlign: "left", padding: 12, borderRadius: 12, border: `1px solid ${tone.line}`, background: tone.panel2, color: tone.text, cursor: "pointer" }}>
                  <div style={{ color: tone.muted, fontSize: 11, fontWeight: 700 }}>{typeLabel(state, child.typeId)}</div>
                  <strong>{child.name}</strong>
                  <div style={{ color: tone.muted, fontSize: 12 }}>{ref || "No id"} · {people.length} local</div>
                </button>
              )
            })}
          </div>
          {children.length === 0 ? <Banner>Nothing sits under this item yet.</Banner> : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
            <Field label="New item">
              <input style={input} value={childName} onChange={(event) => setChildName(event.target.value)} placeholder="Name" />
            </Field>
            <Field label="Type">
              <select style={input} value={childTypeId || childTypes[0]?.id || ""} onChange={(event) => setChildTypeId(event.target.value)}>
                {childTypes.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
              </select>
            </Field>
            <Btn onClick={() => {
              const result = followThru.addNode({ parentId: focus.id, typeId: childTypeId || childTypes[0]?.id || "", name: childName })
              if (!result.ok) { setChildError(result.error); return }
              setChildError("")
              setChildName("")
              onFocus(result.id)
            }}>Add under this item</Btn>
          </div>
          {childError ? <div style={{ marginTop: 8 }}><Banner bad>{childError}</Banner></div> : null}
        </Panel>
      ) : null}

      {focus && current?.kind === "equipment" ? (
        <Panel title={current.label}>
          <div style={{ display: "grid", gap: 8 }}>
            {equipment.map((item) => (
              <div key={item.id} style={{ display: "grid", gridTemplateColumns: "minmax(140px, 1.4fr) 80px minmax(120px, 1fr) auto", gap: 8, alignItems: "center" }}>
                <input style={input} defaultValue={item.name} key={`${item.id}-name`} onBlur={(event) => followThru.updateEquipment(item.id, { name: event.target.value })} />
                <input style={input} defaultValue={item.quantity} key={`${item.id}-qty`} onBlur={(event) => followThru.updateEquipment(item.id, { quantity: event.target.value })} />
                <input style={input} defaultValue={item.place} placeholder="Where it sits" key={`${item.id}-place`} onBlur={(event) => followThru.updateEquipment(item.id, { place: event.target.value })} />
                <Btn kind="danger" onClick={() => followThru.removeEquipment(item.id)}>Remove</Btn>
              </div>
            ))}
            {equipment.length === 0 ? <Banner>No equipment is filed on this item.</Banner> : null}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "end" }}>
            <Field label="Add equipment">
              <input style={input} value={equipName} onChange={(event) => setEquipName(event.target.value)} placeholder="Name" />
            </Field>
            <Btn onClick={() => { followThru.addEquipment(focus.id, equipName); setEquipName("") }}>Add</Btn>
          </div>
        </Panel>
      ) : null}

      {focus && current?.kind === "directory" ? <DirectorySection focusId={focus.id} /> : null}

      {focus && current?.kind === "specifications" ? (
        <Panel title={current.label}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {refs.map(([key, value]) => {
              const fmt = state.idFormats.find((item) => item.id === key)
              return <Pill key={key}>{fmt?.label || "Id"} {value}</Pill>
            })}
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <ExtraFields
              criteria={state.criteria.filter((criterion) => criterion.enabled && criterion.target === "node" && (criterion.typeIds.length === 0 || criterion.typeIds.includes(focus.typeId)))}
              values={focus.fields}
              onChange={(id, value) => followThru.updateNode(focus.id, { fields: { [id]: value } })}
            />
          </div>
          <p style={{ color: tone.muted, fontSize: 12, margin: "10px 0 0" }}>Add or remove specification fields in Level settings, under Project.</p>
        </Panel>
      ) : null}

      {focus && current?.kind === "communication" ? (
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <Btn kind={comm === "phone" ? "primary" : "ghost"} onClick={() => setComm("phone")}>Phone</Btn>
            <Btn kind={comm === "email" ? "primary" : "ghost"} onClick={() => setComm("email")}>Email threads</Btn>
          </div>
          {comm === "phone" ? <CallsSection focusId={focus.id} preset={null} onPresetUsed={noop} /> : <TicketsSection focusId={focus.id} />}
        </div>
      ) : null}

      {focus && current?.kind === "workflow" ? <WorkflowSection focusId={focus.id} onFocus={onFocus} /> : null}

      {focus && current?.kind === "custom" ? (
        <Panel title={current.label}>
          <Field label="Notes for this page">
            <textarea
              style={{ ...input, minHeight: 120 }}
              defaultValue={focus.fields[`note:${current.id}`] ?? ""}
              key={`note-${current.id}`}
              onBlur={(event) => followThru.updateNode(focus.id, { fields: { [`note:${current.id}`]: event.target.value } })}
            />
          </Field>
        </Panel>
      ) : null}

      {focus && open === "level-settings" ? (
        <Panel title={`Level settings · ${focus.name}`}>
          <p style={{ marginTop: 0, color: tone.muted, fontSize: 13, lineHeight: 1.45 }}>
            These buttons belong to this item. Rename them, turn them off, or add one. Saving a template lets the next project start from this shape. The standard template is the short set. Level settings stays available on every item.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <Field label="Template">
              <select
                style={input}
                value={focus.sections ? "" : (focus.templateId || "tpl_standard")}
                onChange={(event) => { if (event.target.value) followThru.applyTemplate(focus.id, event.target.value) }}
              >
                {focus.sections ? <option value="">Edited on this item</option> : null}
                {state.templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </select>
            </Field>
            <Field label="Overall PM">
              <select style={input} value={focus.pmContactId || ""} onChange={(event) => followThru.setNodePm(focus.id, event.target.value)}>
                <option value="">Not set</option>
                {state.contacts.filter((contact) => contact.active).map((contact) => (
                  <option key={contact.id} value={contact.id}>{contactLabel(contact)}</option>
                ))}
              </select>
            </Field>
          </div>

          <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
            {sections.map((section) => (
              <div key={section.id} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <Check checked={section.enabled} onChange={(enabled) => saveSections(sections.map((item) => item.id === section.id ? { ...item, enabled } : item))} label="On" />
                <input
                  style={{ ...input, flex: "1 1 160px" }}
                  defaultValue={section.label}
                  key={`${section.id}-${section.label}`}
                  onBlur={(event) => {
                    const label = event.target.value.trim()
                    if (!label || label === section.label) return
                    saveSections(sections.map((item) => item.id === section.id ? { ...item, label } : item))
                  }}
                />
                <span style={{ color: tone.muted, fontSize: 12, minWidth: 110 }}>{KINDS.find((kind) => kind.id === section.kind)?.label}</span>
                <Btn kind="quiet" onClick={() => {
                  const index = sections.findIndex((item) => item.id === section.id)
                  if (index <= 0) return
                  const next = [...sections]
                  const [item] = next.splice(index, 1)
                  if (!item) return
                  next.splice(index - 1, 0, item)
                  saveSections(next)
                }}>Up</Btn>
                <Btn kind="danger" onClick={() => saveSections(sections.filter((item) => item.id !== section.id))}>Remove</Btn>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
            <Field label="New button">
              <input style={input} value={buttonLabel} onChange={(event) => setButtonLabel(event.target.value)} placeholder="Label" />
            </Field>
            <Field label="Opens">
              <select style={input} value={buttonKind} onChange={(event) => setButtonKind(event.target.value as SectionKind)}>
                {KINDS.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
              </select>
            </Field>
            <Btn onClick={() => {
              const label = buttonLabel.trim()
              if (!label) return
              saveSections([...sections, { id: uid("sec"), label, kind: buttonKind, enabled: true }])
              setButtonLabel("")
            }}>Add button</Btn>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
            <Field label="Save this level as a template">
              <input style={input} value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="Template name" />
            </Field>
            <Btn kind="ghost" onClick={() => {
              const id = followThru.addTemplate(templateName, sections.filter((section) => section.enabled))
              if (id) { followThru.applyTemplate(focus.id, id); setTemplateName("") }
            }}>Save template</Btn>
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ fontWeight: 750, marginBottom: 8 }}>Fields</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              <Btn kind={group === "contact" ? "primary" : "ghost"} onClick={() => setGroup("contact")}>Contact</Btn>
              <Btn kind={group === "project" ? "primary" : "ghost"} onClick={() => setGroup("project")}>Project</Btn>
              <Btn kind={group === "communication" ? "primary" : "ghost"} onClick={() => setGroup("communication")}>Communication</Btn>
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              {fields.map((criterion) => (
                <div key={criterion.id} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${tone.line}` }}>
                  <strong style={{ flex: "1 1 140px" }}>{criterion.label}</strong>
                  {group === "communication" ? <span style={{ color: tone.muted, fontSize: 12 }}>{criterion.target === "ticket" ? "Email" : "Phone"}</span> : null}
                  <Check checked={criterion.required} onChange={(required) => followThru.updateCriterion(criterion.id, { required })} label="Required" />
                  {criterion.locked ? <span style={{ color: tone.muted, fontSize: 12 }}>Kept</span> : <Btn kind="danger" onClick={() => followThru.removeCriterion(criterion.id)}>Remove</Btn>}
                </div>
              ))}
              {fields.length === 0 ? <Banner>No fields in this group yet.</Banner> : null}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
              <Field label="New field">
                <input style={input} value={fieldLabel} onChange={(event) => setFieldLabel(event.target.value)} placeholder="Label" />
              </Field>
              {group === "communication" ? (
                <Field label="On">
                  <select style={input} value={channel} onChange={(event) => setChannel(event.target.value === "ticket" ? "ticket" : "call")}>
                    <option value="call">Phone</option>
                    <option value="ticket">Email</option>
                  </select>
                </Field>
              ) : null}
              <Check checked={fieldRequired} onChange={setFieldRequired} label="Required" />
              <Btn onClick={addField}>Add field</Btn>
            </div>
          </div>
        </Panel>
      ) : null}
    </div>
  )
}
