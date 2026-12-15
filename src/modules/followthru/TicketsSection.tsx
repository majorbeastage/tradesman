import { useState } from "react"
import { formatWhen, fullAddress, nodeLabel, SAMPLE_EMAILS, umbrellaIds } from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Banner, Btn, Check, controlStyle, Field, Panel, Pill, stackStyle, useTone } from "./tone"

export function TicketsSection({ focusId = "" }: { focusId?: string }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const sample = SAMPLE_EMAILS[0]
  const firstBox = state.mailboxes.find((mailbox) => mailbox.localPart === sample?.mailboxLocal) ?? state.mailboxes[0]
  const [mailboxId, setMailboxId] = useState(firstBox?.id ?? "")
  const [fromEmail, setFromEmail] = useState(sample?.fromEmail ?? "")
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [message, setMessage] = useState("")
  const [bad, setBad] = useState(false)
  const [includeUnder, setIncludeUnder] = useState(false)
  const focus = state.nodes.find((node) => node.id === focusId)
  const scope = new Set(focus ? (includeUnder ? umbrellaIds(state, focus.id) : [focus.id]) : [])
  const tickets = focus ? state.tickets.filter((ticket) => scope.has(ticket.nodeId)) : state.tickets

  return (
    <div style={stackStyle()}>
      <Panel title="Open a ticket from email">
        <div style={stackStyle()}>
          <div style={{ color: tone.muted, fontSize: 13, lineHeight: 1.45 }}>
            Someone emails a distribution address, a project address, or a workflow-step address. The message is read for a client project id or our project id, then a ticket number is assigned.
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {SAMPLE_EMAILS.map((item) => (
              <Btn key={item.label} kind="ghost" onClick={() => {
                const box = state.mailboxes.find((mailbox) => mailbox.localPart === item.mailboxLocal)
                if (box) setMailboxId(box.id)
                setFromEmail(item.fromEmail)
                setSubject(item.subject)
                setBody(item.body)
                setMessage("")
              }}>{item.label}</Btn>
            ))}
          </div>
          <Field label="Received at">
            <select style={input} value={mailboxId} onChange={(event) => setMailboxId(event.target.value)}>
              {state.mailboxes.filter((mailbox) => mailbox.enabled).map((mailbox) => (
                <option key={mailbox.id} value={mailbox.id}>{fullAddress(state, mailbox.localPart)} · {mailbox.purpose}</option>
              ))}
            </select>
          </Field>
          <Field label="From"><input style={input} value={fromEmail} onChange={(event) => setFromEmail(event.target.value)} /></Field>
          <Field label="Subject"><input style={input} value={subject} onChange={(event) => setSubject(event.target.value)} /></Field>
          <Field label="Body"><textarea style={{ ...input, minHeight: 120 }} value={body} onChange={(event) => setBody(event.target.value)} /></Field>
          <Btn onClick={() => {
            const result = followThru.ingestEmail({ mailboxId, fromEmail, subject, body })
            if (!result.ok) { setBad(true); setMessage(result.error); return }
            const node = state.nodes.find((item) => item.id === result.nodeId)
            setBad(false)
            setMessage(result.parsedRef
              ? `${result.number} opened on ${node ? nodeLabel(node) : "the matched item"} from ${result.parsedRef}.`
              : `${result.number} opened, and no project id was found. Assign it below.`)
            setSubject("")
            setBody("")
          }}>Read email and open ticket</Btn>
          {message ? <Banner bad={bad}>{message}</Banner> : null}
        </div>
      </Panel>
      <Panel title={focus ? `Email threads · ${focus.name}` : "Tickets"}>
        {focus ? (
          <div style={{ marginBottom: 10 }}>
            <Check checked={includeUnder} onChange={setIncludeUnder} label="Include threads filed on items under this one" />
          </div>
        ) : null}
        <div style={{ display: "grid", gap: 10 }}>
          {tickets.map((ticket) => {
            const node = state.nodes.find((item) => item.id === ticket.nodeId)
            const mailbox = state.mailboxes.find((item) => item.id === ticket.mailboxId)
            return (
              <article key={ticket.id} style={{ border: `1px solid ${tone.line}`, borderRadius: 12, padding: 12, background: tone.panel2 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong>{ticket.number} · {ticket.subject}</strong>
                  <span style={{ color: tone.muted, fontSize: 12 }}>{formatWhen(ticket.at)}</span>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  <Pill color={ticket.status === "resolved" ? tone.ok : ticket.status === "waiting" ? tone.warn : tone.accent}>{ticket.status}</Pill>
                  <Pill>{ticket.kind}</Pill>
                  {ticket.parsedRef ? <Pill>Parsed {ticket.parsedRef}</Pill> : <Pill color={tone.warn}>No project id</Pill>}
                  <Pill>{node ? node.name : "Unassigned"}</Pill>
                </div>
                <div style={{ color: tone.muted, fontSize: 12, marginTop: 6 }}>
                  {ticket.fromEmail || "Unknown sender"}
                  {mailbox ? ` · ${fullAddress(state, mailbox.localPart)}` : ""}
                </div>
                <pre style={{ whiteSpace: "pre-wrap", font: "inherit", margin: "8px 0", color: tone.text }}>{ticket.body}</pre>
                {ticket.aiNote ? <Banner>{ticket.aiNote}</Banner> : null}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                  {(["open", "waiting", "resolved"] as const).map((status) => (
                    <Btn key={status} kind={ticket.status === status ? "primary" : "ghost"} onClick={() => followThru.setTicketStatus(ticket.id, status)}>{status}</Btn>
                  ))}
                </div>
                <div style={{ marginTop: 8 }}>
                  <Field label="Assign to">
                    <select style={input} value={ticket.nodeId} onChange={(event) => followThru.assignTicket(ticket.id, event.target.value)}>
                      <option value="">Unassigned</option>
                      {state.nodes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </Field>
                </div>
              </article>
            )
          })}
          {tickets.length === 0 ? <Banner>No email threads on this item yet.</Banner> : null}
        </div>
      </Panel>
    </div>
  )
}
