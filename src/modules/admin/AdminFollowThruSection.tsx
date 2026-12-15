import { SettingsSection } from "../followthru/SettingsSection"
import { dockTone, ToneProvider } from "../followthru/tone"

export default function AdminFollowThruSection() {
  return (
    <ToneProvider tone={dockTone}>
      <div className="ft-root" style={{ display: "grid", gap: 16 }}>
        <style>{`.ft-root, .ft-root * { box-sizing: border-box; } .ft-root button, .ft-root input, .ft-root select, .ft-root textarea { font: inherit; color: inherit; } .ft-root a { color: inherit; }`}</style>
        <div>
          <h2 style={{ margin: "0 0 6px", fontSize: 20 }}>FollowThru</h2>
          <p style={{ margin: "0 0 12px", maxWidth: 760, lineHeight: 1.5 }}>
            Standalone project network. Build it and sell it on its own. Tradesman joins later by account id, Twilio, and inbound email. The records are not stored inside a customer’s jobs.
          </p>
          <a href="/followthru" target="_blank" rel="noreferrer" style={{ fontWeight: 750 }}>Open the network</a>
        </div>
        <SettingsSection />
      </div>
    </ToneProvider>
  )
}
