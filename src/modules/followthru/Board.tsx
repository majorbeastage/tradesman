import { useState } from "react"
import {
  ancestorIds,
  contactLabel,
  dispositionLabel,
  formatWhen,
  nodesInTreeOrder,
  partyName,
  rootId,
  typeLabel,
  umbrellaIds,
} from "../../lib/followthru/model"
import { useFollowThru } from "../../lib/followthru/store"
import { Btn, Check, Pill, useTone } from "./tone"

export function Board({ focusId, onFocus, showRail = true }: { focusId: string; onFocus: (id: string) => void; showRail?: boolean }) {
  const state = useFollowThru()
  const tone = useTone()
  const [includeUnder, setIncludeUnder] = useState(false)
  const [personId, setPersonId] = useState("")
  const focus = state.nodes.find((node) => node.id === focusId) ?? state.nodes.find((node) => !node.parentId) ?? null
  const root = focus ? state.nodes.find((node) => node.id === rootId(state, focus.id)) : null
  const crumbs = focus ? ancestorIds(state, focus.id).slice().reverse() : []
  const children = focus
    ? state.nodes.filter((node) => node.parentId === focus.id).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    : []
  const tree = nodesInTreeOrder(state).filter(({ node }) => !root || node.id === root.id || ancestorIds(state, node.id).includes(root.id))
  const scope = new Set(focus ? (includeUnder ? umbrellaIds(state, focus.id) : [focus.id]) : [])
  const callScope = new Set(personId && root ? umbrellaIds(state, root.id) : [...scope])
  const people = state.contacts.filter((contact) => contact.active && contact.nodeIds.some((id) => scope.has(id)))
  const calls = state.calls.filter((call) => {
    if (!callScope.has(call.nodeId)) return false
    if (!personId) return true
    return call.fromContactId === personId || call.toContactId === personId
  })
  const roots = state.nodes.filter((node) => !node.parentId).sort((a, b) => a.order - b.order)

  function localPeople(nodeId: string) {
    return state.contacts.filter((contact) => contact.active && contact.nodeIds.includes(nodeId))
  }

  return (
    <div className={showRail ? "ft-board ft-rail" : "ft-board"}>
      <aside className="ft-tree" style={{ background: tone.panel, border: `1px solid ${tone.line}`, borderRadius: 14, padding: 12 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: tone.muted, marginBottom: 8 }}>Projects</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {roots.map((node) => (
            <Btn key={node.id} kind={root?.id === node.id ? "primary" : "ghost"} onClick={() => { setPersonId(""); onFocus(node.id) }}>{node.name}</Btn>
          ))}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: tone.muted, marginBottom: 8 }}>Everything in this umbrella</div>
        <div style={{ display: "grid", gap: 4 }}>
          {tree.map(({ node, depth }) => (
            <button
              key={node.id}
              type="button"
              onClick={() => { setPersonId(""); onFocus(node.id) }}
              style={{
                textAlign: "left",
                marginLeft: depth * 12,
                padding: "6px 8px",
                borderRadius: 8,
                border: `1px solid ${focus?.id === node.id ? tone.accent : "transparent"}`,
                background: focus?.id === node.id ? tone.chip : "transparent",
                color: tone.text,
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700 }}>{node.name}</span>
              <span style={{ display: "block", color: tone.muted, fontSize: 11 }}>{typeLabel(state, node.typeId)}</span>
            </button>
          ))}
        </div>
      </aside>

      <div style={{ minWidth: 0, display: "grid", gap: 10, alignContent: "start" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {focus?.parentId ? <Btn kind="ghost" onClick={() => onFocus(focus.parentId || "")}>Up one level</Btn> : null}
          {crumbs.map((id, index) => {
            const node = state.nodes.find((item) => item.id === id)
            if (!node) return null
            const last = index === crumbs.length - 1
            return (
              <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                {index > 0 ? <span style={{ color: tone.muted }}>/</span> : null}
                <button type="button" onClick={() => onFocus(id)} style={{ border: "none", background: "transparent", color: last ? tone.text : tone.accent, fontWeight: last ? 800 : 650, cursor: "pointer", padding: 0 }}>{node.name}</button>
              </span>
            )
          })}
        </div>
        <div
          style={{
            minHeight: 380,
            borderRadius: 16,
            border: `1px solid ${tone.line}`,
            backgroundColor: tone.panel,
            backgroundImage: `linear-gradient(${tone.line} 1px, transparent 1px), linear-gradient(90deg, ${tone.line} 1px, transparent 1px)`,
            backgroundSize: "28px 28px",
            padding: 22,
            overflow: "auto",
          }}
        >
          {focus ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0 }}>
              <Shape
                nodeId={focus.id}
                selected
                people={localPeople(focus.id)}
                personId={personId}
                onOpen={() => onFocus(focus.id)}
                onPerson={(id) => setPersonId(id === personId ? "" : id)}
              />
              {children.length > 0 ? <div style={{ width: 2, height: 26, background: tone.accent }} /> : (
                <div style={{ marginTop: 16, color: tone.muted, fontSize: 13 }}>Nothing sits under this item. Its people and calls are on the right.</div>
              )}
              {children.length > 1 ? (
                <div style={{ position: "relative", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 18, width: "100%" }}>
                  <div style={{ position: "absolute", top: 0, left: "8%", right: "8%", height: 2, background: tone.accent }} />
                  {children.map((child) => (
                    <div key={child.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 0 }}>
                      <div style={{ width: 2, height: 22, background: tone.accent }} />
                      <Shape
                        nodeId={child.id}
                        selected={false}
                        people={localPeople(child.id)}
                        personId={personId}
                        onOpen={() => { setPersonId(""); onFocus(child.id) }}
                        onPerson={(id) => { onFocus(child.id); setPersonId(id) }}
                      />
                    </div>
                  ))}
                </div>
              ) : children.map((child) => (
                <div key={child.id} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <Shape
                    nodeId={child.id}
                    selected={false}
                    people={localPeople(child.id)}
                    personId={personId}
                    onOpen={() => { setPersonId(""); onFocus(child.id) }}
                    onPerson={(id) => { onFocus(child.id); setPersonId(id) }}
                  />
                </div>
              ))}
            </div>
          ) : <div style={{ color: tone.muted }}>Add a project to start the board.</div>}
        </div>
      </div>

      {showRail ? (
      <aside className="ft-inspect" style={{ display: "grid", gap: 10, alignContent: "start" }}>
        <section style={{ background: tone.panel, border: `1px solid ${tone.line}`, borderRadius: 14, padding: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
            <strong>{focus?.name ?? "Item"} directory</strong>
            <Pill>{people.length}</Pill>
          </div>
          <div style={{ margin: "8px 0" }}>
            <Check checked={includeUnder} onChange={setIncludeUnder} label="Include people on items under this one" />
          </div>
          <div style={{ display: "grid", gap: 6, maxHeight: 280, overflow: "auto" }}>
            {people.map((contact) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => setPersonId(contact.id === personId ? "" : contact.id)}
                style={{
                  textAlign: "left",
                  padding: 8,
                  borderRadius: 8,
                  border: `1px solid ${personId === contact.id ? tone.accent : tone.line}`,
                  background: personId === contact.id ? tone.chip : tone.panel2,
                  color: tone.text,
                  cursor: "pointer",
                }}
              >
                <strong>{contact.name}</strong>
                <div style={{ color: tone.muted, fontSize: 12 }}>{contact.role}{contact.company ? ` · ${contact.company}` : ""}</div>
                <div style={{ fontSize: 12 }}>{contact.phone}</div>
              </button>
            ))}
            {people.length === 0 ? <div style={{ color: tone.muted, fontSize: 13 }}>No one is assigned to this item yet.</div> : null}
          </div>
        </section>
        <section style={{ background: tone.panel, border: `1px solid ${tone.line}`, borderRadius: 14, padding: 12 }}>
          <strong>{personId ? `Calls with ${contactLabel(state.contacts.find((contact) => contact.id === personId))}` : "Call log"}</strong>
          <div style={{ display: "grid", gap: 8, marginTop: 8, maxHeight: 320, overflow: "auto" }}>
            {calls.map((call) => (
              <div key={call.id} style={{ borderBottom: `1px solid ${tone.line}`, paddingBottom: 6, fontSize: 13 }}>
                <div>{partyName(state, call.fromContactId, call.fromName)} → {partyName(state, call.toContactId, call.toName)}</div>
                <div style={{ color: tone.muted, fontSize: 12 }}>{dispositionLabel(state, call.dispositionId)} · {state.nodes.find((node) => node.id === call.nodeId)?.name ?? "Unassigned"} · {formatWhen(call.at)}</div>
              </div>
            ))}
            {calls.length === 0 ? <div style={{ color: tone.muted, fontSize: 13 }}>{personId ? "No calls with this person in the project." : "No calls filed on this item."}</div> : null}
          </div>
        </section>
      </aside>
      ) : null}
    </div>
  )
}

function Shape({
  nodeId,
  selected,
  people,
  personId,
  onOpen,
  onPerson,
}: {
  nodeId: string
  selected: boolean
  people: { id: string; name: string; role: string }[]
  personId: string
  onOpen: () => void
  onPerson: (id: string) => void
}) {
  const state = useFollowThru()
  const tone = useTone()
  const node = state.nodes.find((item) => item.id === nodeId)
  if (!node) return null
  const ref = node.refs.fmt_internal || node.refs.fmt_site || node.refs.fmt_client || node.refs.fmt_connection || ""
  const bar = node.typeId === "type_site" ? "#7eb6ff" : node.typeId === "type_sub" ? tone.warn : node.typeId === "type_connection" ? "#c4b5fd" : tone.accent
  const shown = people.slice(0, 4)
  return (
    <div style={{ width: 230, background: tone.panel2, border: `2px solid ${selected ? tone.accent : tone.line}`, borderRadius: 12, overflow: "hidden", boxShadow: selected ? `0 0 0 4px ${tone.chip}` : "none" }}>
      <button type="button" onClick={onOpen} style={{ display: "block", width: "100%", textAlign: "left", border: "none", background: "transparent", color: tone.text, cursor: "pointer", padding: 0 }}>
        <div style={{ height: 6, background: bar }} />
        <div style={{ padding: "8px 10px 4px" }}>
          <div style={{ fontSize: 11, color: tone.muted, fontWeight: 700 }}>{typeLabel(state, node.typeId)}</div>
          <div style={{ fontWeight: 800 }}>{node.name}</div>
          <div style={{ fontSize: 12, color: tone.muted }}>{ref}{node.phone ? ` · ${node.phone}` : ""}</div>
        </div>
      </button>
      <div style={{ padding: "0 8px 8px", display: "grid", gap: 4 }}>
        {shown.map((person) => (
          <button
            key={person.id}
            type="button"
            onClick={() => onPerson(person.id)}
            style={{
              textAlign: "left",
              borderRadius: 6,
              border: `1px solid ${personId === person.id ? tone.accent : tone.line}`,
              background: personId === person.id ? tone.chip : tone.panel,
              color: tone.text,
              padding: "4px 6px",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            <strong>{person.name}</strong>
            {person.role ? <span style={{ color: tone.muted }}> · {person.role}</span> : null}
          </button>
        ))}
        {people.length > shown.length ? <div style={{ fontSize: 11, color: tone.muted, paddingLeft: 4 }}>+{people.length - shown.length} more on this item</div> : null}
        {people.length === 0 ? <div style={{ fontSize: 11, color: tone.muted, padding: "2px 4px" }}>No local contacts</div> : null}
      </div>
    </div>
  )
}
