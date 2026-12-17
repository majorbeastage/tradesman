import { useEffect, useMemo, useState } from "react"
import type { CSSProperties, ReactNode } from "react"
import { theme } from "../../styles/theme"
import { supabase } from "../../lib/supabase"
import AdminUsersSection from "./AdminUsersSection"
import AdminPaymentsSection from "./AdminPaymentsSection"
import AdminCommunicationsSection from "./AdminCommunicationsSection"
import AdminAboutUsSection from "./AdminAboutUsSection"
import AdminSignupRequirementsSection from "./AdminSignupRequirementsSection"
import AdminOnboardingMaterialsSection from "./AdminOnboardingMaterialsSection"
import AdminTroubleTicketsSection from "./AdminTroubleTicketsSection"
import AdminOpsInboxSection from "./AdminOpsInboxSection"
import AdminTrafficSection from "./AdminTrafficSection"
import AdminCampaignsSection from "./AdminCampaignsSection"
import AdminGoogleReserveSection from "./AdminGoogleReserveSection"
import AdminVoicePromptStudioSection from "./AdminVoicePromptStudioSection"
import AdminConferenceSection from "./AdminConferenceSection"
import AdminFollowThruSection from "./AdminFollowThruSection"
import type { PortalConfig } from "../../types/portal-builder"
import { labelForProductPackageId } from "../../lib/productPackages"
import { parseSignupOffer, signupOfferLines, signupOfferMonthlyUsd } from "../../lib/signupOfferCatalog"
import {
  applyV2TemplateToPortalConfig,
  blankV2Template,
  featureIdsFromPortalConfig,
  loadV2SubscriptionTemplates,
  saveV2SubscriptionTemplates,
  toggleV2Feature,
  upsertV2SubscriptionTemplate,
  v2PortalFeatures,
  type V2PortalFeature,
  type V2SubscriptionTemplate,
} from "../../lib/adminV2SubscriptionTemplates"

type MenuId = "home" | "ops" | "ops-tickets" | "sole" | "voice" | "maintenance"
type ToolId =
  | "traffic"
  | "voice_studio"
  | "signup"
  | "about"
  | "tickets"
  | "ops_inbox"
  | "campaigns"
  | "google_reserve"
  | "conference"
  | "communications"
  | "subscriptions"
  | "users"
  | "portal_builder"
  | "followthru"

type V2Profile = {
  id: string
  role: string
  display_name: string | null
  email: string | null
  portal_config: PortalConfig | null
  signup_extras: Record<string, unknown> | null
  metadata: Record<string, unknown> | null
}

type Props = {
  onUserPortalConfigUpdated?: (userId: string, portalConfig: PortalConfig) => void
}

const ACCENT = "#F97316"

function shellStyle(): CSSProperties {
  return {
    padding: "16px 16px 18px",
    borderRadius: 12,
    background: "linear-gradient(175deg, #cbd5e1 0%, #b8c4d4 52%, #a8b6ca 100%)",
    border: "1px solid rgba(30, 41, 59, 0.35)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.55), 0 12px 32px rgba(15, 23, 42, 0.14)",
  }
}

function tileStyle(): CSSProperties {
  return {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    alignItems: "flex-start",
    minHeight: 108,
    padding: "14px 14px 13px",
    borderRadius: 12,
    border: "1px solid rgba(249, 115, 22, 0.35)",
    background: "linear-gradient(165deg, rgba(51, 65, 85, 0.84) 0%, rgba(30, 41, 59, 0.88) 58%, rgba(30, 41, 59, 0.95) 100%)",
    color: "#f8fafc",
    cursor: "pointer",
    textAlign: "left",
    overflow: "hidden",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 18px rgba(249, 115, 22, 0.12), 0 8px 22px rgba(0,0,0,0.22)",
    fontFamily: "inherit",
  }
}

function DashTile({ label, detail, onClick }: { label: string; detail?: string; onClick: () => void }) {
  return (
    <button type="button" className="tm-dash-tile" onClick={onClick} style={tileStyle()}>
      <span
        aria-hidden
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: `linear-gradient(145deg, ${ACCENT}35, ${ACCENT}14)`,
          border: `1px solid ${ACCENT}55`,
        }}
      />
      <span aria-hidden style={{ position: "absolute", bottom: 11, right: 13, fontSize: 17, fontWeight: 700, color: ACCENT }}>
        →
      </span>
      <span style={{ paddingRight: 22, fontSize: 15, fontWeight: 800, lineHeight: 1.25 }}>
        {label}
        {detail ? (
          <span style={{ display: "block", marginTop: 4, fontSize: 11, fontWeight: 600, opacity: 0.82, lineHeight: 1.3 }}>{detail}</span>
        ) : null}
      </span>
    </button>
  )
}

function TileGrid({ children }: { children: ReactNode }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>{children}</div>
}

function profileLabel(profile: V2Profile): string {
  const name = profile.display_name?.trim()
  const email = profile.email?.trim()
  if (name && email) return `${name} · ${email}`
  return name || email || profile.id
}

export default function AdminV2Portal({ onUserPortalConfigUpdated }: Props) {
  const [menu, setMenu] = useState<MenuId>("home")
  const [tool, setTool] = useState<ToolId | null>(null)
  const [toolBack, setToolBack] = useState<MenuId>("home")
  const [profiles, setProfiles] = useState<V2Profile[]>([])
  const [profilesError, setProfilesError] = useState("")
  const [routeUserId, setRouteUserId] = useState<string | null>(null)

  function openMenu(next: MenuId) {
    setTool(null)
    setMenu(next)
  }

  function openTool(next: ToolId, back: MenuId) {
    setToolBack(back)
    setMenu(back)
    setTool(next)
  }

  const routeUser = profiles.find((profile) => profile.id === routeUserId) ?? null

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <h1 style={{ color: theme.text, margin: "0 0 6px", fontSize: 22 }}>V2 Admin Portal</h1>
        <p style={{ color: theme.text, opacity: 0.8, margin: 0, fontSize: 14, lineHeight: 1.5, maxWidth: 760 }}>
          Dashboard for the new admin layout. The current admin menu is still here and still runs the same tools. Packages you build below are saved in this browser until we deploy a shared template store.
        </p>
      </div>
      <NavBar
        menu={menu}
        tool={tool}
        onHome={() => openMenu("home")}
        onBack={() => openMenu(tool ? toolBack : parentMenu(menu))}
      />
      {tool ? (
        <ToolView
          tool={tool}
          profiles={profiles}
          profilesError={profilesError}
          routeUserId={routeUserId}
          routeUserLabel={routeUser ? profileLabel(routeUser) : ""}
          onRouteUserId={setRouteUserId}
          onOpenTickets={() => openTool("tickets", "ops-tickets")}
          onOpenUsers={() => openTool("users", "maintenance")}
          onProfiles={setProfiles}
          onProfilesError={setProfilesError}
          onUserPortalConfigUpdated={onUserPortalConfigUpdated}
        />
      ) : (
        <div style={shellStyle()}>
          <TileGrid>
            {menu === "home" ? (
              <>
                <DashTile label="Site Traffic" detail="Marketing site visits" onClick={() => openTool("traffic", "home")} />
                <DashTile label="Voice Prompt Studio" detail="Prompt scripts and audio" onClick={() => openTool("voice_studio", "home")} />
                <DashTile label="Sign Up requirements" detail="Signup rules and onboarding" onClick={() => openTool("signup", "home")} />
                <DashTile label="About Us Page" detail="Public about page" onClick={() => openTool("about", "home")} />
                <DashTile label="Ops / inbox / reporting" detail="Traffic, inbox, and tickets" onClick={() => openMenu("ops")} />
                <DashTile label="SOLE Workspace" detail="Ads and Google Reserve" onClick={() => openMenu("sole")} />
                <DashTile label="Admin Voice and Access" detail="Conference line and routing" onClick={() => openMenu("voice")} />
                <DashTile label="User Maintenance" detail="Subscriptions, users, portal builder" onClick={() => openMenu("maintenance")} />
                <DashTile label="FollowThru" detail="Standalone project network" onClick={() => openTool("followthru", "home")} />
              </>
            ) : null}
            {menu === "ops" ? (
              <>
                <DashTile label="Inbox & reporting" detail="Ops inbox" onClick={() => openTool("ops_inbox", "ops")} />
                <DashTile label="Site Traffic" detail="Same traffic report" onClick={() => openTool("traffic", "ops")} />
                <DashTile label="Trouble tickets" detail="Open the ticket menu" onClick={() => openMenu("ops-tickets")} />
              </>
            ) : null}
            {menu === "ops-tickets" ? (
              <DashTile label="Open trouble tickets" detail="Ticket inbox" onClick={() => openTool("tickets", "ops-tickets")} />
            ) : null}
            {menu === "sole" ? (
              <>
                <DashTile label="Ads and Campaigns" onClick={() => openTool("campaigns", "sole")} />
                <DashTile label="Google Reserve" onClick={() => openTool("google_reserve", "sole")} />
              </>
            ) : null}
            {menu === "voice" ? (
              <>
                <DashTile label="Conference line" onClick={() => openTool("conference", "voice")} />
                <DashTile label="Routing and Access" onClick={() => openTool("communications", "voice")} />
              </>
            ) : null}
            {menu === "maintenance" ? (
              <>
                <DashTile label="Subscriptions" detail="Billing for each user" onClick={() => openTool("subscriptions", "maintenance")} />
                <DashTile label="Users & office managers" detail="Accounts and assignments" onClick={() => openTool("users", "maintenance")} />
                <DashTile label="Portal builder" detail="Packages, features, and access" onClick={() => openTool("portal_builder", "maintenance")} />
              </>
            ) : null}
          </TileGrid>
        </div>
      )}
    </div>
  )
}

function NavBar({ menu, tool, onHome, onBack }: { menu: MenuId; tool: ToolId | null; onHome: () => void; onBack: () => void }) {
  if (menu === "home" && !tool) return null
  const crumb = tool ? toolTitle(tool) : menuTitle(menu)
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" onClick={onHome} style={crumbButtonStyle}>
        V2 home
      </button>
      {tool || menu !== "home" ? (
        <button type="button" onClick={onBack} style={crumbButtonStyle}>
          Back
        </button>
      ) : null}
      <span style={{ fontSize: 13, color: theme.text, fontWeight: 700 }}>{crumb}</span>
    </div>
  )
}

const crumbButtonStyle: CSSProperties = {
  padding: "6px 10px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: theme.text,
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
}

function parentMenu(menu: MenuId): MenuId {
  if (menu === "ops-tickets") return "ops"
  return "home"
}

function menuTitle(menu: MenuId): string {
  switch (menu) {
    case "ops":
      return "Ops / inbox / reporting"
    case "ops-tickets":
      return "Trouble tickets"
    case "sole":
      return "SOLE Workspace"
    case "voice":
      return "Admin Voice and Access"
    case "maintenance":
      return "User Maintenance"
    default:
      return "V2 Admin Portal"
  }
}

function toolTitle(tool: ToolId): string {
  switch (tool) {
    case "traffic":
      return "Site Traffic"
    case "voice_studio":
      return "Voice Prompt Studio"
    case "signup":
      return "Sign up requirements"
    case "about":
      return "About Us page"
    case "tickets":
      return "Trouble tickets"
    case "ops_inbox":
      return "Inbox & reporting"
    case "campaigns":
      return "Ads and Campaigns"
    case "google_reserve":
      return "Google Reserve"
    case "conference":
      return "Conference line"
    case "communications":
      return "Routing and Access"
    case "subscriptions":
      return "Subscriptions"
    case "users":
      return "Users & office managers"
    case "portal_builder":
      return "Portal builder"
    case "followthru":
      return "FollowThru"
  }
}

function ToolView({
  tool,
  profiles,
  profilesError,
  routeUserId,
  routeUserLabel,
  onRouteUserId,
  onOpenTickets,
  onOpenUsers,
  onProfiles,
  onProfilesError,
  onUserPortalConfigUpdated,
}: {
  tool: ToolId
  profiles: V2Profile[]
  profilesError: string
  routeUserId: string | null
  routeUserLabel: string
  onRouteUserId: (id: string | null) => void
  onOpenTickets: () => void
  onOpenUsers: () => void
  onProfiles: (rows: V2Profile[]) => void
  onProfilesError: (message: string) => void
  onUserPortalConfigUpdated?: (userId: string, portalConfig: PortalConfig) => void
}) {
  if (tool === "traffic") return <AdminTrafficSection />
  if (tool === "voice_studio") return <AdminVoicePromptStudioSection />
  if (tool === "about") return <AdminAboutUsSection />
  if (tool === "tickets") return <AdminTroubleTicketsSection />
  if (tool === "campaigns") return <AdminCampaignsSection />
  if (tool === "google_reserve") return <AdminGoogleReserveSection />
  if (tool === "conference") return <AdminConferenceSection />
  if (tool === "ops_inbox") return <AdminOpsInboxSection onOpenTickets={onOpenTickets} onOpenUsers={onOpenUsers} />
  if (tool === "signup") {
    return (
      <div style={{ display: "grid", gap: 28 }}>
        <AdminSignupRequirementsSection />
        <AdminOnboardingMaterialsSection />
      </div>
    )
  }
  if (tool === "subscriptions") {
    return (
      <div>
        <h2 style={{ color: theme.text, margin: "0 0 8px", fontSize: 20 }}>Subscriptions</h2>
        <p style={{ color: theme.text, opacity: 0.8, margin: "0 0 16px", fontSize: 14 }}>
          Billing for each user. Package prices you set in Portal builder are stored on the user. Card charges are still changed on this screen.
        </p>
        <AdminPaymentsSection />
      </div>
    )
  }
  if (tool === "users") {
    return (
      <div>
        <h2 style={{ color: theme.text, margin: "0 0 8px", fontSize: 20 }}>Users & office managers</h2>
        <p style={{ color: theme.text, opacity: 0.8, margin: "0 0 16px", fontSize: 14 }}>
          Same account tools as the current admin menu. Package access is set in Portal builder.
        </p>
        <AdminUsersSection onUserPortalConfigUpdated={onUserPortalConfigUpdated} />
      </div>
    )
  }
  if (tool === "followthru") return <AdminFollowThruSection />
  if (tool === "communications") {
    return (
      <RoutingAccess
        profiles={profiles}
        profilesError={profilesError}
        routeUserId={routeUserId}
        routeUserLabel={routeUserLabel}
        onRouteUserId={onRouteUserId}
        onProfiles={onProfiles}
        onProfilesError={onProfilesError}
      />
    )
  }
  return (
    <PortalBuilder
      profiles={profiles}
      profilesError={profilesError}
      onProfiles={onProfiles}
      onProfilesError={onProfilesError}
      onUserPortalConfigUpdated={onUserPortalConfigUpdated}
    />
  )
}

function RoutingAccess({
  profiles,
  profilesError,
  routeUserId,
  routeUserLabel,
  onRouteUserId,
  onProfiles,
  onProfilesError,
}: {
  profiles: V2Profile[]
  profilesError: string
  routeUserId: string | null
  routeUserLabel: string
  onRouteUserId: (id: string | null) => void
  onProfiles: (rows: V2Profile[]) => void
  onProfilesError: (message: string) => void
}) {
  useEffect(() => {
    if (profiles.length > 0) return
    void loadV2Profiles(onProfiles, onProfilesError)
  }, [profiles.length, onProfiles, onProfilesError])

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <UserPicker
        profiles={profiles}
        profilesError={profilesError}
        selectedId={routeUserId}
        onSelect={onRouteUserId}
        hint="Pick a user to edit phone routing and access. Leave this blank for the all-users forwarding report."
      />
      {routeUserId ? (
        <AdminCommunicationsSection mode="single_client" selectedUserId={routeUserId} selectedUserLabel={routeUserLabel} />
      ) : (
        <AdminCommunicationsSection mode="all_users_insights" selectedUserId={null} selectedUserLabel="" />
      )}
    </div>
  )
}

function PortalBuilder({
  profiles,
  profilesError,
  onProfiles,
  onProfilesError,
  onUserPortalConfigUpdated,
}: {
  profiles: V2Profile[]
  profilesError: string
  onProfiles: (rows: V2Profile[]) => void
  onProfilesError: (message: string) => void
  onUserPortalConfigUpdated?: (userId: string, portalConfig: PortalConfig) => void
}) {
  const [templates, setTemplates] = useState<V2SubscriptionTemplate[]>(() => loadV2SubscriptionTemplates())
  const [draft, setDraft] = useState<V2SubscriptionTemplate>(() => loadV2SubscriptionTemplates()[0] ?? blankV2Template())
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [applying, setApplying] = useState(false)
  const features = useMemo(() => v2PortalFeatures(), [])
  const selectedUser = profiles.find((profile) => profile.id === selectedUserId) ?? null
  const signupChoiceLines = signupChoiceForProfile(selectedUser)

  useEffect(() => {
    void loadV2Profiles(onProfiles, onProfilesError)
  }, [onProfiles, onProfilesError])

  function viewUser(userId: string | null) {
    setSelectedUserId(userId)
    setError("")
    if (!userId) return
    const user = profiles.find((profile) => profile.id === userId)
    if (!user) return
    const stamp = user.portal_config?.v2_subscription
    const saved = stamp?.templateId ? templates.find((template) => template.id === stamp.templateId) : undefined
    if (saved) {
      setDraft(saved)
      setMessage(`Showing the saved package “${saved.name}” for ${profileLabel(user)}.`)
      return
    }
    setDraft({
      id: "",
      name: stamp?.name?.trim() || `Current access — ${profileLabel(user)}`,
      priceLabel: stamp?.priceLabel ?? "",
      notes: "Loaded from this user’s portal. Save the package if you want to reuse these settings.",
      enabledFeatureIds: featureIdsFromPortalConfig(user.portal_config),
      updatedAt: "",
    })
    setMessage(stamp?.name ? `Showing ${profileLabel(user)}’s package “${stamp.name}”.` : `Showing ${profileLabel(user)}’s current access.`)
  }

  function persist(next: V2SubscriptionTemplate[]) {
    setTemplates(next)
    saveV2SubscriptionTemplates(next)
  }

  function saveDraft() {
    if (!draft.name.trim()) {
      setError("Name the package before saving it.")
      return
    }
    const next = upsertV2SubscriptionTemplate(templates, draft)
    const saved = next[0]
    persist(next)
    if (saved) setDraft(saved)
    setError("")
    setMessage("Package saved in this browser.")
  }

  function removeDraft() {
    if (!draft.id) {
      setDraft(blankV2Template())
      return
    }
    if (!window.confirm(`Delete the package “${draft.name}”? Users who already have it keep their current access.`)) return
    const next = templates.filter((template) => template.id !== draft.id)
    persist(next)
    setDraft(next[0] ?? blankV2Template())
    setMessage("Package deleted from this browser.")
  }

  async function applyDraft() {
    if (!selectedUser || !supabase) {
      setError("Select a user first.")
      return
    }
    if (!draft.name.trim()) {
      setError("Name the package before applying it.")
      return
    }
    const kept = features.filter((feature) => draft.enabledFeatureIds.includes(feature.id)).map((feature) => feature.label)
    const summary = kept.length ? kept.slice(0, 12).join(", ") + (kept.length > 12 ? "…" : "") : "nothing except the shell needed to sign in"
    const ok = window.confirm(
      `Apply “${draft.name.trim()}” to ${profileLabel(selectedUser)}?\n\nThey will keep: ${summary}.\n\nThis updates that user’s portal access in the connected database. The price is stored with the package. It does not change the Stripe charge.`,
    )
    if (!ok) return
    setApplying(true)
    setError("")
    setMessage("")
    const nextConfig = applyV2TemplateToPortalConfig(selectedUser.portal_config, draft)
    const { error: writeError } = await supabase.from("profiles").update({ portal_config: nextConfig }).eq("id", selectedUser.id)
    setApplying(false)
    if (writeError) {
      setError(writeError.message)
      return
    }
    const updated = profiles.map((profile) => (profile.id === selectedUser.id ? { ...profile, portal_config: nextConfig } : profile))
    onProfiles(updated)
    onUserPortalConfigUpdated?.(selectedUser.id, nextConfig)
    setMessage(`Applied “${nextConfig.v2_subscription?.name ?? draft.name}” to ${profileLabel(selectedUser)}.`)
  }

  function loadUserIntoDraft() {
    if (!selectedUser) return
    const stamp = selectedUser.portal_config?.v2_subscription
    setDraft({
      id: "",
      name: stamp?.name ? `${stamp.name} — ${profileLabel(selectedUser)}` : `Custom — ${profileLabel(selectedUser)}`,
      priceLabel: stamp?.priceLabel ?? "",
      notes: "Loaded from this user’s current portal. Save it if you want to reuse the settings.",
      enabledFeatureIds: featureIdsFromPortalConfig(selectedUser.portal_config),
      updatedAt: "",
    })
    setMessage("Loaded this user’s current tabs and My T options into the editor. Nothing is saved until you click Save package or Apply.")
    setError("")
  }

  const groups: V2PortalFeature["group"][] = ["Sidebar tabs", "Operations modules", "My T options"]

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <h2 style={{ color: theme.text, margin: "0 0 6px", fontSize: 20 }}>Portal builder</h2>
        <p style={{ color: theme.text, opacity: 0.82, margin: 0, fontSize: 14, lineHeight: 1.5, maxWidth: 820 }}>
          Current tabs and My T options only. Legacy leads, conversations, settings, web support, and the old separate operations tabs are left out. A package remembers which of these are on, plus a price. Apply writes that access onto one user. Subscriptions still handles the card charge.
        </p>
      </div>
      {message ? <p style={{ margin: 0, color: "#166534", fontSize: 13 }}>{message}</p> : null}
      {error ? <p style={{ margin: 0, color: "#b91c1c", fontSize: 13 }}>{error}</p> : null}
      <label style={fieldLabelStyle}>
        User
        <select
          value={selectedUserId ?? ""}
          onChange={(event) => viewUser(event.target.value || null)}
          style={theme.formInput}
        >
          <option value="">Select a user</option>
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profileLabel(profile)} ({profile.role})
            </option>
          ))}
        </select>
        {profilesError ? <span style={{ color: "#b91c1c", fontWeight: 600 }}>{profilesError}</span> : null}
      </label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
        <aside style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 240px", maxWidth: 320 }}>
          <button type="button" onClick={() => { setDraft(blankV2Template()); setMessage(""); setError("") }} style={actionButtonStyle}>
            New package
          </button>
          {templates.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => { setDraft(template); setMessage(""); setError("") }}
              style={{
                ...actionButtonStyle,
                textAlign: "left",
                background: draft.id === template.id ? "rgba(249,115,22,0.15)" : "#fff",
                borderColor: draft.id === template.id ? ACCENT : theme.border,
              }}
            >
              <strong style={{ display: "block" }}>{template.name}</strong>
              <span style={{ display: "block", marginTop: 4, fontSize: 12, opacity: 0.75 }}>{template.priceLabel || "Price not set"}</span>
            </button>
          ))}
        </aside>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: "2 1 420px", minWidth: 0 }}>
          <label style={fieldLabelStyle}>
            Package name
            <input
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              placeholder="Voice and voicemail hosting"
              style={theme.formInput}
            />
          </label>
          <label style={fieldLabelStyle}>
            Price
            <input
              value={draft.priceLabel}
              onChange={(event) => setDraft({ ...draft, priceLabel: event.target.value })}
              placeholder="$29 / month"
              style={theme.formInput}
            />
          </label>
          <label style={fieldLabelStyle}>
            Notes
            <textarea
              value={draft.notes}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              rows={3}
              style={{ ...theme.formInput, resize: "vertical" }}
            />
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={saveDraft} style={primaryButtonStyle}>
              Save package
            </button>
            <button type="button" onClick={removeDraft} style={actionButtonStyle}>
              Delete package
            </button>
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 320px", display: "grid", gap: 14 }}>
              {groups.map((group) => (
                <fieldset key={group} style={{ border: `1px solid ${theme.border}`, borderRadius: 10, padding: 12, margin: 0 }}>
                  <legend style={{ fontWeight: 800, fontSize: 13, padding: "0 6px" }}>{group}</legend>
                  <div style={{ display: "grid", gap: 8 }}>
                    {features
                      .filter((feature) => feature.group === group)
                      .map((feature) => (
                        <label key={feature.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.35 }}>
                          <input
                            type="checkbox"
                            checked={draft.enabledFeatureIds.includes(feature.id)}
                            onChange={() => setDraft({ ...draft, enabledFeatureIds: toggleV2Feature(draft.enabledFeatureIds, feature.id) })}
                          />
                          <span>{feature.label}</span>
                        </label>
                      ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <aside style={{ flex: "0 1 300px", border: `1px solid ${theme.border}`, borderRadius: 10, padding: 12, background: "#fff" }}>
              <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Chosen at signup</h3>
              {selectedUser ? (
                signupChoiceLines.length ? (
                  <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: 13, lineHeight: 1.4 }}>
                    {signupChoiceLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>
                    No signup menu selection is stored for this user. The checkboxes are the access currently on the account.
                  </p>
                )
              ) : (
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>Select a user to see the options they chose on the signup menu.</p>
              )}
            </aside>
          </div>
          <div style={{ border: `1px solid ${theme.border}`, borderRadius: 10, padding: 12, background: "#fff" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Apply to a user</h3>
            <UserPicker
              profiles={profiles}
              profilesError={profilesError}
              selectedId={selectedUserId}
              onSelect={viewUser}
              hint="Applying replaces this user’s tab and My T access with the checkboxes above. Other portal settings, such as custom labels, stay."
            />
            {selectedUser?.portal_config?.v2_subscription ? (
              <p style={{ margin: "10px 0 0", fontSize: 13 }}>
                Current package: <strong>{selectedUser.portal_config.v2_subscription.name}</strong>
                {selectedUser.portal_config.v2_subscription.priceLabel
                  ? ` · ${selectedUser.portal_config.v2_subscription.priceLabel}`
                  : ""}
              </p>
            ) : selectedUser ? (
              <p style={{ margin: "10px 0 0", fontSize: 13, opacity: 0.8 }}>No V2 package on this user yet.</p>
            ) : null}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              <button type="button" onClick={loadUserIntoDraft} disabled={!selectedUser} style={actionButtonStyle}>
                Load this user’s access
              </button>
              <button type="button" onClick={() => void applyDraft()} disabled={!selectedUser || applying} style={primaryButtonStyle}>
                {applying ? "Applying…" : "Apply package"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function UserPicker({
  profiles,
  profilesError,
  selectedId,
  onSelect,
  hint,
}: {
  profiles: V2Profile[]
  profilesError: string
  selectedId: string | null
  onSelect: (id: string | null) => void
  hint: string
}) {
  const [query, setQuery] = useState("")
  const filtered = profiles.filter((profile) => {
    const hay = `${profile.display_name ?? ""} ${profile.email ?? ""} ${profile.role} ${profile.id}`.toLowerCase()
    return hay.includes(query.trim().toLowerCase())
  })
  return (
    <div>
      <p style={{ margin: "0 0 8px", fontSize: 13, opacity: 0.8 }}>{hint}</p>
      {profilesError ? <p style={{ margin: "0 0 8px", color: "#b91c1c", fontSize: 13 }}>{profilesError}</p> : null}
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search name, email, or role"
        style={{ ...theme.formInput, marginBottom: 8 }}
      />
      <select
        value={selectedId ?? ""}
        onChange={(event) => onSelect(event.target.value || null)}
        size={Math.min(8, Math.max(filtered.length, 2))}
        style={{ ...theme.formInput, height: "auto" }}
      >
        <option value="">Select a user</option>
        {filtered.map((profile) => (
          <option key={profile.id} value={profile.id}>
            {profileLabel(profile)} ({profile.role})
          </option>
        ))}
      </select>
    </div>
  )
}

function signupChoiceForProfile(profile: V2Profile | null): string[] {
  if (!profile) return []
  const extras = profile.signup_extras
  const offer = parseSignupOffer(extras?.signup_offer_json)
  const lines = offer ? signupOfferLines(offer) : []
  if (offer) lines.push(`Monthly total on the signup menu: $${signupOfferMonthlyUsd(offer).toFixed(2)}`)
  const legacyRaw =
    (typeof extras?.product_package === "string" ? extras.product_package : "") ||
    (typeof profile.metadata?.product_package === "string" ? profile.metadata.product_package : "")
  const legacy = labelForProductPackageId(legacyRaw)
  if (legacy) lines.push(`Existing full package on the account: ${legacy}`)
  return lines
}

async function loadV2Profiles(onProfiles: (rows: V2Profile[]) => void, onError: (message: string) => void) {
  if (!supabase) {
    onError("Supabase is not configured in this build.")
    return
  }
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, display_name, portal_config, signup_extras, metadata")
    .order("display_name", { ascending: true })
  if (error) {
    onError(error.message)
    return
  }
  const { data: listData } = await supabase.from("admin_users_list").select("id, email")
  const emailById = new Map((listData ?? []).map((row: { id: string; email?: string | null }) => [row.id, row.email ?? null]))
  const rows = (data ?? []).map((row) => {
    const profile = row as {
      id: string
      role: string
      display_name: string | null
      portal_config: PortalConfig | null
      signup_extras: Record<string, unknown> | null
      metadata: Record<string, unknown> | null
    }
    return {
      id: profile.id,
      role: profile.role,
      display_name: profile.display_name,
      email: emailById.get(profile.id) ?? null,
      portal_config: profile.portal_config,
      signup_extras: profile.signup_extras && typeof profile.signup_extras === "object" ? profile.signup_extras : null,
      metadata: profile.metadata && typeof profile.metadata === "object" ? profile.metadata : null,
    }
  })
  onError("")
  onProfiles(rows)
}

const fieldLabelStyle: CSSProperties = { display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }
const actionButtonStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: theme.text,
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
}
const primaryButtonStyle: CSSProperties = {
  ...actionButtonStyle,
  border: "none",
  background: theme.primary,
  color: "#fff",
}
