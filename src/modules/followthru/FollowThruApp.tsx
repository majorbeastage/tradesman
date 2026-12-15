import { useEffect, useState } from "react"
import { SHELLS } from "../../lib/followthru/model"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { LevelDesk } from "./LevelDesk"
import { ReportsSection } from "./ReportsSection"
import { SettingsSection } from "./SettingsSection"
import { dockTone, standaloneTone, ToneProvider, useTone, Btn, Pill } from "./tone"

type Page = "home" | "reports" | "settings"

const PAGES: { id: Page; label: string }[] = [
  { id: "home", label: "Drawing" },
  { id: "reports", label: "Reports" },
  { id: "settings", label: "Settings" },
]

export default function FollowThruApp() {
  const state = useFollowThru()
  const [page, setPage] = useState<Page>("home")
  const [focusId, setFocusId] = useState("node_root")
  const tone = state.shell === "dock" ? dockTone : standaloneTone
  const focus = state.nodes.find((node) => node.id === focusId) ?? state.nodes.find((node) => !node.parentId) ?? null

  useEffect(() => {
    const previous = document.title
    document.title = `${state.settings.productName} · ${state.settings.networkName}`
    return () => { document.title = previous }
  }, [state.settings.networkName, state.settings.productName])

  return (
    <ToneProvider tone={tone}>
      <div className="ft-root" style={{ minHeight: "100vh", background: tone.bg, color: tone.text, colorScheme: state.shell === "dock" ? "light" : "dark" }}>
        <style>{`.ft-root, .ft-root * { box-sizing: border-box; } .ft-root button, .ft-root input, .ft-root select, .ft-root textarea { font: inherit; } .ft-root a { color: inherit; } .ft-board { display: grid; grid-template-columns: minmax(190px, 230px) minmax(0, 1fr); gap: 12px; align-items: start; } .ft-board.ft-rail { grid-template-columns: minmax(190px, 230px) minmax(0, 1fr) minmax(240px, 320px); } @media (max-width: 1080px) { .ft-board.ft-rail { grid-template-columns: minmax(0, 1fr) minmax(220px, 280px); } .ft-board.ft-rail .ft-tree { grid-column: 1 / -1; } } @media (max-width: 720px) { .ft-board, .ft-board.ft-rail { grid-template-columns: 1fr; } .ft-tree { grid-column: auto; } }`}</style>
        <div style={{ width: "100%", maxWidth: 1440, margin: "0 auto", padding: "16px 16px 40px", display: "grid", gap: 14 }}>
          <Header page={page} onPage={setPage} />
          {state.shell === "dock" ? <DockNav page={page} onPage={setPage} /> : null}
          {page === "reports" ? <ReportsSection focusId={focus?.id ?? ""} /> : null}
          {page === "settings" ? <SettingsSection /> : null}
          {page === "home" ? <LevelDesk focusId={focus?.id ?? ""} onFocus={setFocusId} /> : null}
          <div style={{ color: tone.muted, fontSize: 12 }}>
            Records stay in this browser. The phone numbers are a local stand-in for Twilio, and summary emails are queued here until outbound mail is connected.
          </div>
        </div>
      </div>
    </ToneProvider>
  )
}

function Header({ page, onPage }: { page: Page; onPage: (page: Page) => void }) {
  const state = useFollowThru()
  const tone = useTone()
  const attached = state.settings.tradesmanAccountId.trim()
  return (
    <header style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
        <div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, background: tone.accent, color: tone.accentText, display: "grid", placeItems: "center", fontWeight: 800 }}>
              {state.settings.productName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h1 style={{ margin: 0, fontSize: 26 }}>{state.settings.productName}</h1>
              <div style={{ color: tone.muted, fontSize: 13 }}>{state.settings.networkName}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {state.settings.productName === "FollowThru" ? <Pill>Working title</Pill> : null}
            <Pill color={attached ? tone.ok : tone.accent}>{attached ? `Tradesman ${attached}` : "Standalone network"}</Pill>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {SHELLS.map((shell) => (
            <Btn key={shell.id} kind={state.shell === shell.id ? "primary" : "ghost"} title={shell.detail} onClick={() => followThru.setShell(shell.id)}>{shell.label}</Btn>
          ))}
        </div>
      </div>
      {state.shell === "dock" ? null : (
        <nav style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {PAGES.map((item) => (
            <Btn key={item.id} kind={page === item.id ? "primary" : "quiet"} onClick={() => onPage(item.id)}>{item.label}</Btn>
          ))}
        </nav>
      )}
    </header>
  )
}

function DockNav({ page, onPage }: { page: Page; onPage: (page: Page) => void }) {
  const tone = useTone()
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
      {PAGES.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onPage(item.id)}
          style={{
            textAlign: "left",
            minHeight: 72,
            padding: 12,
            borderRadius: 12,
            border: `1px solid ${page === item.id ? tone.accent : tone.line}`,
            background: page === item.id ? tone.accent : tone.panel,
            color: page === item.id ? tone.accentText : tone.text,
            cursor: "pointer",
            fontWeight: 750,
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
