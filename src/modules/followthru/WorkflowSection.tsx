import { useState } from "react"
import {
  advise,
  blankStep,
  contactLabel,
  fullAddress,
  nodesInTreeOrder,
  openRequiredSteps,
  rootId,
  umbrellaIds,
  WORKFLOW_VIEWS,
  type StepStatus,
  type WorkflowStep,
} from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Banner, Btn, Check, controlStyle, Field, Panel, Pill, stackStyle, useTone } from "./tone"

const STATUSES: StepStatus[] = ["pending", "active", "blocked", "done"]

function statusColor(status: StepStatus, ok: string, warn: string, danger: string, muted: string) {
  if (status === "done") return ok
  if (status === "active") return warn
  if (status === "blocked") return danger
  return muted
}

export function WorkflowSection({ focusId, onFocus }: { focusId: string; onFocus: (id: string) => void }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const [includeChildren, setIncludeChildren] = useState(true)
  const [draft, setDraft] = useState<WorkflowStep | null>(null)
  const [error, setError] = useState("")
  const focus = state.nodes.find((node) => node.id === focusId) ?? state.nodes.find((node) => !node.parentId)
  const scope = new Set(focus ? (includeChildren ? umbrellaIds(state, focus.id) : [focus.id]) : [])
  const steps = state.steps.filter((step) => scope.has(step.nodeId)).sort((a, b) => a.order - b.order)
  const advice = focus ? advise(state, { nodeId: focus.id, includeChildren }) : []
  const root = focus ? state.nodes.find((node) => node.id === rootId(state, focus.id)) : undefined
  const openGates = root ? openRequiredSteps(state, root.id) : []
  const tree = nodesInTreeOrder(state)

  function apply(id: string) {
    const item = advice.find((entry) => entry.id === id)
    if (!item) return
    const result = followThru.applyAdvice(item)
    setError(result.ok ? "" : result.error)
  }

  return (
    <div style={stackStyle()}>
      <Panel title="Workflow layout">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {WORKFLOW_VIEWS.map((view) => (
            <Btn key={view.id} kind={state.workflowView === view.id ? "primary" : "ghost"} onClick={() => followThru.setWorkflowView(view.id)}>{view.label}</Btn>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
          <Field label="Item">
            <select style={{ ...input, minWidth: 220 }} value={focus?.id ?? ""} onChange={(event) => onFocus(event.target.value)}>
              {tree.map(({ node, depth }) => <option key={node.id} value={node.id}>{`${"— ".repeat(depth)}${node.name}`}</option>)}
            </select>
          </Field>
          <Check checked={includeChildren} onChange={setIncludeChildren} label="Include items under this one" />
        </div>
        <p style={{ color: tone.muted, fontSize: 13, margin: "10px 0 0" }}>{WORKFLOW_VIEWS.find((view) => view.id === state.workflowView)?.detail}</p>
      </Panel>
      {advice.length ? (
        <Panel title="Recommendations">
          <div style={{ display: "grid", gap: 8 }}>
            {advice.map((item) => (
              <div key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <div>
                  <strong>{item.title}</strong>
                  <div style={{ color: tone.muted, fontSize: 13 }}>{item.detail}</div>
                </div>
                <Btn onClick={() => apply(item.id)}>Apply</Btn>
              </div>
            ))}
          </div>
          {error ? <div style={{ marginTop: 8 }}><Banner bad>{error}</Banner></div> : null}
        </Panel>
      ) : null}
      {state.workflowView === "lanes" ? <Lanes steps={steps} /> : null}
      {state.workflowView === "rail" ? <Rail steps={steps} onApply={apply} advice={advice} /> : null}
      {state.workflowView === "threads" ? <Threads steps={steps} /> : null}
      {state.workflowView === "gates" ? <Gates steps={steps} openCount={openGates.length} rootName={root?.name ?? ""} onClose={() => {
        if (!root) return
        const result = followThru.closeProject(root.id)
        setError(result.ok ? "" : result.error)
      }} /> : null}
      {state.workflowView === "owners" ? <Owners steps={steps} /> : null}
      {state.workflowView === "items" ? <ByItem steps={steps} /> : null}
      <Panel title="Add or edit a step" action={draft ? <Btn kind="ghost" onClick={() => setDraft(null)}>Cancel</Btn> : <Btn kind="ghost" onClick={() => focus && setDraft(blankStep(focus.id, steps.length))}>New step</Btn>}>
        {!draft ? <Banner>Steps belong to the item you have selected. A step can have its own email address, the way a new tracking thread would.</Banner> : (
          <StepForm step={draft} onChange={setDraft} onSave={() => {
            const id = followThru.saveStep(draft)
            if (!id) { setError("Name the step and keep it on an item."); return }
            setError("")
            setDraft(null)
          }} />
        )}
        <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
          {steps.map((step) => (
            <button key={step.id} type="button" onClick={() => setDraft({ ...step, signals: [...step.signals] })} style={{ textAlign: "left", background: tone.panel2, color: tone.text, border: `1px solid ${tone.line}`, borderRadius: 10, padding: 10, cursor: "pointer" }}>
              <strong>{step.title}</strong>
              <div style={{ color: tone.muted, fontSize: 12 }}>{state.nodes.find((node) => node.id === step.nodeId)?.name} · {step.status}{step.required ? " · required" : " · optional"}</div>
            </button>
          ))}
        </div>
      </Panel>
    </div>
  )
}

function StepForm({ step, onChange, onSave }: { step: WorkflowStep; onChange: (step: WorkflowStep) => void; onSave: () => void }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const tree = nodesInTreeOrder(state)
  return (
    <div style={stackStyle()}>
      <Field label="Title"><input style={input} value={step.title} onChange={(event) => onChange({ ...step, title: event.target.value })} /></Field>
      <Field label="On item">
        <select style={input} value={step.nodeId} onChange={(event) => onChange({ ...step, nodeId: event.target.value })}>
          {tree.map(({ node, depth }) => <option key={node.id} value={node.id}>{`${"— ".repeat(depth)}${node.name}`}</option>)}
        </select>
      </Field>
      <Field label="Detail"><textarea style={{ ...input, minHeight: 64 }} value={step.detail} onChange={(event) => onChange({ ...step, detail: event.target.value })} /></Field>
      <Field label="Owner">
        <select style={input} value={step.ownerContactId} onChange={(event) => onChange({ ...step, ownerContactId: event.target.value })}>
          <option value="">Unassigned</option>
          {state.contacts.map((contact) => <option key={contact.id} value={contact.id}>{contactLabel(contact)}</option>)}
        </select>
      </Field>
      <Field label="Email address for this step">
        <input style={input} value={step.mailboxLocal} placeholder="site-walk" onChange={(event) => onChange({ ...step, mailboxLocal: event.target.value })} />
      </Field>
      <Field label="Phrases that mean this step is done">
        <input style={input} value={step.signals.join(", ")} onChange={(event) => onChange({ ...step, signals: event.target.value.split(",") })} />
      </Field>
      <Field label="Status">
        <select style={input} value={step.status} onChange={(event) => onChange({ ...step, status: event.target.value as StepStatus })}>
          {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </Field>
      <Check checked={step.required} onChange={(required) => onChange({ ...step, required })} label="Required before the project can close" />
      <div style={{ display: "flex", gap: 8 }}>
        <Btn onClick={onSave}>Save step</Btn>
        {step.id ? <Btn kind="danger" onClick={() => { followThru.removeStep(step.id); onChange({ ...blankStep(step.nodeId, step.order) }) }}>Remove</Btn> : null}
      </div>
    </div>
  )
}

function Lanes({ steps }: { steps: WorkflowStep[] }) {
  const tone = useTone()
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
      {STATUSES.map((status) => (
        <Panel key={status} title={status}>
          <div style={{ display: "grid", gap: 8 }}>
            {steps.filter((step) => step.status === status).map((step) => <StepCard key={step.id} step={step} />)}
            {steps.every((step) => step.status !== status) ? <div style={{ color: tone.muted, fontSize: 12 }}>Empty</div> : null}
          </div>
        </Panel>
      ))}
    </div>
  )
}

function Rail({ steps, advice, onApply }: { steps: WorkflowStep[]; advice: ReturnType<typeof advise>; onApply: (id: string) => void }) {
  const tone = useTone()
  return (
    <Panel title="Rail">
      <div style={{ display: "grid", gap: 0 }}>
        {steps.map((step, index) => {
          const hit = advice.find((item) => item.stepId === step.id)
          return (
            <div key={step.id} style={{ display: "grid", gridTemplateColumns: "28px 1fr", gap: 10 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <span style={{ width: 12, height: 12, borderRadius: 99, background: statusColor(step.status, tone.ok, tone.warn, tone.danger, tone.muted) }} />
                {index < steps.length - 1 ? <span style={{ width: 2, flex: 1, background: tone.line }} /> : null}
              </div>
              <div style={{ paddingBottom: 14 }}>
                <StepCard step={step} />
                {hit ? <div style={{ marginTop: 8 }}><Btn onClick={() => onApply(hit.id)}>{hit.title}</Btn></div> : null}
              </div>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

function Threads({ steps }: { steps: WorkflowStep[] }) {
  const state = useFollowThru()
  const tone = useTone()
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {steps.map((step) => {
        const tickets = state.tickets.filter((ticket) => ticket.nodeId === step.nodeId && (step.mailboxLocal ? state.mailboxes.find((box) => box.id === ticket.mailboxId)?.localPart === step.mailboxLocal : true))
        const related = step.mailboxLocal ? tickets : state.tickets.filter((ticket) => ticket.nodeId === step.nodeId)
        return (
          <Panel key={step.id} title={step.title}>
            <div style={{ color: tone.muted, fontSize: 13 }}>{step.detail}</div>
            <div style={{ marginTop: 8 }}>
              {step.mailboxLocal ? <Pill>{fullAddress(state, step.mailboxLocal)}</Pill> : <Pill color={tone.warn}>No step address yet</Pill>}
            </div>
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              {related.map((ticket) => (
                <div key={ticket.id} style={{ fontSize: 13 }}>
                  <strong>{ticket.number}</strong> {ticket.subject}
                  <div style={{ color: tone.muted }}>{ticket.body.slice(0, 180)}</div>
                </div>
              ))}
              {related.length === 0 ? <div style={{ color: tone.muted, fontSize: 13 }}>No email has landed on this step.</div> : null}
            </div>
          </Panel>
        )
      })}
    </div>
  )
}

function Gates({ steps, openCount, rootName, onClose }: { steps: WorkflowStep[]; openCount: number; rootName: string; onClose: () => void }) {
  const tone = useTone()
  const required = steps.filter((step) => step.required)
  const optional = steps.filter((step) => !step.required)
  return (
    <Panel title="Gates">
      <div style={{ display: "grid", gap: 8 }}>
        {required.map((step) => (
          <div key={step.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: 10, borderRadius: 10, border: `1px solid ${tone.line}` }}>
            <div>
              <strong>{step.status === "done" ? "Open" : "Shut"} · {step.title}</strong>
              <div style={{ color: tone.muted, fontSize: 12 }}>{step.detail}</div>
            </div>
            <Pill color={step.status === "done" ? tone.ok : tone.danger}>{step.status === "done" ? "Clear" : "Blocking"}</Pill>
          </div>
        ))}
        {optional.map((step) => (
          <div key={step.id} style={{ color: tone.muted, fontSize: 13 }}>{step.title} is optional and does not block closeout.</div>
        ))}
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <Btn disabled={openCount > 0} onClick={onClose}>Close {rootName || "project"}</Btn>
        {openCount > 0 ? <span style={{ color: tone.muted, fontSize: 13 }}>{openCount} required step{openCount === 1 ? "" : "s"} still shut on this project.</span> : <span style={{ color: tone.ok, fontSize: 13 }}>Every required gate is clear.</span>}
      </div>
    </Panel>
  )
}

function Owners({ steps }: { steps: WorkflowStep[] }) {
  const state = useFollowThru()
  const groups = new Map<string, WorkflowStep[]>()
  for (const step of steps) {
    const key = step.ownerContactId || ""
    groups.set(key, [...(groups.get(key) ?? []), step])
  }
  const keys = [...groups.keys()]
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
      {keys.map((key) => {
        const owner = state.contacts.find((contact) => contact.id === key)
        return (
          <Panel key={key || "none"} title={owner ? contactLabel(owner) : "Unassigned"}>
            <div style={{ display: "grid", gap: 8 }}>
              {(groups.get(key) ?? []).map((step) => <StepCard key={step.id} step={step} />)}
            </div>
          </Panel>
        )
      })}
      {keys.length === 0 ? <Banner>No steps on this item yet.</Banner> : null}
    </div>
  )
}

function ByItem({ steps }: { steps: WorkflowStep[] }) {
  const state = useFollowThru()
  const groups = new Map<string, WorkflowStep[]>()
  for (const step of steps) groups.set(step.nodeId, [...(groups.get(step.nodeId) ?? []), step])
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {[...groups.keys()].map((nodeId) => (
        <Panel key={nodeId} title={state.nodes.find((node) => node.id === nodeId)?.name ?? "Item"}>
          <div style={{ display: "grid", gap: 8 }}>
            {(groups.get(nodeId) ?? []).map((step) => <StepCard key={step.id} step={step} />)}
          </div>
        </Panel>
      ))}
      {groups.size === 0 ? <Banner>No steps on this item yet.</Banner> : null}
    </div>
  )
}

function StepCard({ step }: { step: WorkflowStep }) {
  const state = useFollowThru()
  const tone = useTone()
  const owner = state.contacts.find((contact) => contact.id === step.ownerContactId)
  return (
    <div style={{ background: tone.panel2, border: `1px solid ${tone.line}`, borderRadius: 10, padding: 10 }}>
      <strong>{step.title}</strong>
      <div style={{ color: tone.muted, fontSize: 12, margin: "4px 0" }}>{state.nodes.find((node) => node.id === step.nodeId)?.name}{owner ? ` · ${contactLabel(owner)}` : ""}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {STATUSES.map((status) => (
          <Btn key={status} kind={step.status === status ? "primary" : "quiet"} onClick={() => followThru.setStepStatus(step.id, status)}>{status}</Btn>
        ))}
      </div>
    </div>
  )
}
