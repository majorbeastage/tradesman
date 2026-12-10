import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "../lib/supabase"
import { theme } from "../styles/theme"
import {
  customEmailAddress,
  normalizeCustomEmailDomain,
  validateCustomEmailDomainShape,
} from "../lib/customEmailDomain"
import { normalizePlatformEmailSlug } from "../lib/platformEmailSlug"
import { useLocale } from "../i18n/LocaleContext"

type Props = {
  profileUserId: string
}

type DomainRow = {
  id: string
  domain: string
  status: string
  verification_token?: string
  verified_at?: string | null
}

type CustomRouteRow = {
  id: string
  local_part: string
  domain: string
}

type DnsRecordRow = {
  purpose: string
  host: string
  type: string
  value: string
  priority?: number | null
  status?: string | null
}

type DnsPayload = {
  dnsRecords?: DnsRecordRow[]
  mxPresent?: boolean
  dnsHostLabel?: string | null
  mailRecordsReady?: boolean
  resendError?: string | null
  canManageDns?: boolean
  suggestedLocalPart?: string
  ownershipVerified?: boolean
  mailVerified?: boolean
}

const inputStyle = { ...theme.formInput, width: "100%" }
const thHint = { display: "block", fontWeight: 400, color: "#64748b", fontSize: 10, lineHeight: 1.35, marginTop: 2 }

export function CustomEmailDomainPanel({ profileUserId }: Props) {
  const { t } = useLocale()
  const [loading, setLoading] = useState(true)
  const [domainInput, setDomainInput] = useState("")
  const [localPart, setLocalPart] = useState("hello")
  const [domainRow, setDomainRow] = useState<DomainRow | null>(null)
  const [customRoute, setCustomRoute] = useState<CustomRouteRow | null>(null)
  const [dnsRecords, setDnsRecords] = useState<DnsRecordRow[]>([])
  const [mxPresent, setMxPresent] = useState<boolean | null>(null)
  const [dnsHostLabel, setDnsHostLabel] = useState<string | null>(null)
  const [mailRecordsReady, setMailRecordsReady] = useState(false)
  const [ownershipVerified, setOwnershipVerified] = useState(false)
  const [mailVerified, setMailVerified] = useState(false)
  const [canManageDns, setCanManageDns] = useState(true)
  const [resendError, setResendError] = useState("")
  const [registering, setRegistering] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const normalizedDomain = useMemo(() => normalizeCustomEmailDomain(domainInput), [domainInput])
  const domainIssue = domainInput.trim() ? validateCustomEmailDomainShape(domainInput) : null
  const normalizedLocal = useMemo(() => normalizePlatformEmailSlug(localPart), [localPart])
  const previewAddress =
    normalizedDomain && normalizedLocal ? customEmailAddress(normalizedLocal, normalizedDomain) : ""
  const isVerified = domainRow?.status === "verified"
  const setupComplete = isVerified || (ownershipVerified && mailVerified)
  const txtToken = domainRow?.verification_token ?? ""
  const allRows = useMemo((): DnsRecordRow[] => {
    if (dnsRecords.length > 0) return dnsRecords
    if (txtToken) {
      return [{ purpose: "Prove you own the domain", host: "_tradesman-verify", type: "TXT", value: txtToken }]
    }
    return []
  }, [dnsRecords, txtToken])
  const ownershipRows = allRows.filter((row) => row.host === "_tradesman-verify")
  const mailRows = allRows.filter((row) => row.host !== "_tradesman-verify")

  const applyDnsPayload = useCallback((json: DnsPayload) => {
    setDnsRecords(Array.isArray(json.dnsRecords) ? json.dnsRecords : [])
    setMxPresent(typeof json.mxPresent === "boolean" ? json.mxPresent : null)
    setDnsHostLabel(typeof json.dnsHostLabel === "string" && json.dnsHostLabel.trim() ? json.dnsHostLabel.trim() : null)
    setMailRecordsReady(json.mailRecordsReady === true)
    if (typeof json.ownershipVerified === "boolean") setOwnershipVerified(json.ownershipVerified)
    if (typeof json.mailVerified === "boolean") setMailVerified(json.mailVerified)
    if (typeof json.canManageDns === "boolean") setCanManageDns(json.canManageDns)
    setResendError(typeof json.resendError === "string" && json.resendError.trim() ? json.resendError.trim() : "")
  }, [])

  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const session = await supabase?.auth.getSession()
    const token = session?.data.session?.access_token
    if (!token) throw new Error("Not signed in")
    return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
  }, [])

  const loadStatus = useCallback(async () => {
    if (!supabase || !profileUserId) return
    setLoading(true)
    setError("")
    try {
      const headers = await authHeaders()
      const res = await fetch(
        `/api/platform-tools?__route=platform-email-domain-status&accountId=${encodeURIComponent(profileUserId)}`,
        { headers },
      )
      const json = (await res.json()) as DnsPayload & {
        error?: string
        domains?: DomainRow[]
        customRoutes?: CustomRouteRow[]
        suggestedLocalPart?: string
      }
      if (!res.ok) throw new Error(json.error || "Failed to load custom domain status")
      const domains = json.domains ?? []
      const routes = json.customRoutes ?? []
      const latest = domains[0] ?? null
      setDomainRow(latest)
      if (latest?.domain) setDomainInput(latest.domain)
      const route = routes[0] ?? null
      setCustomRoute(route)
      if (route?.local_part) setLocalPart(route.local_part)
      applyDnsPayload(json)
      if (!route?.local_part && typeof json.suggestedLocalPart === "string" && json.suggestedLocalPart.trim()) {
        setLocalPart(json.suggestedLocalPart.trim())
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [applyDnsPayload, authHeaders, profileUserId])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  async function handleRegister() {
    setRegistering(true)
    setMessage("")
    setError("")
    try {
      const headers = await authHeaders()
      const res = await fetch("/api/platform-tools?__route=platform-email-domain-register", {
        method: "POST",
        headers,
        body: JSON.stringify({ domain: normalizedDomain, accountId: profileUserId }),
      })
      const json = (await res.json()) as DomainRow &
        DnsPayload & {
          error?: string
          txt_value?: string
        }
      if (!res.ok) throw new Error(json.error || "Register failed")
      setDomainRow({
        id: String(json.id ?? ""),
        domain: normalizedDomain,
        status: String(json.status ?? "pending"),
        verification_token: String(json.verification_token ?? json.txt_value ?? ""),
      })
      applyDnsPayload(json)
      setMessage(t("account.tradesmanEmail.custom.registered"))
    } catch (e) {
      const raw = e instanceof Error ? e.message : String(e)
      setError(/not authorized/i.test(raw) ? t("account.tradesmanEmail.custom.err.notAuthorized") : raw)
    } finally {
      setRegistering(false)
    }
  }

  async function handleVerify(step: 1 | 2) {
    setVerifying(true)
    setMessage("")
    setError("")
    try {
      const headers = await authHeaders()
      const res = await fetch("/api/platform-tools?__route=platform-email-domain-verify", {
        method: "POST",
        headers,
        body: JSON.stringify({ domain: domainRow?.domain || normalizedDomain, accountId: profileUserId, step }),
      })
      const json = (await res.json()) as DnsPayload & {
        error?: string
        hint?: string
        verified?: boolean
      }
      applyDnsPayload(json)
      if (!res.ok) throw new Error(json.error || json.hint || "Verification failed")
      if (json.verified) {
        setDomainRow((prev) => (prev ? { ...prev, status: "verified" } : prev))
      }
      setMessage(
        step === 1 ? t("account.tradesmanEmail.custom.step1Ok") : t("account.tradesmanEmail.custom.step2Ok"),
      )
      await loadStatus()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setVerifying(false)
    }
  }

  async function handleClaim() {
    setClaiming(true)
    setMessage("")
    setError("")
    try {
      const headers = await authHeaders()
      const res = await fetch("/api/platform-tools?__route=platform-email-domain-claim", {
        method: "POST",
        headers,
        body: JSON.stringify({
          domain: domainRow?.domain || normalizedDomain,
          localPart: normalizedLocal,
          preferForOutbound: true,
          accountId: profileUserId,
        }),
      })
      const json = (await res.json()) as CustomRouteRow & { error?: string; public_address?: string }
      if (!res.ok) throw new Error(json.error || "Claim failed")
      setCustomRoute({
        id: String(json.id ?? ""),
        local_part: normalizedLocal,
        domain: domainRow?.domain || normalizedDomain,
      })
      setMessage(t("account.tradesmanEmail.custom.claimed"))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setClaiming(false)
    }
  }

  async function handleRemove() {
    const domain = domainRow?.domain || normalizedDomain
    if (!domain) return
    if (!window.confirm(t("account.tradesmanEmail.custom.removeConfirm"))) return
    setRemoving(true)
    setMessage("")
    setError("")
    try {
      const headers = await authHeaders()
      const res = await fetch("/api/platform-tools?__route=platform-email-domain-remove", {
        method: "POST",
        headers,
        body: JSON.stringify({ domain, accountId: profileUserId }),
      })
      const json = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(json.error || "Remove failed")
      setDomainRow(null)
      setCustomRoute(null)
      setDnsRecords([])
      setMxPresent(null)
      setMailRecordsReady(false)
      setOwnershipVerified(false)
      setMailVerified(false)
      setResendError("")
      setMessage(t("account.tradesmanEmail.custom.removed"))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setRemoving(false)
    }
  }

  if (loading) {
    return <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>{t("common.loading")}</p>
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {canManageDns ? (
      <label style={{ display: "grid", gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: theme.text }}>{t("account.tradesmanEmail.custom.domainLabel")}</span>
        <input
          type="text"
          value={domainInput}
          onChange={(e) => setDomainInput(e.target.value)}
          placeholder="sole.systems"
          disabled={setupComplete}
          style={inputStyle}
        />
        <span style={{ fontSize: 11, color: "#64748b", lineHeight: 1.45 }}>{t("account.tradesmanEmail.custom.intro")}</span>
        {domainIssue === "platform_domain" ? (
          <span style={{ fontSize: 11, color: "#b91c1c" }}>{t("account.tradesmanEmail.custom.err.platformDomain")}</span>
        ) : domainIssue ? (
          <span style={{ fontSize: 11, color: "#b91c1c" }}>{t("account.tradesmanEmail.custom.err.invalid")}</span>
        ) : null}
      </label>
      ) : (
        <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.45 }}>
          {setupComplete
            ? t("account.tradesmanEmail.custom.memberIntro").replace("{domain}", domainRow?.domain || "")
            : t("account.tradesmanEmail.custom.memberWaiting")}
        </p>
      )}

      {canManageDns && !setupComplete && !domainRow?.domain ? (
        <button
          type="button"
          onClick={() => void handleRegister()}
          disabled={registering || !!domainIssue || !normalizedDomain}
          style={{
            padding: "10px 18px",
            borderRadius: 8,
            border: "none",
            background: theme.primary,
            color: "#fff",
            fontWeight: 700,
            fontSize: 13,
            cursor: registering ? "wait" : "pointer",
            justifySelf: "start",
            opacity: registering || domainIssue || !normalizedDomain ? 0.6 : 1,
          }}
        >
          {registering ? t("common.saving") : t("account.tradesmanEmail.custom.register")}
        </button>
      ) : null}

      {canManageDns && (allRows.length > 0 || txtToken) ? (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontSize: 12, color: "#334155", fontWeight: 700 }}>
            {t("account.tradesmanEmail.custom.dnsStepsTitle")}
          </div>
          <p style={{ margin: 0, fontSize: 11, color: "#475569", lineHeight: 1.5 }}>
            {(dnsHostLabel
              ? t("account.tradesmanEmail.custom.dnsStep1At")
              : t("account.tradesmanEmail.custom.dnsStep1")
            ).replace("{host}", dnsHostLabel || t("account.tradesmanEmail.custom.dnsHostFallback"))}
          </p>
          {resendError ? (
            <p style={{ margin: 0, fontSize: 11, color: "#b91c1c", lineHeight: 1.45 }}>
              {t("account.tradesmanEmail.custom.resendFailed")}: {resendError}
            </p>
          ) : null}

          <DnsStepCard
            title={t("account.tradesmanEmail.custom.step1Title")}
            body={t("account.tradesmanEmail.custom.step1Body")}
            verified={ownershipVerified || isVerified}
            t={t}
          >
            <DnsRecordsTable rows={ownershipRows} t={t} />
            {!ownershipVerified && !isVerified ? (
              <CheckStepButton
                label={t("account.tradesmanEmail.custom.checkStep1")}
                busy={verifying}
                busyLabel={t("account.tradesmanEmail.custom.verifying")}
                onClick={() => void handleVerify(1)}
              />
            ) : null}
          </DnsStepCard>

          <DnsStepCard
            title={t("account.tradesmanEmail.custom.step2Title")}
            body={
              ownershipVerified || isVerified
                ? t("account.tradesmanEmail.custom.step2Body")
                : t("account.tradesmanEmail.custom.step2Locked")
            }
            verified={mailVerified}
            t={t}
          >
            {!mailRecordsReady ? (
              <p style={{ margin: "0 0 8px", fontSize: 11, color: "#9a3412" }}>
                {t("account.tradesmanEmail.custom.dnsBuilding")}
              </p>
            ) : null}
            {mxPresent === false ? (
              <p style={{ margin: "0 0 8px", fontSize: 11, color: "#0f766e" }}>{t("account.tradesmanEmail.custom.dnsNoMx")}</p>
            ) : mxPresent === true ? (
              <p style={{ margin: "0 0 8px", fontSize: 11, color: "#9a3412" }}>{t("account.tradesmanEmail.custom.dnsHasMx")}</p>
            ) : null}
            <DnsRecordsTable rows={mailRows} t={t} />
            {(ownershipVerified || isVerified) && !mailVerified ? (
              <CheckStepButton
                label={t("account.tradesmanEmail.custom.checkStep2")}
                busy={verifying}
                busyLabel={t("account.tradesmanEmail.custom.verifying")}
                onClick={() => void handleVerify(2)}
              />
            ) : null}
          </DnsStepCard>
        </div>
      ) : null}

      {setupComplete ? (
        <div style={{ display: "grid", gap: 10 }}>
          <span style={{ fontSize: 12, color: "#0f766e", fontWeight: 600 }}>
            {t("account.tradesmanEmail.custom.verifiedBadge")}: {domainRow?.domain}
          </span>
          <label style={{ display: "grid", gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: theme.text }}>{t("account.tradesmanEmail.custom.localLabel")}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <input
                type="text"
                value={localPart}
                onChange={(e) => setLocalPart(e.target.value)}
                placeholder="joe"
                autoComplete="off"
                spellCheck={false}
                style={{ ...inputStyle, maxWidth: 180 }}
              />
              <span style={{ fontSize: 13, color: "#475569", fontWeight: 600 }}>@{domainRow?.domain}</span>
            </div>
            <span style={{ fontSize: 11, color: "#64748b", lineHeight: 1.45 }}>
              {t("account.tradesmanEmail.custom.localHint")}
            </span>
            {previewAddress ? (
              <span style={{ fontSize: 11, color: "#0f766e" }}>
                {t("account.tradesmanEmail.custom.preview")}: <code>{previewAddress}</code>
              </span>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => void handleClaim()}
            disabled={claiming || !normalizedLocal}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: "none",
              background: theme.primary,
              color: "#fff",
              fontWeight: 700,
              fontSize: 13,
              cursor: claiming ? "wait" : "pointer",
              justifySelf: "start",
            }}
          >
            {claiming ? t("common.saving") : customRoute ? t("account.tradesmanEmail.custom.update") : t("account.tradesmanEmail.custom.claim")}
          </button>
          {customRoute ? (
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {t("account.tradesmanEmail.custom.active")}:{" "}
              <strong>{customEmailAddress(customRoute.local_part, customRoute.domain)}</strong>
            </span>
          ) : null}
        </div>
      ) : null}

      {canManageDns && domainRow?.domain ? (
        <button
          type="button"
          onClick={() => void handleRemove()}
          disabled={removing}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid #fecaca",
            background: "transparent",
            color: "#b91c1c",
            fontWeight: 700,
            fontSize: 12,
            cursor: removing ? "wait" : "pointer",
            justifySelf: "start",
          }}
        >
          {removing ? t("common.saving") : t("account.tradesmanEmail.custom.remove")}
        </button>
      ) : null}

      {message ? <p style={{ margin: 0, fontSize: 12, color: "#0f766e", fontWeight: 600 }}>{message}</p> : null}
      {error ? <p style={{ margin: 0, fontSize: 12, color: "#b91c1c" }}>{error}</p> : null}
    </div>
  )
}

function DnsStepCard({
  title,
  body,
  verified,
  t,
  children,
}: {
  title: string
  body: string
  verified: boolean
  t: (key: string) => string
  children: ReactNode
}) {
  return (
    <div
      style={{
        fontSize: 12,
        color: "#475569",
        lineHeight: 1.5,
        padding: 12,
        background: "#f8fafc",
        borderRadius: 8,
        border: `1px solid ${verified ? "#99f6e4" : "#e2e8f0"}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
        <div style={{ fontWeight: 700, color: "#334155" }}>{title}</div>
        <span
          style={{
            flexShrink: 0,
            fontSize: 11,
            fontWeight: 800,
            padding: "3px 8px",
            borderRadius: 999,
            background: verified ? "#ccfbf1" : "#fef3c7",
            color: verified ? "#0f766e" : "#92400e",
          }}
        >
          {verified ? `✓ ${t("account.tradesmanEmail.custom.badgeVerified")}` : t("account.tradesmanEmail.custom.badgeNotVerified")}
        </span>
      </div>
      <p style={{ margin: "0 0 10px", fontSize: 11, color: "#475569", lineHeight: 1.5 }}>{body}</p>
      {children}
    </div>
  )
}

function CheckStepButton({
  label,
  busy,
  busyLabel,
  onClick,
}: {
  label: string
  busy: boolean
  busyLabel: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      style={{
        marginTop: 10,
        padding: "8px 14px",
        borderRadius: 8,
        border: "none",
        background: theme.primary,
        color: "#fff",
        fontWeight: 700,
        fontSize: 12,
        cursor: busy ? "wait" : "pointer",
      }}
    >
      {busy ? busyLabel : label}
    </button>
  )
}

function DnsRecordsTable({ rows, t }: { rows: DnsRecordRow[]; t: (key: string) => string }) {
  if (rows.length === 0) return null
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "4px 6px", verticalAlign: "top" }}>
              {t("account.tradesmanEmail.custom.dnsColPurpose")}
            </th>
            <th style={{ textAlign: "left", padding: "4px 6px", verticalAlign: "top" }}>
              {t("account.tradesmanEmail.custom.dnsColType")}
              <span style={thHint}>{t("account.tradesmanEmail.custom.dnsColTypeHint")}</span>
            </th>
            <th style={{ textAlign: "left", padding: "4px 6px", verticalAlign: "top" }}>
              {t("account.tradesmanEmail.custom.dnsColHost")}
              <span style={thHint}>{t("account.tradesmanEmail.custom.dnsColHostHint")}</span>
            </th>
            <th style={{ textAlign: "left", padding: "4px 6px", verticalAlign: "top" }}>
              {t("account.tradesmanEmail.custom.dnsColValue")}
              <span style={thHint}>{t("account.tradesmanEmail.custom.dnsColValueHint")}</span>
            </th>
            <th style={{ textAlign: "left", padding: "4px 6px", verticalAlign: "top" }}>
              {t("account.tradesmanEmail.custom.dnsColPriority")}
              <span style={thHint}>{t("account.tradesmanEmail.custom.dnsColPriorityHint")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={`${row.type}-${row.host}-${i}`}>
              <td style={{ padding: "4px 6px", whiteSpace: "nowrap" }}>{row.purpose}</td>
              <td style={{ padding: "4px 6px" }}>{row.type}</td>
              <td style={{ padding: "4px 6px" }}>
                <code>{row.host}</code>
              </td>
              <td style={{ padding: "4px 6px", wordBreak: "break-all" }}>
                <code>{row.value}</code>
              </td>
              <td style={{ padding: "4px 6px", whiteSpace: "nowrap", fontWeight: row.priority != null ? 700 : 400 }}>
                {row.priority != null ? row.priority : t("account.tradesmanEmail.custom.dnsPriorityBlank")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
