import { useState } from "react"
import {
  formatsForNode,
  fullAddress,
  launchErrors,
  nextLine,
  nodeGaps,
  nodesInTreeOrder,
  typeLabel,
  type NodeStatus,
} from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Banner, Btn, controlStyle, ExtraFields, Field, Panel, Pill, stackStyle, useTone } from "./tone"

const STATUSES: NodeStatus[] = ["draft", "live", "paused", "closed"]

export function ProjectsSection({ focusId, onFocus }: { focusId: string; onFocus: (id: string) => void }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const node = state.nodes.find((item) => item.id === focusId) ?? state.nodes.find((item) => !item.parentId) ?? null
  const [name, setName] = useState("")
  const [parentId, setParentId] = useState(node?.id ?? "")
  const [typeId, setTypeId] = useState("type_site")
  const [error, setError] = useState("")
  const [launchNote, setLaunchNote] = useState<string[]>([])
  const [confirmRemove, setConfirmRemove] = useState(false)

  const parent = state.nodes.find((item) => item.id === parentId)
  const parentType = state.nodeTypes.find((type) => type.id === parent?.typeId)
  const allowed = parent
    ? state.nodeTypes.filter((type) => parentType?.childTypeIds.includes(type.id))
    : state.nodeTypes.filter((type) => type.root)
  const chosenType = allowed.find((type) => type.id === typeId) ?? allowed[0]
  const tree = nodesInTreeOrder(state)

  const nodeCriteria = node
    ? state.criteria.filter((criterion) => criterion.enabled && criterion.target === "node" && (criterion.typeIds.length === 0 || criterion.typeIds.includes(node.typeId)))
    : []

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
      <Panel title="Umbrella">
        <div style={{ display: "grid", gap: 6 }}>
          {tree.map(({ node: item, depth }) => {
            const type = typeLabel(state, item.typeId)
            const ref = item.refs.fmt_internal || item.refs.fmt_client || item.refs.fmt_site || item.refs.fmt_connection || ""
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { onFocus(item.id); setLaunchNote([]); setConfirmRemove(false) }}
                style={{
                  textAlign: "left",
                  marginLeft: depth * 16,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: `1px solid ${node?.id === item.id ? tone.accent : tone.line}`,
                  background: tone.panel2,
                  color: tone.text,
                  cursor: "pointer",
                }}
              >
                <strong>{item.name}</strong>
                <div style={{ color: tone.muted, fontSize: 12 }}>{type}{ref ? ` · ${ref}` : ""}{item.phone ? ` · ${item.phone}` : ""}</div>
              </button>
            )
          })}
          {tree.length === 0 ? <Banner>No projects yet. Create the top project below.</Banner> : null}
        </div>
        <div style={{ ...stackStyle(), marginTop: 14 }}>
          <Field label="New item name"><input style={input} value={name} onChange={(event) => setName(event.target.value)} /></Field>
          <Field label="Put it under">
            <select style={input} value={parentId} onChange={(event) => { setParentId(event.target.value); setTypeId("") }}>
              <option value="">Top of a new umbrella</option>
              {tree.map(({ node: item, depth }) => (
                <option key={item.id} value={item.id}>{`${"· ".repeat(depth)}${item.name}`}</option>
              ))}
            </select>
          </Field>
          <Field label="Type">
            <select style={input} value={chosenType?.id ?? ""} onChange={(event) => setTypeId(event.target.value)}>
              {allowed.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
            </select>
          </Field>
          {error ? <Banner bad>{error}</Banner> : null}
          <Btn onClick={() => {
            if (!chosenType) { setError("No item type is allowed there."); return }
            const result = followThru.addNode({ parentId: parentId || null, typeId: chosenType.id, name })
            if (!result.ok) { setError(result.error); return }
            setError("")
            setName("")
            onFocus(result.id)
          }}>Add {chosenType?.label.toLowerCase() ?? "item"}</Btn>
        </div>
      </Panel>
      <Panel title={node ? node.name : "Item"}>
        {!node ? <Banner>Select an item.</Banner> : (
          <div style={stackStyle()}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Pill>{typeLabel(state, node.typeId)}</Pill>
              <Pill color={node.status === "live" ? tone.ok : node.status === "closed" ? tone.danger : tone.warn}>{node.status}</Pill>
              {node.phone ? <Pill>{node.answeringOn ? "Line live" : "Line paused"}</Pill> : null}
            </div>
            <Field label="Name">
              <input style={input} value={node.name} onChange={(event) => followThru.updateNode(node.id, { name: event.target.value })} />
            </Field>
            <Field label="Status">
              <select style={input} value={node.status} onChange={(event) => followThru.updateNode(node.id, { status: event.target.value as NodeStatus })}>
                {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </Field>
            {formatsForNode(state, node).map((fmt) => (
              <Field key={fmt.id} label={`${fmt.label}${fmt.required ? " *" : ""}`}>
                <input
                  style={input}
                  value={node.refs[fmt.id] ?? ""}
                  placeholder={fmt.assign === "sequence" ? "Assigned from the sequence" : "Client's own id"}
                  onChange={(event) => followThru.updateNode(node.id, { refs: { [fmt.id]: event.target.value } })}
                />
              </Field>
            ))}
            <Field label="Email address">
              <input key={`${node.id}:${node.mailbox}`} style={input} defaultValue={node.mailbox} onBlur={(event) => followThru.updateNode(node.id, { mailbox: event.target.value })} />
            </Field>
            {node.mailbox ? <div style={{ color: tone.muted, fontSize: 12 }}>{fullAddress(state, node.mailbox)}</div> : null}
            <ExtraFields
              criteria={nodeCriteria}
              values={node.fields}
              onChange={(id, value) => followThru.updateNode(node.id, { fields: { [id]: value } })}
            />
            {nodeGaps(state, node).length ? <Banner bad>Required: {nodeGaps(state, node).join(", ")}</Banner> : null}
            {!node.parentId ? (
              <div style={stackStyle()}>
                <div style={{ color: tone.text, fontSize: 14 }}>
                  {node.phone ? <>Answering number <strong>{node.phone}</strong></> : <>Next local number {nextLine(state) || "none free"}</>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Btn onClick={() => {
                    const result = followThru.launchLine(node.id)
                    setLaunchNote(result.ok ? [] : result.errors)
                  }}>{node.answeringOn && node.phone ? "Line is live" : "Launch answering line"}</Btn>
                  {node.phone ? (
                    <Btn kind="ghost" onClick={() => followThru.setAnswering(node.id, !node.answeringOn)}>{node.answeringOn ? "Pause line" : "Resume line"}</Btn>
                  ) : null}
                  {node.phone ? <Btn kind="danger" onClick={() => followThru.releaseLine(node.id)}>Release number</Btn> : null}
                </div>
                {launchNote.length ? <Banner bad>{launchNote.join(" ")}</Banner> : null}
                {!node.answeringOn ? <Banner>The number is a local stand-in for a Twilio line. Launch checks required ids, site details, and the directory first.</Banner> : null}
                {launchErrors(state, node.id).length && !(node.answeringOn && node.phone) ? (
                  <Banner bad>{launchErrors(state, node.id).join(" ")}</Banner>
                ) : null}
              </div>
            ) : (
              <Banner>The answering number stays on the top project. This item gets its own email address and its own id.</Banner>
            )}
            <Btn kind="danger" onClick={() => {
              if (!confirmRemove) { setConfirmRemove(true); return }
              followThru.removeNode(node.id)
              setConfirmRemove(false)
              onFocus(state.nodes.find((item) => item.id !== node.id && !item.parentId)?.id ?? "")
            }}>{confirmRemove ? "Remove this item and everything under it" : "Remove item"}</Btn>
          </div>
        )}
      </Panel>
    </div>
  )
}
