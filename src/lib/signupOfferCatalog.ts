/** Simplified signup menu. Stored on the account. It does not replace an existing package charge. */

export const SIGNUP_OFFER_STORAGE_KEY = "tradesman_signup_offer"

export type CrmChoice = "none" | "lite" | "pro"

export type SignupOfferSelection = {
  crm: CrmChoice
  crmUsers: number
  company: boolean
  companyUsers: number
  voice: boolean
  texting: boolean
  autoAttendant: boolean
  extraVoiceUsers: number
  emailAddresses: number
  website: boolean
}

export const EMPTY_SIGNUP_OFFER: SignupOfferSelection = {
  crm: "none",
  crmUsers: 1,
  company: false,
  companyUsers: 1,
  voice: false,
  texting: false,
  autoAttendant: false,
  extraVoiceUsers: 0,
  emailAddresses: 0,
  website: false,
}

export const SIGNUP_OFFER_PRICES = {
  crmLite: 12.99,
  crmPro: 19.99,
  companyFirst: 49.99,
  companyExtra: 19.99,
  voice: 39.99,
  texting: 10,
  autoAttendant: 10,
  extraVoiceUser: 29.99,
  email: 10,
  website: 15,
} as const

function count(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.floor(value)))
}

export function normalizeSignupOffer(value: Partial<SignupOfferSelection> | null | undefined): SignupOfferSelection {
  const crm: CrmChoice = value?.crm === "lite" || value?.crm === "pro" ? value.crm : "none"
  const voice = value?.voice === true
  const company = value?.company === true
  return {
    crm,
    crmUsers: crm === "none" ? 1 : count(value?.crmUsers ?? 1, 1, 50),
    company,
    companyUsers: company ? count(value?.companyUsers ?? 1, 1, 50) : 1,
    voice,
    texting: voice && value?.texting === true,
    autoAttendant: voice && value?.autoAttendant === true,
    extraVoiceUsers: voice ? count(value?.extraVoiceUsers ?? 0, 0, 50) : 0,
    emailAddresses: count(value?.emailAddresses ?? 0, 0, 50),
    website: value?.website === true,
  }
}

export function signupOfferMonthlyUsd(offer: SignupOfferSelection): number {
  const next = normalizeSignupOffer(offer)
  let total = 0
  if (!next.company && next.crm === "lite") total += SIGNUP_OFFER_PRICES.crmLite * next.crmUsers
  if (!next.company && next.crm === "pro") total += SIGNUP_OFFER_PRICES.crmPro * next.crmUsers
  if (next.company) total += SIGNUP_OFFER_PRICES.companyFirst + SIGNUP_OFFER_PRICES.companyExtra * (next.companyUsers - 1)
  if (next.voice) {
    total += SIGNUP_OFFER_PRICES.voice
    if (next.texting) total += SIGNUP_OFFER_PRICES.texting
    if (next.autoAttendant) total += SIGNUP_OFFER_PRICES.autoAttendant
    total += SIGNUP_OFFER_PRICES.extraVoiceUser * next.extraVoiceUsers
  }
  total += SIGNUP_OFFER_PRICES.email * next.emailAddresses
  if (next.website) total += SIGNUP_OFFER_PRICES.website
  return Math.round(total * 100) / 100
}

export function signupOfferHasSelection(offer: SignupOfferSelection): boolean {
  const next = normalizeSignupOffer(offer)
  return next.crm !== "none" || next.company || next.voice || next.emailAddresses > 0 || next.website
}

export function signupOfferLines(offer: SignupOfferSelection): string[] {
  const next = normalizeSignupOffer(offer)
  const lines: string[] = []
  if (!next.company && next.crm === "lite") {
    lines.push(
      `CRM Lite · ${next.crmUsers} user${next.crmUsers === 1 ? "" : "s"} · $${(SIGNUP_OFFER_PRICES.crmLite * next.crmUsers).toFixed(2)}/mo · estimates, calendar, invoices`,
    )
  }
  if (!next.company && next.crm === "pro") {
    lines.push(
      `CRM Pro · ${next.crmUsers} user${next.crmUsers === 1 ? "" : "s"} · $${(SIGNUP_OFFER_PRICES.crmPro * next.crmUsers).toFixed(2)}/mo · estimates, calendar, invoices, Advanced Customer Management tools, receipts, 3rd party payment processing, document email`,
    )
  }
  if (!next.company && next.crm !== "none" && next.crmUsers > 1) {
    lines.push("Team management tools are included with 2 or more CRM seats")
  }
  if (next.company) {
    const companyUsd = SIGNUP_OFFER_PRICES.companyFirst + SIGNUP_OFFER_PRICES.companyExtra * (next.companyUsers - 1)
    lines.push(
      `Office Management · ${next.companyUsers} user${next.companyUsers === 1 ? "" : "s"} · $${companyUsd.toFixed(2)}/mo · includes CRM Pro, plus workflow, organization chart, reporting, work orders, purchase orders, inventory`,
    )
    if (next.companyUsers > 1) lines.push("Team management tools are included with 2 or more Office Management seats")
  }
  if (next.voice) {
    const parts = ["phone number and voicemail", "1,000 minutes", "no SMS included"]
    if (next.texting) parts.push("texting, 500 messages")
    if (next.autoAttendant) parts.push("auto attendant with advanced spam filtering")
    let voiceUsd = SIGNUP_OFFER_PRICES.voice
    if (next.texting) voiceUsd += SIGNUP_OFFER_PRICES.texting
    if (next.autoAttendant) voiceUsd += SIGNUP_OFFER_PRICES.autoAttendant
    lines.push(`Voice hosting · $${voiceUsd.toFixed(2)}/mo · ${parts.join(", ")}`)
    if (next.extraVoiceUsers > 0) {
      lines.push(
        `${next.extraVoiceUsers} additional voice user${next.extraVoiceUsers === 1 ? "" : "s"} · $${(SIGNUP_OFFER_PRICES.extraVoiceUser * next.extraVoiceUsers).toFixed(2)}/mo · voice and voicemail`,
      )
    }
  }
  if (next.emailAddresses > 0) {
    lines.push(
      `${next.emailAddresses} email address${next.emailAddresses === 1 ? "" : "es"} · $${(SIGNUP_OFFER_PRICES.email * next.emailAddresses).toFixed(2)}/mo`,
    )
  }
  if (next.website) lines.push(`Website hosting · $${SIGNUP_OFFER_PRICES.website.toFixed(2)}/mo`)
  return lines
}

export function parseSignupOffer(raw: unknown): SignupOfferSelection | null {
  if (!raw) return null
  try {
    const value = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw
    if (!value || typeof value !== "object" || Array.isArray(value)) return null
    const offer = normalizeSignupOffer(value as Partial<SignupOfferSelection>)
    return signupOfferHasSelection(offer) ? offer : null
  } catch {
    return null
  }
}

/** Voice hosting without CRM or Office Management. Email and website can still be on. */
export function signupOfferIsVoiceOnly(offer: SignupOfferSelection): boolean {
  const next = normalizeSignupOffer(offer)
  return next.voice && next.crm === "none" && !next.company
}

export function readStoredSignupOffer(): SignupOfferSelection | null {
  if (typeof sessionStorage === "undefined") return null
  return parseSignupOffer(sessionStorage.getItem(SIGNUP_OFFER_STORAGE_KEY))
}

export function storeSignupOffer(offer: SignupOfferSelection): void {
  if (typeof sessionStorage === "undefined") return
  if (!signupOfferHasSelection(offer)) {
    sessionStorage.removeItem(SIGNUP_OFFER_STORAGE_KEY)
    return
  }
  sessionStorage.setItem(SIGNUP_OFFER_STORAGE_KEY, JSON.stringify(normalizeSignupOffer(offer)))
}
