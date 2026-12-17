import { useEffect, useState } from "react"
import { CopyrightVersionFooter } from "../../components/CopyrightVersionFooter"
import { PasswordFieldWithReveal } from "../../components/PasswordFieldWithReveal"
import { useLocale } from "../../i18n/LocaleContext"
import { theme } from "../../styles/theme"
import { supabase } from "../../lib/supabase"
import { registerAppSession } from "../../lib/appSessions"
import { TIMEZONE_OPTIONS } from "../../constants/timezones"
import { getDefaultPortalConfigForNewUser, getPortalConfigForProductPackage, getPortalConfigForVoiceOnlyUser, signupRoleForProductPackage } from "../../types/portal-builder"
import {
  DEFAULT_SIGNUP_REQUIREMENTS,
  SIGNUP_REQUIREMENTS_KEY,
  parseSignupRequirements,
  type SignupRequirementsValue,
} from "../../types/signup-requirements"
import { PRODUCT_PACKAGES, PRODUCT_PACKAGE_IDS, SIGNUP_OPEN_PRODUCT_ADVISOR_KEY, type ProductPackageId } from "../../lib/productPackages"
import {
  EMPTY_SIGNUP_OFFER,
  readStoredSignupOffer,
  signupOfferHasSelection,
  signupOfferIsVoiceOnly,
  signupOfferMonthlyUsd,
  type SignupOfferSelection,
} from "../../lib/signupOfferCatalog"
import SignupOfferMenu from "../public/pricing/SignupOfferMenu"
import { computeSignupProrationUsd } from "../../lib/subscriptionEntitlements"
import {
  applyPromoToSignupProration,
  describePromoForPackage,
  findPromoByCode,
  parseBillingPromoCodesStore,
  shouldShowSignupPromoField,
  signupPromoHint,
  validatePromoForSignup,
} from "../../lib/billingPromoCodes"
import { BILLING_PROMO_CODES_KEY, SIGNUP_PROMO_CODE_STORAGE_KEY, type BillingPromoCodesStore } from "../../types/billing-promo-codes"
import type { BillingPromoCode } from "../../types/billing-promo-codes"
import { isIosNativeApp } from "../../lib/publicSite"
import SignupProductAdvisorPanel from "../../components/SignupProductAdvisorPanel"
import SignupSupportCallout from "../../components/SignupSupportCallout"
import { PublicLegalNav } from "../public/PublicLegalNav"
import { LEGAL_LINKS } from "../../lib/legalLinks"

type Props = {
  onBack: () => void
  /** Preset from Pricing page or cold load via App sessionStorage. */
  initialProductPackage?: string | null
}

function normalizePhone(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ""
  const keepPlus = trimmed.startsWith("+")
  const digits = trimmed.replace(/\D/g, "")
  if (!digits) return ""
  return `${keepPlus ? "+" : ""}${digits}`
}

function normalizeUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ""
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function formatBusinessAddress(a: {
  address_line_1: string
  address_line_2: string
  address_city: string
  address_state: string
  address_zip: string
}): string {
  const lines = [a.address_line_1.trim(), a.address_line_2.trim()].filter(Boolean)
  const cityStateZip = [a.address_city.trim(), a.address_state.trim(), a.address_zip.trim()].filter(Boolean)
  if (cityStateZip.length) lines.push(cityStateZip.join(", "))
  return lines.join("\n")
}

const supabaseUrlEnv = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonEnv = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

type SyncProfileBody = {
  user_id: string
  email: string
  display_name: string
  website_url: string | null
  primary_phone: string | null
  best_contact_phone: string | null
  address_line_1: string | null
  address_line_2: string | null
  address_city: string | null
  address_state: string | null
  address_zip: string | null
  business_address: string | null
  timezone: string
  signup_extras?: Record<string, string | null>
  ack_terms?: boolean
  ack_privacy?: boolean
  ack_sms?: boolean
  use_ai_automation?: boolean
  ui_language?: string
  ack_billing?: boolean
  bill_day_of_month?: number
  signup_proration_usd?: number
  promo_code?: string | null
  payment_completed_at?: string | null
}

/** Saves full profile via Edge (service role). Password is never sent. */
async function trySyncSignupProfileViaEdge(body: SyncProfileBody): Promise<"success" | "not_deployed"> {
  if (!supabaseUrlEnv?.trim() || !supabaseAnonEnv?.trim()) return "not_deployed"
  const base = supabaseUrlEnv.replace(/\/$/, "")
  const fnUrl = `${base}/functions/v1/complete-signup`
  let res: Response
  try {
    res = await fetch(fnUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${supabaseAnonEnv}`,
        apikey: supabaseAnonEnv,
      },
      body: JSON.stringify(body),
    })
  } catch {
    return "not_deployed"
  }
  if (res.status === 404) return "not_deployed"
  let json: { error?: string } = {}
  try {
    json = (await res.json()) as { error?: string }
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    throw new Error(json.error || `Signup service error (${res.status})`)
  }
  return "success"
}

function req(cfg: SignupRequirementsValue, field: keyof SignupRequirementsValue["fields"]): boolean {
  return cfg.fields[field] === "required"
}

export default function SignupPage({ onBack, initialProductPackage }: Props) {
  const { t } = useLocale()
  const [signupCfg, setSignupCfg] = useState<SignupRequirementsValue>({
    ...DEFAULT_SIGNUP_REQUIREMENTS,
    fields: { ...DEFAULT_SIGNUP_REQUIREMENTS.fields },
    custom_fields: [...DEFAULT_SIGNUP_REQUIREMENTS.custom_fields],
  })
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [password2, setPassword2] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [websiteUrl, setWebsiteUrl] = useState("")
  const [primaryPhone, setPrimaryPhone] = useState("")
  const [bestContactPhone, setBestContactPhone] = useState("")
  const [addressLine1, setAddressLine1] = useState("")
  const [addressLine2, setAddressLine2] = useState("")
  const [city, setCity] = useState("")
  const [state, setState] = useState("")
  const [zip, setZip] = useState("")
  const [timezone, setTimezone] = useState("America/New_York")
  const [extras, setExtras] = useState<Record<string, string>>({})
  const [ackTerms, setAckTerms] = useState(false)
  const [ackPrivacy, setAckPrivacy] = useState(false)
  const [ackSms, setAckSms] = useState(false)
  /** User must explicitly allow or deny AI features (stored as `ai_assistant_visible` / edge `use_ai_automation`). */
  const [aiAutomationChoice, setAiAutomationChoice] = useState<"allow" | "deny" | null>(null)
  const [uiLanguage, setUiLanguage] = useState<"en" | "es">("en")
  const [productPackageChoice, setProductPackageChoice] = useState<ProductPackageId | "">("")
  const [signupOffer, setSignupOffer] = useState<SignupOfferSelection>(() => readStoredSignupOffer() ?? EMPTY_SIGNUP_OFFER)
  const [productAdvisorJson, setProductAdvisorJson] = useState<string | null>(null)
  const [advisorOpen, setAdvisorOpen] = useState(false)
  const [billDayOfMonth, setBillDayOfMonth] = useState(1)
  const [promoInput, setPromoInput] = useState("")
  const [appliedPromo, setAppliedPromo] = useState<BillingPromoCode | null>(null)
  const [promoMessage, setPromoMessage] = useState("")
  const [promoError, setPromoError] = useState("")
  const [promoStore, setPromoStore] = useState<BillingPromoCodesStore>(() => parseBillingPromoCodesStore(null))
  const [ackBilling, setAckBilling] = useState(false)
  const [signupStep, setSignupStep] = useState<"account" | "payment">("account")
  const [stripeSignupBusy, setStripeSignupBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  /** After signup when email confirmation is required — stay on this screen until user leaves. */
  const [awaitingEmailFor, setAwaitingEmailFor] = useState<string | null>(null)
  const [resendBusy, setResendBusy] = useState(false)
  const [resendHint, setResendHint] = useState<string>("")

  useEffect(() => {
    if (!supabase) return
    void (async () => {
      const { data, error: err } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", SIGNUP_REQUIREMENTS_KEY)
        .maybeSingle()
      if (!err && data?.value) setSignupCfg(parseSignupRequirements(data.value))
    })()
  }, [])

  useEffect(() => {
    if (!supabase) return
    void (async () => {
      const { data, error: err } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", BILLING_PROMO_CODES_KEY)
        .maybeSingle()
      if (!err) setPromoStore(parseBillingPromoCodesStore(data?.value))
    })()
  }, [])

  useEffect(() => {
    if (!supabase) return
    let storedCode = ""
    try {
      const stored = sessionStorage.getItem(SIGNUP_PROMO_CODE_STORAGE_KEY)?.trim()
      if (stored) {
        storedCode = stored.toUpperCase()
        setPromoInput(storedCode)
        sessionStorage.removeItem(SIGNUP_PROMO_CODE_STORAGE_KEY)
      }
    } catch {
      /* ignore */
    }
    if (!storedCode) return
    void (async () => {
      const { data, error: err } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", BILLING_PROMO_CODES_KEY)
        .maybeSingle()
      if (err) return
      const store = parseBillingPromoCodesStore(data?.value)
      setPromoStore(store)
      const match = findPromoByCode(store, storedCode)
      if (!match) return
      const validation = validatePromoForSignup(match)
      if (!validation.ok) return
      setAppliedPromo(match)
      setPromoMessage(match.description)
    })()
  }, [])

  useEffect(() => {
    setExtras((prev) => {
      const next = { ...prev }
      for (const f of signupCfg.custom_fields) {
        if (!(f.id in next)) next[f.id] = ""
      }
      return next
    })
  }, [signupCfg.custom_fields])

  useEffect(() => {
    if (!initialProductPackage) return
    if (PRODUCT_PACKAGE_IDS.includes(initialProductPackage as ProductPackageId)) {
      setProductPackageChoice(initialProductPackage as ProductPackageId)
    }
  }, [initialProductPackage])

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SIGNUP_OPEN_PRODUCT_ADVISOR_KEY) !== "1") return
      sessionStorage.removeItem(SIGNUP_OPEN_PRODUCT_ADVISOR_KEY)
      setAdvisorOpen(true)
    } catch {
      /* ignore */
    }
  }, [])

  const proration = productPackageChoice
    ? applyPromoToSignupProration({
        packageId: productPackageChoice,
        billDayOfMonth,
        promo: appliedPromo,
      })
    : null
  const requiresPaidSignup = Boolean(productPackageChoice)
  const skipPaymentForPromo = Boolean(proration?.skipPayment)
  const showSignupPromoField = shouldShowSignupPromoField(promoStore)
  const signupPromoHintText = signupPromoHint(promoStore)

  useEffect(() => {
    if (!appliedPromo) return
    setPromoMessage(
      productPackageChoice
        ? describePromoForPackage(
            appliedPromo,
            computeSignupProrationUsd({ packageId: productPackageChoice, billDayOfMonth }).monthlyUsd,
          )
        : appliedPromo.description,
    )
  }, [appliedPromo, productPackageChoice, billDayOfMonth])

  function handleApplyPromoCode() {
    setPromoError("")
    setPromoMessage("")
    const raw = promoInput.trim()
    if (!raw) {
      setAppliedPromo(null)
      return
    }
    if (!supabase) {
      setPromoError("Promo codes are unavailable right now.")
      return
    }
    void (async () => {
      const { data, error: err } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", BILLING_PROMO_CODES_KEY)
        .maybeSingle()
      if (err) {
        setPromoError("Could not validate promo code.")
        setAppliedPromo(null)
        return
      }
      const store = parseBillingPromoCodesStore(data?.value)
      setPromoStore(store)
      const match = findPromoByCode(store, raw)
      if (!match) {
        setPromoError("Promo code not found or inactive.")
        setAppliedPromo(null)
        return
      }
      const validation = validatePromoForSignup(match)
      if (!validation.ok) {
        setPromoError(validation.message)
        setAppliedPromo(null)
        return
      }
      setAppliedPromo(match)
      setPromoMessage(
        productPackageChoice
          ? describePromoForPackage(match, computeSignupProrationUsd({ packageId: productPackageChoice, billDayOfMonth }).monthlyUsd)
          : match.description,
      )
      setPromoInput(match.code)
    })()
  }

  function handleClearPromoCode() {
    setPromoInput("")
    setAppliedPromo(null)
    setPromoMessage("")
    setPromoError("")
  }

  async function createAccountAfterPayment(): Promise<boolean> {
    setError("")
    setMessage("")
    if (!supabase) {
      setError("App is not connected to Supabase. Check your .env configuration.")
      return false
    }
    const em = email.trim()
    if (!em) {
      setError("Login email is required.")
      return false
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.")
      return false
    }
    if (password !== password2) {
      setError("Passwords do not match.")
      return false
    }
    const dn = displayName.trim() || em.split("@")[0] || "Account"
    if (req(signupCfg, "display_name") && !displayName.trim()) {
      setError("Business / display name is required.")
      return false
    }
    if (req(signupCfg, "primary_phone") && !primaryPhone.trim()) {
      setError("Primary phone is required.")
      return false
    }
    if (req(signupCfg, "best_contact_phone") && !bestContactPhone.trim()) {
      setError("Best contact phone is required.")
      return false
    }
    if (req(signupCfg, "website_url") && !websiteUrl.trim()) {
      setError("Website URL is required.")
      return false
    }
    if (req(signupCfg, "address")) {
      if (!addressLine1.trim() || !city.trim() || !state.trim() || !zip.trim()) {
        setError("Address line 1, city, state, and zip are required.")
        return false
      }
    }
    if (req(signupCfg, "timezone") && !timezone.trim()) {
      setError("Timezone is required.")
      return false
    }
    for (const f of signupCfg.custom_fields) {
      const v = (extras[f.id] ?? "").trim()
      if (f.required && !v) {
        setError(`Please fill in: ${f.label}`)
        return false
      }
    }
    if (signupCfg.require_terms_ack && signupCfg.show_terms_link && !ackTerms) {
      setError("Please confirm that you agree to the Terms & Conditions.")
      return false
    }
    if (signupCfg.require_privacy_ack && signupCfg.show_privacy_link && !ackPrivacy) {
      setError("Please confirm that you acknowledge the Privacy Policy.")
      return false
    }
    if (signupCfg.require_sms_consent_ack && signupCfg.show_sms_consent_link && !ackSms) {
      setError("Please confirm SMS consent.")
      return false
    }
    if (aiAutomationChoice === null) {
      setError("Please choose whether to allow AI-assisted features in your account.")
      return false
    }
    const useAiAutomation = aiAutomationChoice === "allow"

    const website = websiteUrl.trim() ? normalizeUrl(websiteUrl) : null
    const primary = normalizePhone(primaryPhone) || null
    const best = bestContactPhone.trim() ? normalizePhone(bestContactPhone) : null
    const addr = {
      address_line_1: addressLine1,
      address_line_2: addressLine2,
      address_city: city,
      address_state: state,
      address_zip: zip,
    }
    const business_address = formatBusinessAddress(addr) || null
    const tz = timezone.trim() || "America/New_York"

    const signup_extras: Record<string, string | null> = {}
    for (const f of signupCfg.custom_fields) {
      const v = (extras[f.id] ?? "").trim()
      signup_extras[f.id] = v || null
    }
    if (productPackageChoice) {
      signup_extras.product_package = productPackageChoice
    }
    if (signupOfferHasSelection(signupOffer)) {
      signup_extras.signup_offer_json = JSON.stringify(signupOffer)
      signup_extras.signup_offer_monthly_usd = signupOfferMonthlyUsd(signupOffer).toFixed(2)
    }
    if (productAdvisorJson) {
      signup_extras.product_advisor_json = productAdvisorJson
    }

    if (requiresPaidSignup && !ackBilling) {
      setError("Please authorize recurring billing to continue with a paid plan.")
      return false
    }

    setSubmitting(true)
    try {
      const { data, error: signErr } = await supabase.auth.signUp({
        email: em,
        password,
        options: { data: { display_name: dn } },
      })
      if (signErr) {
        setError(signErr.message)
        return false
      }
      if (data.session) await registerAppSession(supabase, "main")
      const uid = data.user?.id ?? data.session?.user?.id
      if (!uid) {
        setError(
          "Could not create account (no user id from sign up). If this email is already registered, sign in instead; otherwise try again or contact support.",
        )
        return false
      }

      const syncBody: SyncProfileBody = {
        user_id: uid,
        email: em,
        display_name: dn,
        website_url: website,
        primary_phone: primary,
        best_contact_phone: best,
        address_line_1: addressLine1.trim() || null,
        address_line_2: addressLine2.trim() || null,
        address_city: city.trim() || null,
        address_state: state.trim() || null,
        address_zip: zip.trim() || null,
        business_address,
        timezone: tz,
        signup_extras: Object.keys(signup_extras).length ? signup_extras : undefined,
        ack_terms: ackTerms,
        ack_privacy: ackPrivacy,
        ack_sms: ackSms,
        use_ai_automation: useAiAutomation,
        ui_language: uiLanguage,
        ack_billing: requiresPaidSignup ? ackBilling : undefined,
        bill_day_of_month: requiresPaidSignup ? billDayOfMonth : undefined,
        signup_proration_usd: proration?.dueTodayUsd,
        promo_code: appliedPromo?.code ?? null,
        payment_completed_at: null,
      }

      const portalCfg = productPackageChoice
        ? getPortalConfigForProductPackage(productPackageChoice)
        : signupOfferIsVoiceOnly(signupOffer)
          ? getPortalConfigForVoiceOnlyUser()
          : getDefaultPortalConfigForNewUser()
      const signupRole = productPackageChoice ? signupRoleForProductPackage(productPackageChoice) : ("new_user" as const)
      const metaPayload: Record<string, unknown> = { ui_language: uiLanguage }
      if (productPackageChoice) metaPayload.product_package = productPackageChoice

      const profilePayload = {
        id: uid,
        email: em,
        display_name: dn,
        role: signupRole,
        website_url: website,
        primary_phone: primary,
        best_contact_phone: best,
        address_line_1: addressLine1.trim() || null,
        address_line_2: addressLine2.trim() || null,
        address_city: city.trim() || null,
        address_state: state.trim() || null,
        address_zip: zip.trim() || null,
        business_address,
        timezone: tz,
        signup_extras: Object.keys(signup_extras).length ? signup_extras : {},
        portal_config: portalCfg,
        ai_assistant_visible: useAiAutomation,
        metadata: metaPayload,
        updated_at: new Date().toISOString(),
      }

      let edgeOutcome: "success" | "not_deployed" = "not_deployed"
      try {
        edgeOutcome = await trySyncSignupProfileViaEdge(syncBody)
      } catch (edgeErr) {
        if (data.session) {
          const { error: upErr } = await supabase.from("profiles").upsert(profilePayload, { onConflict: "id" })
          if (upErr) {
            setError(
              `Account created but profile save failed: ${upErr.message}. ${edgeErr instanceof Error ? edgeErr.message : String(edgeErr)}`,
            )
            return false
          }
          setMessage("Welcome! Your account is ready. Sign in with User Login anytime.")
          return true
        }
        setError(
          edgeErr instanceof Error
            ? `${edgeErr.message} Your confirmation email may still arrive — check inbox and spam. After confirming, sign in; if profile data is missing, contact support (Edge function may need redeploy).`
            : String(edgeErr),
        )
        setAwaitingEmailFor(em)
        return false
      }

      if (edgeOutcome === "not_deployed") {
        if (data.session) {
          const { error: upErr } = await supabase.from("profiles").upsert(profilePayload, { onConflict: "id" })
          if (upErr) {
            setError(`Account created but profile save failed: ${upErr.message}`)
            return false
          }
          setMessage("Welcome! Your account is ready. Sign in with User Login anytime.")
        } else {
          setAwaitingEmailFor(em)
          setError(
            "Confirmation email should be on the way. The profile server is not deployed — after you confirm your email, open Account (My T) to finish your details, or ask your admin to deploy the complete-signup function.",
          )
        }
        return Boolean(data.session)
      }

      if (!data.session) {
        setAwaitingEmailFor(em)
        setMessage("Account created. Confirm your email, sign in, then pay from the Payments page.")
        setError("")
        return false
      }
      setMessage("Welcome! Your account is ready. Sign in with User Login anytime.")
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (requiresPaidSignup && signupStep === "account") {
      setError("")
      setMessage("")
      if (!productPackageChoice) {
        setError("Select a product package to continue.")
        return
      }
      if (!ackBilling) {
        setError("Please authorize recurring billing for your selected plan.")
        return
      }
      if (skipPaymentForPromo) {
        await createAccountAfterPayment()
        return
      }
      setSignupStep("payment")
      return
    }
    await createAccountAfterPayment()
  }

  async function handleSkipPaymentAndCreate() {
    await createAccountAfterPayment()
  }

  async function handleStripeSignupPay() {
    if (!proration || !supabase) return
    setStripeSignupBusy(true)
    setError("")
    try {
      const signedIn = await createAccountAfterPayment()
      if (!signedIn) return
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) {
        setMessage("Account created. After you confirm your email and sign in, pay from the Payments page.")
        return
      }
      const response = await fetch("/api/stripe-billing-checkout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          amountUsd: proration.dueTodayUsd,
          coverMonths: 1,
          autopay: true,
          campaignIds: [],
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!response.ok || !payload.url) throw new Error(payload.error || "Could not start Stripe checkout.")
      window.location.href = payload.url
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Stripe checkout.")
    } finally {
      setStripeSignupBusy(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    ...theme.formInput,
    width: "100%",
    maxWidth: 440,
    padding: "10px 12px",
    marginTop: 6,
    borderRadius: 8,
    fontSize: 14,
  }

  const labelStyle: React.CSSProperties = { display: "block", fontWeight: 700, fontSize: 14, color: theme.text, marginBottom: 4 }

  const checkboxLabelStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
    fontWeight: 600,
    fontSize: 14,
    color: theme.text,
    cursor: "pointer",
  }

  const mark = (field: keyof SignupRequirementsValue["fields"]) =>
    req(signupCfg, field) ? (
      <span style={{ color: "#b91c1c" }}>*</span>
    ) : (
      <span style={{ fontWeight: 400, opacity: 0.75 }}>(optional)</span>
    )

  const legalLink = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: theme.primary, fontWeight: 700 }}>
      {label}
    </a>
  )

  async function handleResendConfirmation() {
    if (!supabase || !awaitingEmailFor) return
    setResendBusy(true)
    setResendHint("")
    try {
      const { error: rErr } = await supabase.auth.resend({ type: "signup", email: awaitingEmailFor })
      if (rErr) setResendHint(rErr.message)
      else setResendHint("Another confirmation message was sent. Check inbox, spam, and promotions.")
    } finally {
      setResendBusy(false)
    }
  }

  if (isIosNativeApp()) {
    return (
      <div style={{ minHeight: "100vh", background: theme.background, padding: 24, color: theme.text }}>
        <div style={{ maxWidth: 480, margin: "0 auto", display: "grid", gap: 14 }}>
          <h1 style={{ margin: 0, fontSize: 26 }}>Sign in</h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>
            New accounts are not created in this app. Sign in with the seat your company already issued.
          </p>
          <button
            type="button"
            onClick={onBack}
            style={{
              padding: "12px 16px",
              borderRadius: 10,
              border: "none",
              background: theme.primary,
              color: "#fff",
              fontWeight: 800,
              width: "fit-content",
              cursor: "pointer",
            }}
          >
            Back to sign in
          </button>
        </div>
      </div>
    )
  }

  if (awaitingEmailFor) {
    return (
      <div style={{ minHeight: "100vh", background: theme.background, padding: 24, color: theme.text, colorScheme: "light" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <button
            type="button"
            onClick={() => {
              setAwaitingEmailFor(null)
              onBack()
            }}
            style={{
              marginBottom: 20,
              padding: "8px 14px",
              background: "transparent",
              border: `1px solid ${theme.border}`,
              borderRadius: 8,
              cursor: "pointer",
              color: theme.text,
              fontWeight: 600,
            }}
          >
            ← Back to home
          </button>
          <div
            style={{
              padding: 28,
              borderRadius: 14,
              border: `2px solid ${theme.primary}`,
              background: "#fff",
              boxShadow: "0 8px 28px rgba(0,0,0,0.08)",
            }}
          >
            <h1 style={{ color: theme.text, margin: "0 0 12px", fontSize: 26 }}>Check your email</h1>
            <p style={{ color: theme.text, margin: "0 0 14px", lineHeight: 1.6, fontSize: 15 }}>
              We created your account and sent a <strong>confirmation link</strong> to{" "}
              <strong style={{ wordBreak: "break-all" }}>{awaitingEmailFor}</strong>.
            </p>
            <p style={{ color: "#374151", margin: "0 0 14px", lineHeight: 1.6, fontSize: 14 }}>
              <strong>You cannot sign in until you open that link.</strong> The message usually arrives within a minute. Check spam,
              promotions, and “All mail” if you use Gmail.
            </p>
            <p style={{ color: "#6b7280", margin: "0 0 18px", lineHeight: 1.55, fontSize: 13 }}>
              After you confirm, use <strong>User Login</strong> on the home page with the same email and password you just chose.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 16 }}>
              <button
                type="button"
                disabled={resendBusy}
                onClick={() => void handleResendConfirmation()}
                style={{
                  padding: "10px 18px",
                  background: theme.primary,
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 700,
                  cursor: resendBusy ? "wait" : "pointer",
                  fontSize: 14,
                }}
              >
                {resendBusy ? "Sending…" : "Resend confirmation email"}
              </button>
            </div>
            {resendHint ? (
              <p style={{ margin: "0 0 14px", fontSize: 14, color: resendHint.includes("sent") ? "#059669" : "#b91c1c" }}>{resendHint}</p>
            ) : null}
            <div
              style={{
                marginTop: 8,
                padding: 14,
                borderRadius: 10,
                background: "#f9fafb",
                border: `1px solid ${theme.border}`,
                fontSize: 13,
                color: "#4b5563",
                lineHeight: 1.55,
              }}
            >
              <strong style={{ color: theme.text }}>Still nothing?</strong> In Supabase: Authentication → Providers → Email → confirm
              signups is enabled; Authentication → Emails → templates; Project Settings → Auth → SMTP (custom SMTP is often required for
              reliable delivery). The confirmation link must match your <strong>Site URL</strong> and allowed redirect URLs.
            </div>
            <SignupSupportCallout compact />
          </div>
          <div style={{ maxWidth: 520, margin: "0 auto", padding: "0 8px" }}>
            <PublicLegalNav borderTop={false} />
          </div>
          <CopyrightVersionFooter variant="default" align="center" style={{ paddingBottom: 8, marginTop: 24 }} />
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: "100vh", background: theme.background, padding: 24, color: theme.text, colorScheme: "light" }}>
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            marginBottom: 20,
            padding: "8px 14px",
            background: "transparent",
            border: `1px solid ${theme.border}`,
            borderRadius: 8,
            cursor: "pointer",
            color: theme.text,
            fontWeight: 600,
          }}
        >
          ← Back
        </button>
        <h1 style={{ color: theme.text, margin: "0 0 8px", fontSize: 26 }}>Create your account</h1>
        <p style={{ color: theme.text, opacity: 0.85, margin: "0 0 20px", lineHeight: 1.55, fontSize: 14 }}>
          Required fields are marked. Email verification may be required before your first login, depending on your project settings.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "grid", gap: 14, color: theme.text }}>
          <label style={labelStyle}>
            Login email <span style={{ color: "#b91c1c" }}>*</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={inputStyle} autoComplete="email" />
          </label>
          <PasswordFieldWithReveal
            label={
              <>
                Password <span style={{ color: "#b91c1c" }}>*</span>
              </>
            }
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            revealLabelShow={t("login.showPassword")}
            revealLabelHide={t("login.hidePassword")}
            labelStyle={labelStyle}
            inputStyle={inputStyle}
            wrapMarginBottom={0}
            innerGapTop={6}
            name="new-password"
            required
            minLength={6}
          />
          <PasswordFieldWithReveal
            label={
              <>
                Confirm password <span style={{ color: "#b91c1c" }}>*</span>
              </>
            }
            value={password2}
            onChange={setPassword2}
            autoComplete="new-password"
            revealLabelShow={t("login.showPassword")}
            revealLabelHide={t("login.hidePassword")}
            labelStyle={labelStyle}
            inputStyle={inputStyle}
            wrapMarginBottom={0}
            innerGapTop={6}
            name="confirm-password"
            required
            minLength={6}
          />
          <label style={labelStyle}>
            Business / display name {mark("display_name")}
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required={req(signupCfg, "display_name")}
              style={inputStyle}
            />
          </label>
          <label style={labelStyle}>
            Website URL {mark("website_url")}
            <input type="text" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} required={req(signupCfg, "website_url")} style={inputStyle} placeholder="https://yourbusiness.com" />
          </label>
          <label style={labelStyle}>
            Primary phone (business / app / forwarding) {mark("primary_phone")}
            <input type="tel" value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} required={req(signupCfg, "primary_phone")} style={inputStyle} />
          </label>
          <label style={labelStyle}>
            Best contact phone if different {mark("best_contact_phone")}
            <input type="tel" value={bestContactPhone} onChange={(e) => setBestContactPhone(e.target.value)} required={req(signupCfg, "best_contact_phone")} style={inputStyle} />
          </label>
          <div style={{ marginTop: 4 }}>
            <span style={{ ...labelStyle, marginBottom: 8 }}>
              Business address {mark("address")}
            </span>
            <label style={{ ...labelStyle, fontWeight: 500 }}>Address line 1</label>
            <input type="text" value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} required={req(signupCfg, "address")} style={inputStyle} />
            <label style={{ ...labelStyle, fontWeight: 500, marginTop: 8 }}>Address line 2</label>
            <input type="text" value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} style={inputStyle} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
              <label style={labelStyle}>
                City
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} required={req(signupCfg, "address")} style={{ ...inputStyle, maxWidth: "none" }} />
              </label>
              <label style={labelStyle}>
                State
                <input type="text" value={state} onChange={(e) => setState(e.target.value)} required={req(signupCfg, "address")} style={{ ...inputStyle, maxWidth: "none" }} />
              </label>
            </div>
            <label style={{ ...labelStyle, marginTop: 8 }}>Zip</label>
            <input type="text" value={zip} onChange={(e) => setZip(e.target.value)} required={req(signupCfg, "address")} style={inputStyle} />
          </div>
          <label style={labelStyle}>
            Timezone {mark("timezone")}
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)} required={req(signupCfg, "timezone")} style={inputStyle}>
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: "grid", gap: 8 }}>
            <span style={{ fontWeight: 800, fontSize: 15 }}>What do you want to start with?</span>
            <span style={{ fontSize: 13, lineHeight: 1.45, color: "#4b5563" }}>
              This selection is saved with the account so it can be applied from Portal builder. It does not charge a card on this form, and it does not change a package someone already has. An existing full package below is still billed the current way.
            </span>
            <SignupOfferMenu value={signupOffer} onChange={setSignupOffer} />
          </div>
          <label style={labelStyle}>
            Existing full package {requiresPaidSignup ? <span style={{ color: "#b91c1c" }}>*</span> : <span style={{ fontWeight: 400, opacity: 0.75 }}>(optional)</span>}
            <button
              type="button"
              onClick={() => setAdvisorOpen(true)}
              style={{
                marginBottom: 8,
                padding: "8px 12px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: "#f8fafc",
                color: theme.text,
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              I need help deciding product →
            </button>
            <select
              value={productPackageChoice}
              onChange={(e) => setProductPackageChoice((e.target.value as ProductPackageId | "") || "")}
              style={inputStyle}
              required={requiresPaidSignup}
            >
              <option value="">No selection — we&apos;ll follow up</option>
              {PRODUCT_PACKAGES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} — {p.priceLine.replace(/\s*\*+\s*$/, "").trim()}
                </option>
              ))}
            </select>
            {productPackageChoice && proration ? (
              <div style={{ marginTop: 10, padding: 12, borderRadius: 8, background: "#f0fdf4", border: "1px solid #86efac", fontSize: 13, fontWeight: 400 }}>
                <label style={{ display: "grid", gap: 6, fontWeight: 600, marginBottom: 8 }}>
                  Recurring bill date (day of month)
                  <select
                    value={billDayOfMonth}
                    onChange={(e) => setBillDayOfMonth(Number(e.target.value))}
                    style={{ ...inputStyle, marginTop: 0, maxWidth: 120 }}
                  >
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <p style={{ margin: 0, lineHeight: 1.55 }}>
                  Due today at signup (prorated): <strong>${proration.dueTodayUsd.toFixed(2)}</strong>
                  {proration.promoApplied && proration.dueTodayUsd < computeSignupProrationUsd({ packageId: productPackageChoice, billDayOfMonth }).dueTodayUsd ? (
                    <>
                      {" "}
                      <span style={{ textDecoration: "line-through", opacity: 0.65 }}>
                        ${computeSignupProrationUsd({ packageId: productPackageChoice, billDayOfMonth }).dueTodayUsd.toFixed(2)}
                      </span>
                    </>
                  ) : null}
                  {" "}
                  · then ${proration.monthlyUsd.toFixed(2)}/mo starting {proration.billDateLabel}.
                  {proration.billingResumeDate ? (
                    <>
                      {" "}
                      Promo billing resumes <strong>{proration.billingResumeDate}</strong>.
                    </>
                  ) : null}
                </p>
                {proration.promoApplied && proration.promoDetailMessage ? (
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "#047857", fontWeight: 600 }}>{proration.promoDetailMessage}</p>
                ) : null}
                {proration.promoApplied && proration.promoDiscountUsd > 0 ? (
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "#047857" }}>
                    Promo savings today: <strong>${proration.promoDiscountUsd.toFixed(2)}</strong>
                  </p>
                ) : null}
                {skipPaymentForPromo ? (
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "#047857", fontWeight: 700 }}>
                    No payment due today with your promo — you can create your account without entering a card.
                  </p>
                ) : null}
              </div>
            ) : null}
            <span style={{ fontSize: 12, color: "#6b7280", fontWeight: 400, display: "block", marginTop: 4 }}>
              See{" "}
              <a href="/pricing" style={{ color: theme.primary, fontWeight: 600 }}>
                Pricing
              </a>{" "}
              for full details.
            </span>
          </label>

          {showSignupPromoField ? (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                color: theme.text,
                fontSize: 14,
                lineHeight: 1.55,
              }}
            >
              <p style={{ margin: "0 0 10px", fontWeight: 800, fontSize: 15, color: theme.text }}>Promo code</p>
              <p style={{ margin: "0 0 10px", fontSize: 12, color: "#6b7280", lineHeight: 1.5 }}>
                {signupPromoHintText ??
                  "Have a promo code? Enter it below and click Apply before you continue. Select a paid plan to see pricing with your discount."}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
                <label style={{ display: "grid", gap: 4, flex: "1 1 180px", fontWeight: 600, fontSize: 13 }}>
                  Promo code
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        handleApplyPromoCode()
                      }
                    }}
                    placeholder="Promo code"
                    autoComplete="off"
                    style={{ ...inputStyle, marginTop: 0, maxWidth: "none" }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleApplyPromoCode()}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: `1px solid ${theme.border}`,
                    background: "#f8fafc",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  Apply
                </button>
                {appliedPromo ? (
                  <button
                    type="button"
                    onClick={handleClearPromoCode}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 8,
                      border: `1px solid ${theme.border}`,
                      background: "#fff",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontSize: 13,
                    }}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              {promoError ? <p style={{ margin: "8px 0 0", color: "#b91c1c", fontSize: 13 }}>{promoError}</p> : null}
              {promoMessage && !promoError ? (
                <p style={{ margin: "8px 0 0", color: "#047857", fontSize: 13, fontWeight: 600 }}>{promoMessage}</p>
              ) : null}
              {appliedPromo && !productPackageChoice ? (
                <p style={{ margin: "8px 0 0", fontSize: 12, color: "#6b7280" }}>
                  Code applied — select a product package above to see your signup pricing.
                </p>
              ) : null}
            </div>
          ) : null}

          <div
            style={{
              padding: 14,
              borderRadius: 10,
              border: `1px solid ${theme.border}`,
              background: "#fff",
              fontSize: 14,
              color: theme.text,
              lineHeight: 1.55,
            }}
          >
            <p style={{ margin: "0 0 10px", fontWeight: 700 }}>AI-assisted features</p>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: "#6b7280", fontWeight: 400 }}>
              Choose whether Tradesman may show AI-assisted tools (summaries, suggestions, etc.) in your workspace. You can change this anytime
              under Account (My T).
            </p>
            <div style={{ display: "grid", gap: 10 }}>
              <label style={checkboxLabelStyle}>
                <input
                  type="radio"
                  name="ai-automation"
                  checked={aiAutomationChoice === "allow"}
                  onChange={() => setAiAutomationChoice("allow")}
                  style={{ marginTop: 3 }}
                />
                <span>Yes — allow AI-assisted features where available</span>
              </label>
              <label style={checkboxLabelStyle}>
                <input
                  type="radio"
                  name="ai-automation"
                  checked={aiAutomationChoice === "deny"}
                  onChange={() => setAiAutomationChoice("deny")}
                  style={{ marginTop: 3 }}
                />
                <span>No — do not use AI features (hide AI options on Leads, Conversations, Quotes, and Calendar)</span>
              </label>
            </div>
            <label style={{ display: "grid", gap: 6, marginTop: 14, fontWeight: 600 }}>
              Language
              <select
                value={uiLanguage}
                onChange={(e) => setUiLanguage(e.target.value === "es" ? "es" : "en")}
                style={{ ...inputStyle, marginTop: 4 }}
              >
                <option value="en">English</option>
                <option value="es">Español</option>
              </select>
              <span style={{ fontSize: 12, color: "#6b7280", fontWeight: 400 }}>
                Controls navigation and shared labels after sign-in. You can change this in Account (My T).
              </span>
            </label>
          </div>

          {signupCfg.custom_fields.map((f) => (
            <label key={f.id} style={labelStyle}>
              {f.label} {f.required ? <span style={{ color: "#b91c1c" }}>*</span> : <span style={{ fontWeight: 400, opacity: 0.75 }}>(optional)</span>}
              <input
                type="text"
                value={extras[f.id] ?? ""}
                onChange={(e) => setExtras((prev) => ({ ...prev, [f.id]: e.target.value }))}
                required={f.required}
                style={inputStyle}
              />
            </label>
          ))}

          {(signupCfg.show_terms_link || signupCfg.show_privacy_link || signupCfg.show_sms_consent_link) && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                fontSize: 14,
                color: theme.text,
                lineHeight: 1.55,
              }}
            >
              <p style={{ margin: "0 0 10px", fontWeight: 700 }}>Policies</p>
              <p style={{ margin: 0 }}>
                {signupCfg.show_terms_link ? (
                  <>
                    {legalLink("/terms", "Terms & Conditions")}
                    {signupCfg.show_privacy_link || signupCfg.show_sms_consent_link ? " · " : ""}
                  </>
                ) : null}
                {signupCfg.show_privacy_link ? (
                  <>
                    {legalLink("/privacy", "Privacy Policy")}
                    {signupCfg.show_sms_consent_link ? " · " : ""}
                  </>
                ) : null}
                {signupCfg.show_sms_consent_link ? legalLink("/sms-consent", "SMS consent") : null}
              </p>
              {signupCfg.require_terms_ack && signupCfg.show_terms_link ? (
                <label style={{ ...checkboxLabelStyle, marginTop: 12 }}>
                  <input type="checkbox" checked={ackTerms} onChange={(e) => setAckTerms(e.target.checked)} style={{ marginTop: 3 }} />
                  <span>I agree to the Terms &amp; Conditions.</span>
                </label>
              ) : null}
              {signupCfg.require_privacy_ack && signupCfg.show_privacy_link ? (
                <label style={{ ...checkboxLabelStyle, marginTop: 10 }}>
                  <input type="checkbox" checked={ackPrivacy} onChange={(e) => setAckPrivacy(e.target.checked)} style={{ marginTop: 3 }} />
                  <span>I acknowledge the Privacy Policy.</span>
                </label>
              ) : null}
              {signupCfg.show_sms_consent_link ? (
                <div style={{ marginTop: 14 }}>
                  <p style={{ margin: "0 0 10px", fontSize: 14, color: theme.text, lineHeight: 1.55 }}>
                    If you provide a mobile number, SMS may be used for scheduling, job updates, estimates, and account notifications.
                    Message and data rates may apply. Reply STOP to opt out where supported; reply HELP for help when offered. Your phone
                    number will not be shared with third parties for marketing purposes. See our{" "}
                    {legalLink(LEGAL_LINKS.privacy, "Privacy Policy")}, {legalLink(LEGAL_LINKS.terms, "Terms & Conditions")}, and{" "}
                    {legalLink(LEGAL_LINKS.smsConsent, "SMS consent & messaging")}.
                  </p>
                  <label style={checkboxLabelStyle}>
                    <input
                      type="checkbox"
                      checked={ackSms}
                      onChange={(e) => setAckSms(e.target.checked)}
                      style={{ marginTop: 3 }}
                      required={signupCfg.require_sms_consent_ack}
                    />
                    <span>
                      I have reviewed the SMS consent &amp; messaging policy and agree to adhere to it for outbound text messages sent using
                      Tradesman Systems (including A2P registration and messaging requirements).
                      {signupCfg.require_sms_consent_ack ? (
                        <span style={{ color: "#b91c1c", fontWeight: 700 }} aria-hidden>
                          {" "}
                          *
                        </span>
                      ) : null}
                    </span>
                  </label>
                </div>
              ) : null}
            </div>
          )}

          {productPackageChoice ? (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                color: theme.text,
                fontSize: 14,
                lineHeight: 1.55,
              }}
            >
              <p style={{ margin: "0 0 10px", fontWeight: 800, fontSize: 15, color: theme.text }}>Billing authorization</p>
              <p style={{ margin: "0 0 10px", fontSize: 14, color: theme.text, lineHeight: 1.55 }}>
                You authorize Tradesman Systems to charge the prorated amount due today and recurring monthly charges on
                your selected bill date until you cancel. Taxes and payment processor fees may apply. See{" "}
                {legalLink("/terms", "Terms & Conditions")}.
              </p>
              <label style={checkboxLabelStyle}>
                <input type="checkbox" checked={ackBilling} onChange={(e) => setAckBilling(e.target.checked)} style={{ marginTop: 3 }} required />
                <span>
                  I authorize recurring billing for the plan I selected.
                  <span style={{ color: "#b91c1c", fontWeight: 700 }}> *</span>
                </span>
              </label>
            </div>
          ) : null}

          {signupStep === "payment" && productPackageChoice && proration ? (
            isIosNativeApp() ? (
              <div
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                }}
              >
                <p style={{ margin: "0 0 10px", fontWeight: 800, fontSize: 15, color: theme.text }}>
                  Not available in the App Store app
                </p>
                <p style={{ margin: 0, fontSize: 14, color: theme.text, lineHeight: 1.55 }}>
                  Tradesman is provided to contracting organizations and their employees. You cannot create or purchase
                  an account in this app. Sign in with the seat your organization already issued.
                </p>
              </div>
            ) : (
              <div
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  display: "grid",
                  gap: 10,
                }}
              >
                <p style={{ margin: 0, fontWeight: 800, fontSize: 15, color: theme.text }}>Pay with Stripe</p>
                <p style={{ margin: 0, fontSize: 14, color: theme.text, lineHeight: 1.55 }}>
                  Due today: ${proration.dueTodayUsd.toFixed(2)}. Then {proration.monthlyUsd.toFixed(2)} on {proration.billDateLabel}. Stripe
                  saves the card for the monthly charge.
                </p>
                <button
                  type="button"
                  disabled={submitting || stripeSignupBusy}
                  onClick={() => void handleStripeSignupPay()}
                  style={{
                    padding: "12px 18px",
                    background: theme.primary,
                    color: "white",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 700,
                    width: "fit-content",
                    cursor: submitting || stripeSignupBusy ? "wait" : "pointer",
                  }}
                >
                  {submitting || stripeSignupBusy ? "Opening Stripe…" : "Create account and pay with Stripe"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSkipPaymentAndCreate()}
                  style={{
                    padding: "8px 12px",
                    background: "transparent",
                    color: theme.text,
                    border: "none",
                    fontWeight: 600,
                    width: "fit-content",
                    cursor: "pointer",
                  }}
                >
                  Create the account and pay later
                </button>
              </div>
            )
          ) : null}

          {error && <p style={{ color: "#b91c1c", margin: 0, fontSize: 14 }}>{error}</p>}
          {message && <p style={{ color: "#059669", margin: 0, fontSize: 14 }}>{message}</p>}

          {signupStep !== "payment" ? (
          <button
            type="submit"
            disabled={submitting}
            style={{
              marginTop: 8,
              padding: "14px 22px",
              background: theme.primary,
              color: "white",
              border: "none",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 15,
              cursor: submitting ? "wait" : "pointer",
            }}
          >
            {submitting
              ? "Creating account…"
              : productPackageChoice
                ? skipPaymentForPromo
                  ? "Create account"
                  : "Continue to payment"
                : "Create account"}
          </button>
          ) : (
            <button
              type="button"
              onClick={() => setSignupStep("account")}
              style={{
                marginTop: 8,
                padding: "10px 16px",
                background: "transparent",
                color: theme.text,
                border: `1px solid ${theme.border}`,
                borderRadius: 10,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              ← Back to account details
            </button>
          )}
        </form>

        <SignupSupportCallout />
      </div>
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "0 8px" }}>
        <PublicLegalNav borderTop={false} />
      </div>
      <CopyrightVersionFooter variant="default" align="center" style={{ paddingBottom: 8 }} />
      {advisorOpen ? (
        <SignupProductAdvisorPanel
          onClose={() => setAdvisorOpen(false)}
          onApply={(packageId, advisorJson) => {
            setProductPackageChoice(packageId)
            setProductAdvisorJson(advisorJson)
            setAdvisorOpen(false)
          }}
        />
      ) : null}
    </div>
  )
}
