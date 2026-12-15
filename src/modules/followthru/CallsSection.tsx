import { useEffect, useState } from "react"
import {
  dispositionLabel,
  formatDuration,
  formatWhen,
  fullAddress,
  nodesInTreeOrder,
  partyName,
  renderSummary,
  rootId,
  umbrellaIds,
} from "../../lib/followthru/model"
import { followThru, useFollowThru, type CallPreset } from "../../lib/followthru/store"
import { Banner, Btn, controlStyle, ExtraFields, Field, Panel, Pill, stackStyle, useTone } from "./tone"

export function CallsSection({ focusId, preset, onPresetUsed }: { focusId: string; preset: CallPreset | null; onPresetUsed: () => void }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const [nodeId, setNodeId] = useState(focusId)
  const [fromContactId, setFromContactId] = useState(state.contacts[0]?.id ?? "")
  const [toContactId, setToContactId] = useState(state.contacts[1]?.id ?? "")
  const [dispositionId, setDispositionId] = useState(state.dispositions.find((item) => item.enabled)?.id ?? "")
  const [minutes, setMinutes] = useState("2")
  const [fields, setFields] = useState<Record<string, string>>({})
  const [openId, setOpenId] = useState("")
  const [note, setNote] = useState("")
  const [view, setView] = useState<"item" | "under" | "all">("item")

  useEffect(() => {
    setNodeId(focusId)
  }, [focusId])

  useEffect(() => {
    if (!preset) return
    setNodeId(preset.nodeId)
    setToContactId(preset.toContactId)
    onPresetUsed()
  }, [preset, onPresetUsed])

  const tree = nodesInTreeOrder(state)
  const focus = state.nodes.find((node) => node.id === focusId) ?? state.nodes.find((node) => !node.parentId) ?? null
  const allowed = !focus || view === "all"
    ? null
    : new Set(view === "under" ? umbrellaIds(state, focus.id) : [focus.id])
  const logged = state.calls.filter((call) => !allowed || allowed.has(call.nodeId))
  const callCriteria = state.criteria.filter((criterion) => criterion.enabled && criterion.target === "call" && criterion.input !== "contact")
  const enabledDispositions = state.dispositions.filter((item) => item.enabled)

  return (
    <div style={stackStyle()}>
      <Panel title="Log a reach">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          <Field label="File under">
            <select style={input} value={nodeId} onChange={(event) => setNodeId(event.target.value)}>
              {tree.map(({ node, depth }) => <option key={node.id} value={node.id}>{`${"— ".repeat(depth)}${node.name}`}</option>)}
            </select>
          </Field>
          <Field label="From">
            <select style={input} value={fromContactId} onChange={(event) => setFromContactId(event.target.value)}>
              <option value="">Outside the directory</option>
              {state.contacts.filter((contact) => contact.active).map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
            </select>
          </Field>
          <Field label="To">
            <select style={input} value={toContactId} onChange={(event) => setToContactId(event.target.value)}>
              <option value="">Outside the directory</option>
              {state.contacts.filter((contact) => contact.active).map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
            </select>
          </Field>
          <Field label="Result">
            <select style={input} value={dispositionId} onChange={(event) => setDispositionId(event.target.value)}>
              {enabledDispositions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </Field>
          <Field label="Minutes">
            <input style={input} inputMode="decimal" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
          </Field>
          <ExtraFields criteria={callCriteria} values={fields} onChange={(id, value) => setFields((current) => ({ ...current, [id]: value }))} />
        </div>
        <div style={{ marginTop: 10 }}>
          <Btn onClick={() => {
            const line = state.nodes.find((node) => node.id === rootId(state, nodeId))
            if (line && !line.answeringOn) {
              setNote("That project's answering line is not live. You can still file the reach.")
            } else setNote("")
            const parsed = Number(minutes)
            followThru.logCall({
              nodeId: nodeId || focusId,
              fromContactId,
              toContactId,
              durationSec: Number.isFinite(parsed) ? Math.round(parsed * 60) : 0,
              dispositionId,
              initiatorNote: "",
              answererNote: "",
              fields,
            })
            setFields({})
          }}>Log call</Btn>
        </div>
        {note ? <div style={{ marginTop: 8 }}><Banner>{note}</Banner></div> : null}
      </Panel>
      <Panel title="Call log">
        <div style={{ color: tone.muted, fontSize: 12, marginBottom: 8 }}>{focus ? focus.name : "No item selected"}</div>
        <select style={{ ...input, marginBottom: 10, maxWidth: 360 }} value={view} onChange={(event) => setView(event.target.value as "item" | "under" | "all")}>
          <option value="item">This item only</option>
          <option value="under">This item and everything under it</option>
          <option value="all">Whole call log</option>
        </select>
        <div style={{ display: "grid", gap: 10 }}>
          {logged.map((call) => {
            const node = state.nodes.find((item) => item.id === call.nodeId)
            const open = openId === call.id
            const initiator = state.settings.summaryToInitiator ? renderSummary(state, call, "from") : null
            const answerer = state.settings.summaryToAnswerer ? renderSummary(state, call, "to") : null
            return (
              <article key={call.id} style={{ border: `1px solid ${tone.line}`, borderRadius: 12, padding: 12, background: tone.panel2 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong>{partyName(state, call.fromContactId, call.fromName)} → {partyName(state, call.toContactId, call.toName)}</strong>
                  <span style={{ color: tone.muted, fontSize: 12 }}>{formatWhen(call.at)}</span>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  <Pill color={state.dispositions.find((item) => item.id === call.dispositionId)?.reached ? tone.ok : tone.warn}>{dispositionLabel(state, call.dispositionId)}</Pill>
                  <Pill>{formatDuration(call.durationSec)}</Pill>
                  <Pill>{node?.name ?? "Unassigned"}</Pill>
                  {call.summaryRequest === "queued" ? <Pill>Summary queued</Pill> : null}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  <Btn kind="ghost" onClick={() => setOpenId(open ? "" : call.id)}>{open ? "Hide summary" : "Summary email"}</Btn>
                  <Btn kind="quiet" onClick={() => {
                    const result = followThru.requestSummary(call.id)
                    if (!result.ok) setNote(result.error)
                    else { setNote(""); setOpenId(call.id) }
                  }} disabled={!state.settings.summaryEmailEnabled}>Queue summary email</Btn>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8, marginTop: 8 }}>
                  <Field label="Note from the person who called">
                    <textarea style={{ ...input, minHeight: 64 }} defaultValue={call.initiatorNote} onBlur={(event) => followThru.setCallNote(call.id, "initiator", event.target.value)} />
                  </Field>
                  <Field label="Note from the person who was called">
                    <textarea style={{ ...input, minHeight: 64 }} defaultValue={call.answererNote} onBlur={(event) => followThru.setCallNote(call.id, "answerer", event.target.value)} />
                  </Field>
                </div>
                {open ? (
                  <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                    {[initiator, answerer].map((mail, index) => {
                      if (!mail) return null
                      if ("error" in mail) return <Banner key={index} bad>{mail.error}</Banner>
                      return (
                        <div key={mail.to} style={{ border: `1px solid ${tone.line}`, borderRadius: 10, padding: 10 }}>
                          <div style={{ fontSize: 12, color: tone.muted }}>To {mail.to}</div>
                          <div style={{ fontWeight: 700, margin: "4px 0" }}>{mail.subject}</div>
                          <pre style={{ whiteSpace: "pre-wrap", font: "inherit", margin: 0 }}>{mail.body}</pre>
                          <div style={{ marginTop: 6, fontSize: 12, color: tone.muted }}>Queued in this network. Delivery uses outbound mail once the network is connected. Replies file back onto the call.</div>
                        </div>
                      )
                    })}
                    {node ? <div style={{ fontSize: 12, color: tone.muted }}>Project mailbox {node.mailbox ? fullAddress(state, node.mailbox) : "not set"}</div> : null}
                  </div>
                ) : null}
              </article>
            )
          })}
          {logged.length === 0 ? <Banner>No calls filed on this view.</Banner> : null}
        </div>
      </Panel>
    </div>
  )
}
