import { useCallback, useEffect, useState } from "react"
import { VoicemailRecordingBlock } from "../../components/VoicemailEventBlock"
import { useAuth } from "../../contexts/AuthContext"
import { supabase } from "../../lib/supabase"
import { theme } from "../../styles/theme"

type VoicemailRow = {
  id: string
  created_at: string | null
  body: string | null
  recording_url: string | null
  transcript_text: string | null
  summary_text: string | null
  metadata: Record<string, unknown> | null
}

function callerLabel(row: VoicemailRow): string {
  const meta = row.metadata ?? {}
  const from = typeof meta.caller_number === "string" ? meta.caller_number : typeof meta.from === "string" ? meta.from : ""
  return from.trim() || "Unknown caller"
}

function whenLabel(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString()
}

export default function VoicemailBoxPage() {
  const { userId } = useAuth()
  const [rows, setRows] = useState<VoicemailRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [removingId, setRemovingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supabase || !userId) {
      setRows([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError("")
    const { data, error: loadError } = await supabase
      .from("communication_events")
      .select("id, created_at, body, recording_url, transcript_text, summary_text, metadata")
      .eq("user_id", userId)
      .eq("event_type", "voicemail")
      .order("created_at", { ascending: false })
      .limit(200)
    setLoading(false)
    if (loadError) {
      setError(loadError.message)
      return
    }
    setRows((data ?? []) as VoicemailRow[])
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  async function removeRow(row: VoicemailRow) {
    if (!supabase || !userId) return
    if (!window.confirm(`Remove the voicemail from ${callerLabel(row)}?`)) return
    setRemovingId(row.id)
    setError("")
    const { error: deleteError } = await supabase.from("communication_events").delete().eq("id", row.id).eq("user_id", userId)
    setRemovingId(null)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    setRows((current) => current.filter((item) => item.id !== row.id))
  }

  return (
    <div style={{ padding: 24, maxWidth: 760, color: theme.text }}>
      <h1 style={{ margin: "0 0 6px", fontSize: 28 }}>Voicemail box</h1>
      <p style={{ margin: "0 0 18px", lineHeight: 1.5 }}>
        Saved voicemails for this phone number. Voice to text is shown under each recording. Removing a voicemail deletes it from this box.
      </p>
      {error ? <p style={{ color: "#b91c1c" }}>{error}</p> : null}
      {loading ? <p>Loading voicemails…</p> : null}
      {!loading && rows.length === 0 ? <p>No voicemails saved yet.</p> : null}
      <div style={{ display: "grid", gap: 12 }}>
        {rows.map((row) => {
          const transcript = (row.transcript_text || row.summary_text || "").trim()
          return (
            <article key={row.id} style={{ border: `1px solid ${theme.border}`, borderRadius: 12, padding: 14, background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <strong>{callerLabel(row)}</strong>
                <span style={{ fontSize: 13, opacity: 0.75 }}>{whenLabel(row.created_at)}</span>
              </div>
              <div style={{ marginTop: 8 }}>
                <VoicemailRecordingBlock recordingUrl={row.recording_url} />
              </div>
              <p style={{ margin: "10px 0 0", whiteSpace: "pre-wrap", lineHeight: 1.45 }}>
                <strong>Voice to text. </strong>
                {transcript || "The transcript is not in yet. It is saved here when the recording is transcribed."}
              </p>
              <button
                type="button"
                onClick={() => void removeRow(row)}
                disabled={removingId === row.id}
                style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "#fff", cursor: "pointer", fontWeight: 700 }}
              >
                {removingId === row.id ? "Removing…" : "Remove voicemail"}
              </button>
            </article>
          )
        })}
      </div>
    </div>
  )
}
