import type { CSSProperties, ReactNode } from "react"
import {
  SIGNUP_OFFER_PRICES,
  signupOfferMonthlyUsd,
  type SignupOfferSelection,
} from "../../../lib/signupOfferCatalog"
import { theme } from "../../../styles/theme"

type Props = {
  value: SignupOfferSelection
  onChange: (next: SignupOfferSelection) => void
  onContinue?: () => void
  continueLabel?: string
}

export default function SignupOfferMenu({ value, onChange, onContinue, continueLabel }: Props) {
  const monthly = signupOfferMonthlyUsd(value)
  const set = (patch: Partial<SignupOfferSelection>) => onChange({ ...value, ...patch })

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <OfferBlock
        title="CRM"
        detail="No phone and no email hosting. Purchase 2 or more seats to access team management tools."
      >
        <Choice
          pressed={value.crm === "none"}
          onClick={() => set({ crm: "none" })}
          label="No CRM"
          price="Included with other choices"
        />
        <Choice
          pressed={value.crm === "lite"}
          onClick={() => set({ crm: "lite", crmUsers: Math.max(1, value.crmUsers) })}
          label="CRM Lite"
          price={`$${SIGNUP_OFFER_PRICES.crmLite.toFixed(2)} per user / month`}
          detail="Estimates, calendar and scheduling, invoices."
        />
        <Choice
          pressed={value.crm === "pro"}
          onClick={() => set({ crm: "pro", crmUsers: Math.max(1, value.crmUsers) })}
          label="CRM Pro"
          price={`$${SIGNUP_OFFER_PRICES.crmPro.toFixed(2)} per user / month`}
          detail="Estimates, calendar and scheduling, invoices, Advanced Customer Management tools, receipts, implement 3rd Party Payment Processing, and send documents directly to your customers from a tradesman-us.com email."
        />
        {value.crm !== "none" ? (
          <Count
            label="CRM users"
            value={value.crmUsers}
            min={1}
            onChange={(crmUsers) => set({ crmUsers })}
          />
        ) : null}
      </OfferBlock>

      <OfferBlock
        title="Office Management"
        detail="Includes all CRM Pro tools, in addition to workflow assignments, organization chart, reporting, work orders, purchase orders, and inventory. No phone and no email hosting."
      >
        <Choice
          pressed={!value.company}
          onClick={() => set({ company: false })}
          label="Not included"
          price=""
        />
        <Choice
          pressed={value.company}
          onClick={() => set({ company: true, companyUsers: Math.max(1, value.companyUsers) })}
          label="Office Management"
          price={`$${SIGNUP_OFFER_PRICES.companyFirst.toFixed(2)} first user, then $${SIGNUP_OFFER_PRICES.companyExtra.toFixed(2)} each`}
        />
        {value.company ? (
          <Count
            label="Office Management users"
            value={value.companyUsers}
            min={1}
            onChange={(companyUsers) => set({ companyUsers })}
          />
        ) : null}
      </OfferBlock>

      <OfferBlock
        title="Voice hosting"
        detail="Bypass CRM and Office Management with a simple phone number and voicemail box, or add a number to your selected option. 1,000 minutes per month. SMS is not included."
      >
        <Choice
          pressed={!value.voice}
          onClick={() => set({ voice: false, texting: false, autoAttendant: false, extraVoiceUsers: 0 })}
          label="No voice"
          price=""
        />
        <Choice
          pressed={value.voice}
          onClick={() => set({ voice: true })}
          label="Voice hosting"
          price={`$${SIGNUP_OFFER_PRICES.voice.toFixed(2)} / month`}
        />
        {value.voice ? (
          <>
            <label style={checkStyle}>
              <input type="checkbox" checked={value.texting} onChange={(event) => set({ texting: event.target.checked })} />
              Text messaging · ${SIGNUP_OFFER_PRICES.texting.toFixed(2)} / month · 500 messages
            </label>
            <label style={checkStyle}>
              <input
                type="checkbox"
                checked={value.autoAttendant}
                onChange={(event) => set({ autoAttendant: event.target.checked })}
              />
              Auto attendant with advanced spam filtering · ${SIGNUP_OFFER_PRICES.autoAttendant.toFixed(2)} / month
            </label>
            <Count
              label="Additional voice users"
              value={value.extraVoiceUsers}
              min={0}
              onChange={(extraVoiceUsers) => set({ extraVoiceUsers })}
              hint={`$${SIGNUP_OFFER_PRICES.extraVoiceUser.toFixed(2)} each, voice and voicemail. Needs team management, which turns on when the account has more than one user.`}
            />
          </>
        ) : null}
      </OfferBlock>

      <OfferBlock
        title="Email and website"
        detail="Bring your domain name over to us, and get your own email with domain and/or website hosted through our system."
      >
        <Count
          label="Email addresses"
          value={value.emailAddresses}
          min={0}
          onChange={(emailAddresses) => set({ emailAddresses })}
          hint={`$${SIGNUP_OFFER_PRICES.email.toFixed(2)} each per month`}
        />
        <label style={checkStyle}>
          <input type="checkbox" checked={value.website} onChange={(event) => set({ website: event.target.checked })} />
          Website hosting · ${SIGNUP_OFFER_PRICES.website.toFixed(2)} / month
        </label>
      </OfferBlock>

      <div style={totalStyle}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.75 }}>Monthly total before taxes and usage</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>${monthly.toFixed(2)}</div>
        </div>
        {onContinue ? (
          <button type="button" onClick={onContinue} style={continueStyle}>
            {continueLabel ?? "Continue to signup"}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function OfferBlock({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <section style={blockStyle}>
      <h3 style={{ margin: 0, fontSize: 18 }}>{title}</h3>
      <p style={{ margin: "6px 0 12px", fontSize: 13, lineHeight: 1.45, opacity: 0.8 }}>{detail}</p>
      <div style={{ display: "grid", gap: 8 }}>{children}</div>
    </section>
  )
}

function Choice({
  pressed,
  onClick,
  label,
  price,
  detail,
}: {
  pressed: boolean
  onClick: () => void
  label: string
  price: string
  detail?: string
}) {
  return (
    <button type="button" onClick={onClick} style={{ ...choiceStyle, borderColor: pressed ? theme.primary : theme.border, background: pressed ? "rgba(249,115,22,0.12)" : "#fff" }}>
      <strong>{label}</strong>
      {price ? <span style={{ display: "block", marginTop: 2, fontSize: 13 }}>{price}</span> : null}
      {detail ? <span style={{ display: "block", marginTop: 4, fontSize: 12, fontWeight: 500, opacity: 0.8 }}>{detail}</span> : null}
    </button>
  )
}

function Count({
  label,
  value,
  min,
  onChange,
  hint,
}: {
  label: string
  value: number
  min: number
  onChange: (next: number) => void
  hint?: string
}) {
  return (
    <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 700 }}>
      {label}
      <input
        type="number"
        min={min}
        max={50}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ ...theme.formInput, maxWidth: 120 }}
      />
      {hint ? <span style={{ fontWeight: 500, opacity: 0.75 }}>{hint}</span> : null}
    </label>
  )
}

const blockStyle: CSSProperties = {
  padding: 16,
  borderRadius: 12,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: theme.text,
}

const choiceStyle: CSSProperties = {
  textAlign: "left",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid",
  cursor: "pointer",
  color: theme.text,
  font: "inherit",
}

const checkStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "flex-start",
  fontSize: 14,
  fontWeight: 650,
}

const totalStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
  flexWrap: "wrap",
  padding: 16,
  borderRadius: 12,
  background: "#0f172a",
  color: "#f8fafc",
}

const continueStyle: CSSProperties = {
  padding: "12px 16px",
  borderRadius: 10,
  border: "none",
  background: theme.primary,
  color: "#fff",
  fontWeight: 800,
  cursor: "pointer",
}
