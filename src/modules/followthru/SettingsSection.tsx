import { useState } from "react"
import {
  cleanPrefix,
  clampDigits,
  formatSequence,
  fullAddress,
  NAME_IDEAS,
  nextLine,
  type CriterionInput,
  type CriterionTarget,
  type IdScope,
  type TicketKind,
} from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Banner, Btn, Check, controlStyle, Field, Panel, stackStyle, useTone } from "./tone"

const TARGETS: CriterionTarget[] = ["contact", "node", "ticket", "call"]
const INPUTS: CriterionInput[] = ["text", "phone", "email", "longtext", "select", "contact"]
const SCOPES: IdScope[] = ["node", "ticket"]
const KINDS: TicketKind[] = ["escalation", "status", "thread", "general"]

export function SettingsSection() {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const [label, setLabel] = useState("")
  const [target, setTarget] = useState<CriterionTarget>("contact")
  const [kind, setKind] = useState<CriterionInput>("text")
  const [required, setRequired] = useState(false)
  const [options, setOptions] = useState("")
  const [typeIds, setTypeIds] = useState<string[]>([])
  const [typeLabel, setTypeLabel] = useState("")
  const [typePlural, setTypePlural] = useState("")
  const [typeRoot, setTypeRoot] = useState(false)
  const [typePhone, setTypePhone] = useState(false)
  const [typeParents, setTypeParents] = useState<string[]>([])
  const [typeError, setTypeError] = useState("")
  const [formatLabel, setFormatLabel] = useState("")
  const [formatPrefix, setFormatPrefix] = useState("")
  const [formatScope, setFormatScope] = useState<IdScope>("node")
  const [dispLabel, setDispLabel] = useState("")
  const [boxLocal, setBoxLocal] = useState("")
  const [boxPurpose, setBoxPurpose] = useState("")
  const [boxKind, setBoxKind] = useState<TicketKind>("general")
  const [armed, setArmed] = useState(false)
  const attached = state.settings.tradesmanAccountId.trim()

  return (
    <div style={stackStyle()}>
      <Panel title="Product">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          <Field label="Product name">
            <input style={input} value={state.settings.productName} onChange={(event) => followThru.patchSettings({ productName: event.target.value })} />
          </Field>
          <Field label="Network name">
            <input style={input} value={state.settings.networkName} onChange={(event) => followThru.patchSettings({ networkName: event.target.value })} />
          </Field>
          <Field label="Email domain">
            <input style={input} value={state.settings.emailDomain} onChange={(event) => followThru.patchSettings({ emailDomain: event.target.value })} />
          </Field>
        </div>
        <p style={{ color: tone.muted, fontSize: 13, lineHeight: 1.5 }}>
          FollowThru is a working title. That name is already a trademark, so the published product needs a different one. The network name is the buyer’s account. The product can be sold on its own.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {NAME_IDEAS.map((idea) => (
            <Btn key={idea.name} kind="ghost" title={idea.why} onClick={() => followThru.patchSettings({ productName: idea.name })}>{idea.name}</Btn>
          ))}
        </div>
        <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
          {NAME_IDEAS.map((idea) => <div key={idea.name} style={{ color: tone.muted, fontSize: 13 }}><strong style={{ color: tone.text }}>{idea.name}.</strong> {idea.why}</div>)}
        </div>
      </Panel>

      <Panel title="How this joins Tradesman">
        <div style={{ display: "grid", gap: 8, color: tone.text, fontSize: 14, lineHeight: 1.5 }}>
          <div>This network keeps its own records. A buyer who is not a Tradesman customer can run it. Linking an account only opens the same network from their portal. It does not copy projects into their job list.</div>
          <div><strong>Phone.</strong> The top project is given a Twilio number on the platform account Tradesman already uses. An inbound call looks up that number, matches the caller to this directory, and writes connected, voicemail, or no answer. It stays separate from a user’s personal business line. Next local stand-in: {nextLine(state) || "pool is full"}.</div>
          <div><strong>Email.</strong> Inbound mail already lands through Resend. Distribution addresses, plus the address on each project, site, and workflow step, open a ticket. The reader looks for the client project id or our project id in the message.</div>
          <div><strong>Numbers.</strong> Internal project, site, and ticket numbers use the same prefix and digit length as estimates and invoices. The client project id stays whatever the client already uses, unless you switch that format to a sequence.</div>
          <div><strong>Workflow.</strong> The four layouts are the new workflow tool. They do not replace the current business workflow chart. A later export can drop a finished workflow into the project workflow library.</div>
          <div><strong>Directory.</strong> This directory is the source of truth for the answering line. If the same person should also appear on a Tradesman job, copy them into external contacts. Do not make external contacts the master list.</div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Field label="Tradesman account id">
            <input
              style={input}
              value={state.settings.tradesmanAccountId}
              placeholder="Leave blank while this is sold on its own"
              onChange={(event) => followThru.patchSettings({ tradesmanAccountId: event.target.value })}
            />
          </Field>
          <div style={{ marginTop: 8 }}>
            <Banner>{attached ? `Attached to Tradesman account ${attached}. Records still live here.` : "Standalone. No Tradesman account is attached."}</Banner>
          </div>
        </div>
      </Panel>

      <Panel title="Summary email">
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 10 }}>
          <Check checked={state.settings.summaryEmailEnabled} onChange={(summaryEmailEnabled) => followThru.patchSettings({ summaryEmailEnabled })} label="Send a summary request after a call" />
          <Check checked={state.settings.summaryToInitiator} onChange={(summaryToInitiator) => followThru.patchSettings({ summaryToInitiator })} label="Person who called" />
          <Check checked={state.settings.summaryToAnswerer} onChange={(summaryToAnswerer) => followThru.patchSettings({ summaryToAnswerer })} label="Person who was called" />
        </div>
        <div style={stackStyle()}>
          <Field label="Subject"><input style={input} value={state.settings.summarySubject} onChange={(event) => followThru.patchSettings({ summarySubject: event.target.value })} /></Field>
          <Field label="Body"><textarea style={{ ...input, minHeight: 140 }} value={state.settings.summaryTemplate} onChange={(event) => followThru.patchSettings({ summaryTemplate: event.target.value })} /></Field>
          <div style={{ color: tone.muted, fontSize: 12 }}>Tokens: {"{{name}} {{project}} {{clientId}} {{internalId}} {{from}} {{to}} {{disposition}} {{time}}"}</div>
        </div>
      </Panel>

      <Panel title="Recommendations">
        <div style={{ display: "grid", gap: 8 }}>
          <Check checked={state.settings.aiEnabled} onChange={(aiEnabled) => followThru.patchSettings({ aiEnabled })} label="Read call notes and emails" />
          <Check checked={state.settings.aiCompleteStep} onChange={(aiCompleteStep) => followThru.patchSettings({ aiCompleteStep })} label="Recommend completing a workflow step" />
          <Check checked={state.settings.aiResolveEscalation} onChange={(aiResolveEscalation) => followThru.patchSettings({ aiResolveEscalation })} label="Recommend resolving an escalation, or opening one after repeated no-answers" />
          <Check checked={state.settings.aiCloseProject} onChange={(aiCloseProject) => followThru.patchSettings({ aiCloseProject })} label="Recommend closing a project when required steps are done" />
          <Banner>This pass reads the words already logged. A model can replace it later. The toggles stay the same.</Banner>
        </div>
      </Panel>

      <Panel title="Directory and item fields">
        <div style={{ display: "grid", gap: 8 }}>
          {state.criteria.map((criterion) => (
            <div key={criterion.id} style={{ display: "grid", gridTemplateColumns: "minmax(140px, 1fr) auto auto auto", gap: 8, alignItems: "center" }}>
              <input style={input} value={criterion.label} onChange={(event) => followThru.updateCriterion(criterion.id, { label: event.target.value })} />
              <span style={{ color: tone.muted, fontSize: 12 }}>{criterion.target}</span>
              <Check checked={criterion.required} onChange={(next) => followThru.updateCriterion(criterion.id, { required: next })} label="Required" />
              <div style={{ display: "flex", gap: 8 }}>
                <Check checked={criterion.enabled} onChange={(next) => followThru.updateCriterion(criterion.id, { enabled: next })} label="On" />
                {criterion.locked ? null : <Btn kind="danger" onClick={() => followThru.removeCriterion(criterion.id)}>Remove</Btn>}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginTop: 12 }}>
          <Field label="New field"><input style={input} value={label} onChange={(event) => setLabel(event.target.value)} /></Field>
          <Field label="Applies to">
            <select style={input} value={target} onChange={(event) => setTarget(event.target.value as CriterionTarget)}>
              {TARGETS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Input">
            <select style={input} value={kind} onChange={(event) => setKind(event.target.value as CriterionInput)}>
              {INPUTS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          {kind === "select" ? <Field label="Options, comma separated"><input style={input} value={options} onChange={(event) => setOptions(event.target.value)} /></Field> : null}
        </div>
        {target === "node" ? (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
            {state.nodeTypes.map((type) => (
              <Check key={type.id} checked={typeIds.includes(type.id)} onChange={(on) => setTypeIds((current) => on ? [...current, type.id] : current.filter((id) => id !== type.id))} label={type.label} />
            ))}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
          <Check checked={required} onChange={setRequired} label="Required" />
          <Btn onClick={() => {
            followThru.addCriterion({ label, target, required, input: kind, typeIds, options: options.split(",") })
            setLabel("")
            setOptions("")
          }}>Add field</Btn>
        </div>
        <p style={{ color: tone.muted, fontSize: 12 }}>Name and phone stay on the directory. The answering line has to know who it can reach. You can still mark the other fields required or optional.</p>
      </Panel>

      <Panel title="Item types">
        <div style={{ display: "grid", gap: 12 }}>
          {state.nodeTypes.map((type) => (
            <div key={type.id} style={{ border: `1px solid ${tone.line}`, borderRadius: 10, padding: 10, display: "grid", gap: 8 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <Field label="Name"><input style={input} value={type.label} onChange={(event) => followThru.updateNodeType(type.id, { label: event.target.value })} /></Field>
                <Field label="Plural"><input style={input} value={type.plural} onChange={(event) => followThru.updateNodeType(type.id, { plural: event.target.value })} /></Field>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Check checked={type.root} onChange={(root) => followThru.updateNodeType(type.id, { root })} label="Can sit at the top" />
                <Check checked={type.phoneLine} onChange={(phoneLine) => followThru.updateNodeType(type.id, { phoneLine })} label="Holds the answering number" />
              </div>
              <div style={{ color: tone.muted, fontSize: 12 }}>Can contain</div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {state.nodeTypes.filter((other) => other.id !== type.id).map((other) => (
                  <Check
                    key={other.id}
                    checked={type.childTypeIds.includes(other.id)}
                    onChange={(on) => followThru.updateNodeType(type.id, { childTypeIds: on ? [...type.childTypeIds, other.id] : type.childTypeIds.filter((id) => id !== other.id) })}
                    label={other.label}
                  />
                ))}
              </div>
              <Btn kind="danger" onClick={() => setTypeError(followThru.removeNodeType(type.id))}>Remove {type.label}</Btn>
            </div>
          ))}
          {typeError ? <Banner bad>{typeError}</Banner> : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8 }}>
            <Field label="New type"><input style={input} value={typeLabel} onChange={(event) => setTypeLabel(event.target.value)} /></Field>
            <Field label="Plural"><input style={input} value={typePlural} onChange={(event) => setTypePlural(event.target.value)} /></Field>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Check checked={typeRoot} onChange={setTypeRoot} label="Can sit at the top" />
            <Check checked={typePhone} onChange={setTypePhone} label="Holds the answering number" />
            {state.nodeTypes.map((type) => (
              <Check key={type.id} checked={typeParents.includes(type.id)} onChange={(on) => setTypeParents((current) => on ? [...current, type.id] : current.filter((id) => id !== type.id))} label={`Under ${type.label}`} />
            ))}
          </div>
          <Btn onClick={() => {
            const id = followThru.addNodeType({ label: typeLabel, plural: typePlural, root: typeRoot, phoneLine: typePhone, parentTypeIds: typeParents })
            if (id) { setTypeLabel(""); setTypePlural(""); setTypeError("") }
          }}>Add type</Btn>
        </div>
      </Panel>

      <Panel title="ID formats">
        <p style={{ color: tone.muted, fontSize: 13, marginTop: 0 }}>Same model as estimates and invoices: a prefix, a digit length from 3 to 6, and the next number in the sequence. Manual means the client brings their own id.</p>
        <div style={{ display: "grid", gap: 12 }}>
          {state.idFormats.map((fmt) => (
            <div key={fmt.id} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, alignItems: "end", border: `1px solid ${tone.line}`, borderRadius: 10, padding: 10 }}>
              <Field label="Name"><input style={input} value={fmt.label} onChange={(event) => followThru.updateIdFormat(fmt.id, { label: event.target.value })} /></Field>
              <Field label="Prefix"><input style={input} value={fmt.prefix} onChange={(event) => followThru.updateIdFormat(fmt.id, { prefix: cleanPrefix(event.target.value) })} /></Field>
              <Field label="Digits">
                <select style={input} value={fmt.digits} onChange={(event) => followThru.updateIdFormat(fmt.id, { digits: clampDigits(Number(event.target.value)) })}>
                  {[3, 4, 5, 6].map((digits) => <option key={digits} value={digits}>{digits}</option>)}
                </select>
              </Field>
              <Field label="Next"><input style={input} value={String(fmt.next)} onChange={(event) => followThru.updateIdFormat(fmt.id, { next: Number(event.target.value) })} /></Field>
              <Field label="Assign">
                <select style={input} value={fmt.assign} onChange={(event) => followThru.updateIdFormat(fmt.id, { assign: event.target.value === "sequence" ? "sequence" : "manual" })}>
                  <option value="sequence">Sequence</option>
                  <option value="manual">Manual</option>
                </select>
              </Field>
              <div style={{ color: tone.muted, fontSize: 12 }}>Preview {fmt.assign === "sequence" ? formatSequence(fmt.prefix, fmt.digits, fmt.next) : "typed on the item"}</div>
              <Check checked={fmt.required} onChange={(next) => followThru.updateIdFormat(fmt.id, { required: next })} label="Required" />
              <Check checked={fmt.enabled} onChange={(next) => followThru.updateIdFormat(fmt.id, { enabled: next })} label="On" />
              {fmt.scope === "node" ? (
                <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {state.nodeTypes.map((type) => (
                    <Check
                      key={type.id}
                      checked={fmt.typeIds.includes(type.id)}
                      onChange={(on) => followThru.updateIdFormat(fmt.id, { typeIds: on ? [...fmt.typeIds, type.id] : fmt.typeIds.filter((id) => id !== type.id) })}
                      label={type.label}
                    />
                  ))}
                  <span style={{ color: tone.muted, fontSize: 12 }}>Leave all off to use this id on every item type.</span>
                </div>
              ) : null}
              <Btn kind="danger" onClick={() => followThru.removeIdFormat(fmt.id)}>Remove</Btn>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginTop: 12 }}>
          <Field label="New format"><input style={input} value={formatLabel} onChange={(event) => setFormatLabel(event.target.value)} /></Field>
          <Field label="Prefix"><input style={input} value={formatPrefix} onChange={(event) => setFormatPrefix(event.target.value)} /></Field>
          <Field label="Used on">
            <select style={input} value={formatScope} onChange={(event) => setFormatScope(event.target.value as IdScope)}>
              {SCOPES.map((scope) => <option key={scope} value={scope}>{scope === "node" ? "Projects and items" : "Tickets"}</option>)}
            </select>
          </Field>
          <Btn onClick={() => { followThru.addIdFormat({ label: formatLabel, prefix: formatPrefix, scope: formatScope }); setFormatLabel(""); setFormatPrefix("") }}>Add format</Btn>
        </div>
        {!state.idFormats.some((fmt) => fmt.scope === "node" && fmt.enabled && fmt.required && fmt.assign === "sequence") ? (
          <div style={{ marginTop: 8 }}><Banner bad>Add a required sequence for your own project id. Every top project needs one.</Banner></div>
        ) : null}
      </Panel>

      <Panel title="Call results">
        <div style={{ display: "grid", gap: 8 }}>
          {state.dispositions.map((item) => (
            <div key={item.id} style={{ display: "grid", gridTemplateColumns: "minmax(140px, 1fr) auto auto auto", gap: 8, alignItems: "center" }}>
              <input style={input} value={item.label} onChange={(event) => followThru.updateDisposition(item.id, { label: event.target.value })} />
              <Check checked={item.reached} onChange={(reached) => followThru.updateDisposition(item.id, { reached })} label="Counts as reached" />
              <Check checked={item.enabled} onChange={(enabled) => followThru.updateDisposition(item.id, { enabled })} label="On" />
              <Btn kind="danger" onClick={() => followThru.removeDisposition(item.id)}>Remove</Btn>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <input style={input} placeholder="New result" value={dispLabel} onChange={(event) => setDispLabel(event.target.value)} />
            <Btn onClick={() => { followThru.addDisposition(dispLabel); setDispLabel("") }}>Add</Btn>
          </div>
        </div>
      </Panel>

      <Panel title="Email addresses">
        <div style={{ display: "grid", gap: 8 }}>
          {state.mailboxes.map((mailbox) => (
            <div key={mailbox.id} style={{ display: "grid", gridTemplateColumns: "minmax(160px, 1.4fr) minmax(140px, 1fr) auto auto", gap: 8, alignItems: "center" }}>
              <div>
                <input key={`${mailbox.id}:${mailbox.localPart}`} style={input} defaultValue={mailbox.localPart} onBlur={(event) => followThru.updateMailbox(mailbox.id, { localPart: event.target.value })} />
                <div style={{ color: tone.muted, fontSize: 12, marginTop: 4 }}>{fullAddress(state, mailbox.localPart)} · {mailbox.kind}</div>
              </div>
              <input style={input} value={mailbox.purpose} onChange={(event) => followThru.updateMailbox(mailbox.id, { purpose: event.target.value })} />
              <Check checked={mailbox.enabled} onChange={(enabled) => followThru.updateMailbox(mailbox.id, { enabled })} label="On" />
              <Btn kind="danger" onClick={() => followThru.removeMailbox(mailbox.id)}>Remove</Btn>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginTop: 12 }}>
          <Field label="New distribution address"><input style={input} value={boxLocal} placeholder="escalations" onChange={(event) => setBoxLocal(event.target.value)} /></Field>
          <Field label="Purpose"><input style={input} value={boxPurpose} onChange={(event) => setBoxPurpose(event.target.value)} /></Field>
          <Field label="Ticket kind">
            <select style={input} value={boxKind} onChange={(event) => setBoxKind(event.target.value as TicketKind)}>
              {KINDS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Btn onClick={() => {
            const formatId = boxKind === "escalation" ? "fmt_esc" : boxKind === "status" ? "fmt_sts" : "fmt_thread"
            followThru.addDistributionMailbox({ localPart: boxLocal, purpose: boxPurpose, ticketKind: boxKind, numberFormatId: formatId })
            setBoxLocal("")
            setBoxPurpose("")
          }}>Add address</Btn>
        </div>
      </Panel>

      <Panel title="Sample network">
        <p style={{ color: tone.muted, fontSize: 13 }}>Records stay in this browser until the network has its own database. Restoring puts the Riverside Health sample back and clears changes on this computer.</p>
        <Btn kind="danger" onClick={() => {
          if (!armed) { setArmed(true); return }
          followThru.restoreSample()
          setArmed(false)
        }}>{armed ? "Restore the sample now" : "Restore sample network"}</Btn>
      </Panel>
    </div>
  )
}
