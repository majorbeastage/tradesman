import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type SetStateAction,
} from "react"
import { BusinessProfilePublicSite, type PublicBusinessProfileData } from "../public/BusinessProfilePublicSite"
import { useAuth } from "../../contexts/AuthContext"
import { useScopedUserId } from "../../contexts/OfficeManagerScopeContext"
import { useCustomerDataScope } from "../../hooks/useCustomerDataScope"
import { supabase } from "../../lib/supabase"
import { theme } from "../../styles/theme"
import {
  isWebsiteImageFile,
  prepareWebsiteImageFile,
  websiteImageUploadErrorMessage,
} from "../../lib/websiteImageUpload"
import {
  BUSINESS_PUBLIC_PROFILE_META_KEY,
  BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX,
  DEFAULT_BUSINESS_PROFILE_THEME,
  WEBSITE_BAND_TEXTURE_OPTIONS,
  WEBSITE_BUILT_IN_LINK_OPTIONS,
  WEBSITE_BUILDER_PREVIEW_CHANNEL,
  WEBSITE_BUILDER_PREVIEW_MESSAGE,
  WEBSITE_BUILDER_PREVIEW_STORAGE_KEY,
  WEBSITE_CANVAS_ITEMS_MAX,
  WEBSITE_FONT_OPTIONS,
  WEBSITE_FONT_SIZE_OPTIONS,
  WEBSITE_FREEFORM_DESIGN_WIDTH,
  WEBSITE_HOME_SECTION_OPTIONS,
  WEBSITE_IMAGE_SLOT_OPTIONS,
  WEBSITE_SHAPE_KINDS,
  WEBSITE_SOCIAL_PLATFORM_OPTIONS,
  businessWebProfilePublicUrl,
  businessWebProfileSlugFromName,
  defaultWebsiteCalendarToolSettings,
  defaultWebsiteNavBar,
  resolveWebsiteSlotImage,
  emptyBusinessPublicProfileSettings,
  mergeBusinessPublicProfileMetadata,
  parseBusinessProfileListField,
  parseBusinessPublicProfileSettings,
  randomizeBusinessProfileTheme,
  canvasItemOnAllEnabledPages,
  canvasItemVisibleOnPage,
  enabledWebsitePublicPageIds,
  isWebsiteImageFreeScale,
  type BusinessProfileTemplateId,
  type BusinessPublicProfileSettings,
  type WebsiteBuiltInLinkTarget,
  type WebsiteCanvasItem,
  type WebsiteHomeSectionId,
  type WebsiteShapeKind,
  type WebsiteImageSlotId,
  type WebsitePublicPageId,
  type WebsiteSavedDraft,
  type WebsiteScrollBand,
  type WebsiteSocialPlatformId,
  type WebsiteTextStyle,
} from "../../lib/businessPublicProfile"
import { mergeHostedWebsiteMetadata, parseHostedWebsiteDoc, VERCEL_DNS_INSTRUCTIONS } from "../../lib/hostedWebsite"
import { mergeSocialPresenceIntoMetadata, readSocialPresenceFromMetadata } from "../../lib/socialPresenceSync"
import PlatformBadge from "../../components/PlatformBadge"
import { WebsiteCalendarSettingsPanel } from "../../components/WebsiteCalendarTool"
import { BusinessProfileTemplatePicker } from "../../components/BusinessProfileTemplatePicker"
import {
  getCanvasItemIdFromTarget,
  getWebsiteTextValue,
  hiddenWebsiteEditTargetIds,
  hideSectionFromSettings,
  hideWebsiteEditTarget,
  patchWebsiteLayoutStyle,
  resolveWebsiteEditTargetKind,
  sectionIdFromEditTarget,
  seedCanvasStyleBothLayouts,
  setWebsiteTextValue,
  showSectionInSettings,
  showWebsiteEditTarget,
  WEBSITE_EDIT_TARGET_META,
  websiteEditTargetKind,
  websiteEditTargetLabel,
} from "../../lib/websiteBuilderEdit"

const HISTORY_MAX = 40

function cloneSettings(s: BusinessPublicProfileSettings): BusinessPublicProfileSettings {
  return JSON.parse(JSON.stringify(s)) as BusinessPublicProfileSettings
}

function withCanvasPhotosInLibrary(s: BusinessPublicProfileSettings): BusinessPublicProfileSettings {
  const next = [...s.workPhotoUrls]
  const seen = new Set(next)
  for (const item of s.canvasItems) {
    if (item.kind !== "photo") continue
    const u = item.imageUrl?.trim() || ""
    if (!u || seen.has(u) || next.length >= BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX) continue
    seen.add(u)
    next.push(u)
  }
  if (next.length === s.workPhotoUrls.length) return s
  return { ...s, workPhotoUrls: next }
}

const COMPANY_LOGO_META_KEY = "company_logo_url"
const EDITOR_INK = "#0f172a"

const field: CSSProperties = { ...theme.formInput, color: EDITOR_INK, background: "#fff" }
const sectionCard: CSSProperties = {
  padding: 12,
  borderRadius: 12,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  display: "grid",
  gap: 10,
  color: EDITOR_INK,
  minWidth: 0,
  maxWidth: "100%",
}

/** Built-in targets that actually render on this page. Canvas items are filtered separately. */
function builtInLayerOnPage(id: string, page: WebsitePublicPageId): boolean {
  if (id === "slot.background" || id === "footer.copyright") return true
  if (page === "about") return id === "about_page.title" || id === "about_page.body"
  if (page === "contact") return id === "contact_page.title"
  if (page.startsWith("custom:")) return false
  if (id.startsWith("about_page.") || id.startsWith("contact_page.")) return false
  return true
}

function mergeVisibleLayerOrder(full: string[], visible: string[], reorderedVisible: string[]): string[] {
  const visibleSet = new Set(visible)
  let i = 0
  return full.map((id) => {
    if (!visibleSet.has(id)) return id
    const next = reorderedVisible[i]
    i += 1
    return next ?? id
  })
}

type ContactSnapshot = {
  businessName: string
  phone: string | null
  email: string | null
  address: string | null
  companyLogoUrl: string | null
}

type PreviewDevice = "desktop" | "mobile"

type ContextMenuState = { x: number; y: number; targetId: string }

function formatUsPhone(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null
  const digits = raw.replace(/\D/g, "")
  if (digits.length === 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  if (digits.length === 11 && digits.startsWith("1")) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
  }
  return raw.trim()
}

function normalizeDomainInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "")
}

export default function WebsiteBuilderPage() {
  const { userId: authUserId } = useAuth()
  const scopedUserId = useScopedUserId()
  const { dataUserId } = useCustomerDataScope()
  /** Hair Plumbing / org sites live on the account owner; Bhair should edit Shair's hosted site. */
  const userId = dataUserId || scopedUserId
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingFavicon, setUploadingFavicon] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [settings, setSettingsState] = useState<BusinessPublicProfileSettings>(() => emptyBusinessPublicProfileSettings())
  const [contact, setContact] = useState<ContactSnapshot>({
    businessName: "",
    phone: null,
    email: null,
    address: null,
    companyLogoUrl: null,
  })
  const [slug, setSlug] = useState("")
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop")
  const [previewPage, setPreviewPage] = useState<WebsitePublicPageId>("home")
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [pageMenu, setPageMenu] = useState<{ x: number; y: number; pageId: WebsitePublicPageId } | null>(null)
  const [renamingPageId, setRenamingPageId] = useState<WebsitePublicPageId | null>(null)
  const [dnsOpen, setDnsOpen] = useState(false)
  const [isHairPlumbingAccount, setIsHairPlumbingAccount] = useState(false)
  const [historyTick, setHistoryTick] = useState(0)
  const undoStackRef = useRef<BusinessPublicProfileSettings[]>([])
  const redoStackRef = useRef<BusinessPublicProfileSettings[]>([])
  const skipHistoryRef = useRef(false)

  const canUndo = historyTick >= 0 && undoStackRef.current.length > 0
  const canRedo = historyTick >= 0 && redoStackRef.current.length > 0

  const setSettings = useCallback((updater: SetStateAction<BusinessPublicProfileSettings>) => {
    setSettingsState((prev) => {
      const next = typeof updater === "function" ? (updater as (p: BusinessPublicProfileSettings) => BusinessPublicProfileSettings)(prev) : updater
      if (!skipHistoryRef.current) {
        undoStackRef.current = [...undoStackRef.current, cloneSettings(prev)].slice(-HISTORY_MAX)
        redoStackRef.current = []
        queueMicrotask(() => setHistoryTick((t) => t + 1))
      }
      return next
    })
  }, [])

  const setSettingsSilent = useCallback((updater: SetStateAction<BusinessPublicProfileSettings>) => {
    skipHistoryRef.current = true
    setSettingsState(updater)
    queueMicrotask(() => {
      skipHistoryRef.current = false
    })
  }, [])

  const undo = useCallback(() => {
    const stack = undoStackRef.current
    if (!stack.length) return
    const snapshot = stack[stack.length - 1]!
    undoStackRef.current = stack.slice(0, -1)
    setSettingsState((cur) => {
      redoStackRef.current = [...redoStackRef.current, cloneSettings(cur)].slice(-HISTORY_MAX)
      queueMicrotask(() => setHistoryTick((t) => t + 1))
      return snapshot
    })
  }, [])

  const redo = useCallback(() => {
    const stack = redoStackRef.current
    if (!stack.length) return
    const snapshot = stack[stack.length - 1]!
    redoStackRef.current = stack.slice(0, -1)
    setSettingsState((cur) => {
      undoStackRef.current = [...undoStackRef.current, cloneSettings(cur)].slice(-HISTORY_MAX)
      queueMicrotask(() => setHistoryTick((t) => t + 1))
      return snapshot
    })
  }, [])

  const publicUrl = useMemo(() => {
    if (settings.customDomain.trim()) return `https://${normalizeDomainInput(settings.customDomain)}`
    if (!slug) return ""
    return businessWebProfilePublicUrl(slug, typeof window !== "undefined" ? window.location.origin : undefined)
  }, [slug, settings.customDomain])

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    setLoading(true)
    setError("")
    try {
      const [{ data: profile, error: pErr }, { data: channels }] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "display_name, email, primary_phone, best_contact_phone, business_web_profile_slug, metadata, business_address, address_line_1, address_line_2, address_city, address_state, address_zip",
          )
          .eq("id", userId)
          .maybeSingle(),
        supabase
          .from("client_communication_channels")
          .select("public_address, sms_enabled, voice_enabled, active, channel_kind")
          .eq("user_id", userId)
          .eq("active", true)
          .order("updated_at", { ascending: false })
          .limit(20),
      ])
      if (pErr) throw pErr
      const meta =
        profile?.metadata && typeof profile.metadata === "object" && !Array.isArray(profile.metadata)
          ? (profile.metadata as Record<string, unknown>)
          : {}
      const parsed = parseBusinessPublicProfileSettings(meta)
      const social = readSocialPresenceFromMetadata(meta)
      const hosted = parseHostedWebsiteDoc(meta)
      const name = (profile?.display_name || "").trim()
      const nextSlug =
        typeof profile?.business_web_profile_slug === "string" && profile.business_web_profile_slug.trim()
          ? profile.business_web_profile_slug.trim().toLowerCase()
          : businessWebProfileSlugFromName(name)
      const profileEmail = typeof profile?.email === "string" ? profile.email.trim().toLowerCase() : ""
      const isHairPlumbingAccount =
        profileEmail === "shair@hairplumbing.com" ||
        nextSlug === "hair-plumbing" ||
        nextSlug === "hairplumbing" ||
        Boolean(meta.hair_plumbing_site_seed_v)

      const nextSettings: BusinessPublicProfileSettings = {
        ...parsed,
        facebookUrl: parsed.facebookUrl || social.facebook,
        instagramUrl: parsed.instagramUrl || social.instagram,
        showServicesOffered: true,
        showContactForm: parsed.showContactForm !== false,
        showPhone: parsed.showPhone !== false,
        showEmail: parsed.showEmail !== false,
        customDomain: parsed.customDomain || hosted.customDomain || "",
      }
      // Classic / Hair Plumbing layout is reserved for that account — everyone else keeps Showcase / other templates.
      if (!parsed.templateId || parsed.templateId === "classic") {
        nextSettings.templateId = isHairPlumbingAccount ? "hair_plumbing" : "showcase"
      }
      if (isHairPlumbingAccount && nextSettings.templateId === "showcase" && meta.hair_plumbing_site_seed_v) {
        nextSettings.templateId = "hair_plumbing"
      }
      if (!nextSettings.theme.accentColor) {
        nextSettings.theme = {
          ...nextSettings.theme,
          accentColor: isHairPlumbingAccount
            ? "#c41e3a"
            : DEFAULT_BUSINESS_PROFILE_THEME.accentColor || "#b91c1c",
        }
      }
      setIsHairPlumbingAccount(isHairPlumbingAccount)
      undoStackRef.current = []
      redoStackRef.current = []
      setHistoryTick((t) => t + 1)
      setSettingsSilent(withCanvasPhotosInLibrary(nextSettings))
      setSlug(nextSlug)

      const channelRows = channels ?? []
      const phoneFromChannel = channelRows.find(
        (r) =>
          typeof r.public_address === "string" &&
          r.public_address.trim() &&
          !r.public_address.includes("@") &&
          (r.channel_kind === "voice_sms" || r.sms_enabled === true || r.voice_enabled === true),
      )
      const emailFromChannel = channelRows.find(
        (r) =>
          typeof r.public_address === "string" &&
          r.public_address.includes("@") &&
          (r.channel_kind === "email" || !r.channel_kind),
      )

      const addressParts = [
        typeof profile?.address_line_1 === "string" ? profile.address_line_1 : "",
        typeof profile?.address_line_2 === "string" ? profile.address_line_2 : "",
      ]
        .map((x) => x.trim())
        .filter(Boolean)
      const cityStateZip = [
        typeof profile?.address_city === "string" ? profile.address_city : "",
        typeof profile?.address_state === "string" ? profile.address_state : "",
        typeof profile?.address_zip === "string" ? profile.address_zip : "",
      ]
        .map((x) => x.trim())
        .filter(Boolean)
      if (cityStateZip.length) addressParts.push(cityStateZip.join(", "))
      const address =
        addressParts.length > 0
          ? addressParts.join("\n")
          : typeof profile?.business_address === "string"
            ? profile.business_address.trim()
            : null

      const logo =
        (typeof nextSettings.profilePhotoUrl === "string" && nextSettings.profilePhotoUrl.trim()
          ? nextSettings.profilePhotoUrl.trim()
          : null) ||
        (typeof meta[COMPANY_LOGO_META_KEY] === "string" && String(meta[COMPANY_LOGO_META_KEY]).trim()
          ? String(meta[COMPANY_LOGO_META_KEY]).trim()
          : null)

      const phone =
        formatUsPhone(
          typeof phoneFromChannel?.public_address === "string"
            ? phoneFromChannel.public_address
            : typeof profile?.primary_phone === "string"
              ? profile.primary_phone
              : typeof profile?.best_contact_phone === "string"
                ? profile.best_contact_phone
                : null,
        ) || null

      const email =
        (typeof emailFromChannel?.public_address === "string" && emailFromChannel.public_address.includes("@")
          ? emailFromChannel.public_address.trim()
          : null) ||
        (typeof profile?.email === "string" && profile.email.includes("@") ? profile.email.trim() : null)

      setContact({
        businessName: name || "Your business",
        phone,
        email,
        address: address || null,
        companyLogoUrl: logo,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [userId, setSettingsSilent])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!contextMenu && !pageMenu) return
    const close = () => {
      setContextMenu(null)
      setPageMenu(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    const onPointer = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null
      if (t?.closest?.("[data-wb-context-menu]")) return
      close()
    }
    window.addEventListener("keydown", onKey)
    // Capture so canvas stopPropagation cannot keep the menu stuck open.
    window.addEventListener("pointerdown", onPointer, true)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", onPointer, true)
    }
  }, [contextMenu, pageMenu])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      const key = e.key.toLowerCase()
      if (key === "z" && e.shiftKey) {
        e.preventDefault()
        redo()
        return
      }
      if (key === "z") {
        e.preventDefault()
        undo()
        return
      }
      if (key === "y") {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [undo, redo])

  const previewData: PublicBusinessProfileData = useMemo(() => {
    const logo = settings.profilePhotoUrl || contact.companyLogoUrl
    const social = settings.socialLinks
    return {
      ok: true,
      slug: slug || "preview",
      businessName: contact.businessName,
      tagline: settings.tagline || undefined,
      aboutUs: settings.aboutUs || undefined,
      profilePhotoUrl: logo,
      faviconUrl: settings.faviconUrl || logo || null,
      workPhotoUrls: settings.workPhotoUrls,
      phone: settings.showPhone ? contact.phone : null,
      email: settings.showEmail ? contact.email : null,
      address: settings.showAddress ? contact.address : null,
      serviceAreas: settings.showServiceAreasList ? parseBusinessProfileListField(settings.serviceAreasText) : [],
      servicesOffered: settings.serviceCards.map((c) => c.title).filter(Boolean),
      businessHours: [],
      templateId: settings.templateId,
      theme: settings.theme,
      showContactForm: settings.showContactForm,
      facebookUrl: settings.showSocialLinks ? social.facebook || settings.facebookUrl : null,
      instagramUrl: settings.showSocialLinks ? social.instagram || settings.instagramUrl : null,
      socialLinks: settings.showSocialLinks ? social : null,
      imageSlots: settings.imageSlots,
      scrollBands: settings.scrollBands,
      heroHeadline: settings.heroHeadline || undefined,
      ctaLabel: settings.ctaLabel || undefined,
      customDomain: settings.customDomain || undefined,
      homeSections: settings.homeSections,
      subPages: settings.subPages,
      customPages: settings.customPages,
      canvasItems: settings.canvasItems,
      websiteCalendar: settings.websiteCalendar,
      featureCards: settings.featureCards,
      serviceCards: settings.serviceCards,
      textStyles: settings.textStyles,
      textStylesMobile: settings.textStylesMobile,
      homeSectionOrder: settings.homeSectionOrder,
      layerOrder: settings.layerOrder,
      fixedBackground: settings.fixedBackground,
      footerCopyright: settings.footerCopyright || undefined,
      showPoweredBy: settings.showPoweredBy === true,
      navBar: settings.navBar,
    }
  }, [settings, contact, slug])

  const popoutRef = useRef<Window | null>(null)

  const publishPreview = useCallback(
    (target?: Window | null) => {
      try {
        const payload = JSON.stringify(previewData)
        localStorage.setItem(WEBSITE_BUILDER_PREVIEW_STORAGE_KEY, payload)
        sessionStorage.setItem(WEBSITE_BUILDER_PREVIEW_STORAGE_KEY, payload)
      } catch {
        return false
      }
      try {
        const bc = new BroadcastChannel(WEBSITE_BUILDER_PREVIEW_CHANNEL)
        bc.postMessage({ type: WEBSITE_BUILDER_PREVIEW_MESSAGE })
        bc.close()
      } catch {
        /* ignore */
      }
      const w = target ?? popoutRef.current
      try {
        if (w && !w.closed) w.postMessage({ type: WEBSITE_BUILDER_PREVIEW_MESSAGE }, window.location.origin)
      } catch {
        /* ignore */
      }
      return true
    },
    [previewData],
  )

  useEffect(() => {
    const t = window.setTimeout(() => {
      void publishPreview()
    }, 250)
    return () => window.clearTimeout(t)
  }, [publishPreview])

  function openPopoutPreview() {
    if (!publishPreview()) {
      setError("Could not open preview window (storage blocked).")
      return
    }
    const w = window.open(
      "/website-builder-preview",
      "tradesman-website-preview",
      "width=1280,height=900,menubar=no,toolbar=no,location=no,status=no",
    )
    if (!w) setError("Pop-out blocked — allow pop-ups for this site, then try again.")
    else {
      popoutRef.current = w
      try {
        w.focus()
      } catch {
        /* ignore */
      }
      window.setTimeout(() => {
        void publishPreview(w)
      }, 80)
    }
  }

  function patchTextStyle(targetId: string, patch: Partial<WebsiteTextStyle>) {
    setSettings((s) => patchWebsiteLayoutStyle(s, previewDevice, targetId, patch))
  }

  function collectLayerIds(s: BusinessPublicProfileSettings, page: WebsitePublicPageId | null): string[] {
    const styles = previewDevice === "mobile" ? s.textStylesMobile : s.textStyles
    const hidden = new Set(hiddenWebsiteEditTargetIds(styles))
    const onPage = (id: string) => (page ? builtInLayerOnPage(id, page) : true)
    const front: string[] = []
    const canvas = page ? s.canvasItems.filter((item) => canvasItemVisibleOnPage(item, page, s.tagline)) : s.canvasItems
    for (let i = canvas.length - 1; i >= 0; i -= 1) front.push(`canvas.${canvas[i]!.id}`)
    const rest: string[] = []
    for (const meta of Object.values(WEBSITE_EDIT_TARGET_META)) {
      if (meta?.kind === "text" && !hidden.has(meta.id) && onPage(meta.id)) rest.push(meta.id)
    }
    s.featureCards.forEach((_, i) => {
      for (const suffix of ["title", "body"] as const) {
        const id = `feature.${i}.${suffix}`
        if (!hidden.has(id) && onPage(id)) rest.push(id)
      }
    })
    s.serviceCards.forEach((_, i) => {
      for (const suffix of ["title", "body"] as const) {
        const id = `service.${i}.${suffix}`
        if (!hidden.has(id) && onPage(id)) rest.push(id)
      }
    })
    for (const slot of WEBSITE_IMAGE_SLOT_OPTIONS) {
      if (slot.id === "background") continue
      const id = `slot.${slot.id}`
      if (!hidden.has(id) && onPage(id)) rest.push(id)
    }
    if (!page || page === "home") {
      for (const id of s.homeSectionOrder) {
        if (s.homeSections[id] === false) continue
        rest.push(`section.${id}`)
      }
    }
    if (onPage("slot.background")) rest.push("slot.background")
    const base = [...front, ...rest]
    if (!s.layerOrder?.length) return base
    const known = new Set(base)
    const kept = s.layerOrder.filter((id) => known.has(id))
    const missing = base.filter((id) => !kept.includes(id))
    return [...missing, ...kept]
  }

  function layerIdsFor(s: BusinessPublicProfileSettings): string[] {
    return collectLayerIds(s, previewPage)
  }

  function moveLayer(id: string, dir: -1 | 1) {
    setSettings((s) => {
      const visible = collectLayerIds(s, previewPage)
      const index = visible.indexOf(id)
      const nextIndex = index + dir
      if (index < 0 || nextIndex < 0 || nextIndex >= visible.length) return s
      const reordered = visible.slice()
      const [row] = reordered.splice(index, 1)
      reordered.splice(nextIndex, 0, row!)
      const full = collectLayerIds(s, null)
      return { ...s, layerOrder: mergeVisibleLayerOrder(full, visible, reordered) }
    })
  }

  async function persist(next: BusinessPublicProfileSettings, opts?: { logoUrl?: string | null; draft?: boolean }) {
    if (!supabase || !userId) return
    setSaving(true)
    setMessage("")
    setError("")
    try {
      const name = contact.businessName.trim()
      const computedSlug = businessWebProfileSlugFromName(name)
      const nextSlug =
        isHairPlumbingAccount && (slug === "hair-plumbing" || slug === "hairplumbing") ? slug : computedSlug
      if (!nextSlug || nextSlug.length < 3) {
        throw new Error("Set a business name in MyT → Account (Contact & profile) before publishing.")
      }
      const { data: metaRow, error: metaErr } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
      if (metaErr) throw metaErr
      let prevMeta =
        metaRow?.metadata && typeof metaRow.metadata === "object" && !Array.isArray(metaRow.metadata)
          ? { ...(metaRow.metadata as Record<string, unknown>) }
          : {}
      if (opts && "logoUrl" in opts && opts.logoUrl) {
        prevMeta[COMPANY_LOGO_META_KEY] = opts.logoUrl
      }
      const domain = normalizeDomainInput(next.customDomain)
      const toSave = withCanvasPhotosInLibrary({ ...next, customDomain: domain })
      const withSite = mergeBusinessPublicProfileMetadata(prevMeta, toSave, nextSlug)
      const withSocial = mergeSocialPresenceIntoMetadata(withSite, {
        facebook: next.socialLinks.facebook || next.facebookUrl,
        instagram: next.socialLinks.instagram || next.instagramUrl,
      })
      const nextMeta = mergeHostedWebsiteMetadata(withSocial, {
        hosting: "tradesman",
        siteSlug: nextSlug,
        customDomain: domain,
        publicUrl: domain
          ? `https://${domain}`
          : businessWebProfilePublicUrl(nextSlug, typeof window !== "undefined" ? window.location.origin : undefined),
      })
      const { error: upErr } = await supabase
        .from("profiles")
        .update({
          metadata: nextMeta,
          business_web_profile_slug: next.enabled ? nextSlug : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId)
      if (upErr) {
        if (/duplicate|unique/i.test(upErr.message)) {
          throw new Error("That public web address is already taken. Adjust the business name slightly.")
        }
        throw upErr
      }
      setSettingsSilent(toSave)
      setSlug(nextSlug)
      if (opts?.logoUrl) setContact((c) => ({ ...c, companyLogoUrl: opts.logoUrl ?? c.companyLogoUrl }))
      setMessage(
        opts?.draft
          ? next.enabled
            ? "Draft saved. Live website is still published."
            : "Website draft saved (not published)."
          : next.enabled
            ? "Website published."
            : "Website draft saved (not published).",
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  async function persistLibraryPhotos(urls: string[]) {
    if (!supabase || !userId || !urls.length) return
    const { data: metaRow, error: metaErr } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
    if (metaErr) throw metaErr
    const prevMeta =
      metaRow?.metadata && typeof metaRow.metadata === "object" && !Array.isArray(metaRow.metadata)
        ? { ...(metaRow.metadata as Record<string, unknown>) }
        : {}
    const siteRaw = prevMeta[BUSINESS_PUBLIC_PROFILE_META_KEY]
    const site =
      siteRaw && typeof siteRaw === "object" && !Array.isArray(siteRaw)
        ? { ...(siteRaw as Record<string, unknown>) }
        : {}
    const existing = Array.isArray(site.workPhotoUrls)
      ? site.workPhotoUrls.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : []
    const merged = [...existing]
    for (const url of urls) {
      if (!merged.includes(url) && merged.length < BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX) merged.push(url)
    }
    const { error: upErr } = await supabase
      .from("profiles")
      .update({
        metadata: {
          ...prevMeta,
          [BUSINESS_PUBLIC_PROFILE_META_KEY]: {
            ...site,
            workPhotoUrls: merged.slice(0, BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX),
          },
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId)
    if (upErr) throw upErr
  }

  async function uploadImage(file: File, kind: "work" | "logo" | "favicon") {
    if (!supabase || !userId) return null
    if (!authUserId) {
      setError("Sign in again to upload images.")
      return null
    }
    if (!file.type.startsWith("image/") && !isWebsiteImageFile(file)) {
      setError("Choose an image file.")
      return null
    }
    const rawExt = file.name.split(".").pop()?.toLowerCase() || "jpg"
    const ext =
      rawExt === "jpeg"
        ? "jpg"
        : ["png", "jpg", "webp", "gif", "ico", "svg"].includes(rawExt)
          ? rawExt
          : "jpg"
    // Storage RLS requires the first path segment to be auth.uid() (not the org data user).
    const uniq = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const path = `${authUserId}/web-profile/${kind}_${uniq}.${ext}`
    const { error: upErr } = await supabase.storage.from("profile-photos").upload(path, file, {
      upsert: false,
      contentType: file.type || "image/jpeg",
      cacheControl: "3600",
    })
    if (upErr) throw upErr
    const { data: pub } = supabase.storage.from("profile-photos").getPublicUrl(path)
    if (!pub?.publicUrl) throw new Error("Upload failed.")
    return pub.publicUrl
  }

  async function onPhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ""
    const files = picked.filter((f) => isWebsiteImageFile(f))
    if (!files.length) {
      setError("Choose an image file (JPEG, PNG, WebP, or HEIC).")
      return
    }
    const room = BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX - settings.workPhotoUrls.length
    if (room <= 0) {
      setError(`Up to ${BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX} photos. Remove one from the tray to add more.`)
      return
    }
    const toUpload = files.slice(0, room)
    setUploading(true)
    setError("")
    const added: string[] = []
    const failures: string[] = []
    try {
      for (const file of toUpload) {
        try {
          const prepared = await prepareWebsiteImageFile(file)
          const url = await uploadImage(prepared, "work")
          if (!url) continue
          added.push(url)
          setSettings((s) => {
            if (s.workPhotoUrls.includes(url) || s.workPhotoUrls.length >= BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX) return s
            return { ...s, workPhotoUrls: [...s.workPhotoUrls, url] }
          })
        } catch (err) {
          failures.push(websiteImageUploadErrorMessage(file, err))
        }
      }
      if (added.length) {
        try {
          await persistLibraryPhotos(added)
          setMessage(
            added.length === 1 ? "Photo saved to your library." : `${added.length} photos saved to your library.`,
          )
        } catch (err) {
          setError(
            `Photos are in the tray but not saved yet — click Save & publish. ${
              err instanceof Error ? err.message : String(err)
            }`,
          )
        }
      }
      if (files.length > toUpload.length) {
        setError(`Added ${added.length}. Up to ${BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX} photos — remove some to add the rest.`)
      } else if (failures.length) {
        setError(
          added.length
            ? `Saved ${added.length}. ${failures.length} failed — ${failures[0]}`
            : failures[0] || "Could not add photos.",
        )
      }
    } finally {
      setUploading(false)
    }
  }

  function removeWorkPhoto(url: string) {
    setSettings((s) => {
      const imageSlots = { ...s.imageSlots }
      for (const slot of Object.keys(imageSlots) as WebsiteImageSlotId[]) {
        if (imageSlots[slot] === url) delete imageSlots[slot]
      }
      return {
        ...s,
        workPhotoUrls: s.workPhotoUrls.filter((u) => u !== url),
        imageSlots,
        canvasItems: s.canvasItems.map((c) => (c.kind === "photo" && c.imageUrl === url ? { ...c, imageUrl: null } : c)),
      }
    })
  }

  async function onLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setUploadingLogo(true)
    setError("")
    try {
      const url = await uploadImage(file, "logo")
      if (!url) return
      setSettings((s) => ({ ...s, profilePhotoUrl: url }))
      setContact((c) => ({ ...c, companyLogoUrl: url }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUploadingLogo(false)
    }
  }

  async function onFaviconUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setUploadingFavicon(true)
    setError("")
    try {
      const url = await uploadImage(file, "favicon")
      if (!url) return
      setSettings((s) => ({ ...s, faviconUrl: url }))
      setMessage("Browser icon updated — click Save & publish to go live.")
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUploadingFavicon(false)
    }
  }

  function assignSlot(slot: WebsiteImageSlotId, url: string | null) {
    setSettings((s) => {
      const imageSlots = { ...s.imageSlots }
      if (!url) delete imageSlots[slot]
      else imageSlots[slot] = url
      return { ...s, imageSlots }
    })
  }

  function onPhotoDragStart(url: string, e: DragEvent) {
    e.dataTransfer.setData("text/plain", url)
    e.dataTransfer.setData("text/uri-list", url)
    e.dataTransfer.effectAllowed = "copy"
  }

  function onSelectTarget(id: string | null) {
    setSelectedTargetId(id)
    setContextMenu(null)
  }

  function onTargetContextMenu(targetId: string, clientX: number, clientY: number) {
    setSelectedTargetId(targetId)
    setContextMenu({ x: clientX, y: clientY, targetId })
  }

  function onDropImageOnSlot(slotId: string, imageUrl: string) {
    assignSlot(slotId as WebsiteImageSlotId, imageUrl)
    setSelectedTargetId(`slot.${slotId}`)
    setContextMenu(null)
  }

  function onDropImageOnCanvasItem(itemId: string, imageUrl: string) {
    setSettings((s) => ({
      ...s,
      canvasItems: s.canvasItems.map((c) => (c.id === itemId ? { ...c, imageUrl } : c)),
    }))
    setSelectedTargetId(`canvas.${itemId}`)
    setContextMenu(null)
  }

  function addTextField() {
    const id = `t_${Date.now().toString(36)}`
    const targetId = `canvas.${id}`
    const stack = settings.canvasItems.length
    const page = previewPage
    setSettings((s) =>
      seedCanvasStyleBothLayouts(
        {
          ...s,
          canvasItems: [
            ...s.canvasItems,
            { id, kind: "text" as const, text: "New text — click to edit", pages: [page] },
          ].slice(0, WEBSITE_CANVAS_ITEMS_MAX),
        },
        targetId,
        {
          offsetX: 0,
          offsetY: 40 + stack * 28,
          maxWidth: 280,
          fontSize: "22px",
          fontWeight: "700",
          showFieldBackground: false,
        },
      ),
    )
    setSelectedTargetId(targetId)
    setMessage("Text field added — drag it on the page, edit copy in the panel above.")
  }

  function addPhotoFieldAt(imageUrl: string | null, offsetX: number, offsetY: number) {
    const id = `p_${Date.now().toString(36)}`
    const targetId = `canvas.${id}`
    const page = previewPage
    setSettings((s) =>
      seedCanvasStyleBothLayouts(
        {
          ...s,
          canvasItems: [
            ...s.canvasItems,
            { id, kind: "photo" as const, imageUrl: imageUrl?.trim() || null, pages: [page] },
          ].slice(0, WEBSITE_CANVAS_ITEMS_MAX),
        },
        targetId,
        {
          offsetX,
          offsetY,
          maxWidth: 200,
          imageSize: 200,
          scaleMode: "fixed",
          showFieldBackground: false,
        },
      ),
    )
    setSelectedTargetId(targetId)
    setMessage(imageUrl ? "Photo added on the page — drag to reposition." : "Photo field added — drop a tray photo onto it.")
  }

  function addPhotoField() {
    const stack = settings.canvasItems.length
    addPhotoFieldAt(null, 40 + (stack % 3) * 24, 60 + stack * 28)
  }

  function addShapeField(shape: WebsiteShapeKind = "rectangle") {
    const id = `s_${Date.now().toString(36)}`
    const targetId = `canvas.${id}`
    const stack = settings.canvasItems.length
    const page = previewPage
    setSettings((s) =>
      seedCanvasStyleBothLayouts(
        {
          ...s,
          canvasItems: [
            ...s.canvasItems,
            { id, kind: "shape" as const, shape, fillColor: s.theme.primaryColor || "#1B4F72", pages: [page] },
          ].slice(0, WEBSITE_CANVAS_ITEMS_MAX),
        },
        targetId,
        { offsetX: 0, offsetY: 80 + stack * 24, maxWidth: 180, imageSize: 140 },
      ),
    )
    setSelectedTargetId(targetId)
    setMessage("Shape added — drag the side and corner handles to resize it.")
  }

  function addToolField(tool: "contact" | "calendar") {
    const id = `tool_${Date.now().toString(36)}`
    const targetId = `canvas.${id}`
    const stack = settings.canvasItems.length
    const page = previewPage
    setSettings((s) =>
      seedCanvasStyleBothLayouts(
        {
          ...s,
          showContactForm: tool === "contact" ? true : s.showContactForm,
          websiteCalendar: s.websiteCalendar ?? defaultWebsiteCalendarToolSettings(),
          canvasItems: [
            ...s.canvasItems,
            { id, kind: "tool" as const, tool, pages: [page] },
          ].slice(0, WEBSITE_CANVAS_ITEMS_MAX),
        },
        targetId,
        { offsetX: 0, offsetY: 120 + stack * 20, maxWidth: 420, imageSize: tool === "calendar" ? 640 : 560 },
      ),
    )
    setSelectedTargetId(targetId)
    setMessage(tool === "calendar" ? "Custom calendar added — set days, times, and required fields in the inspector." : "Contact form added — messages email this Tradesman profile.")
  }

  function patchCanvasItem(itemId: string, patch: Partial<WebsiteCanvasItem>) {
    setSettings((s) => ({
      ...s,
      canvasItems: s.canvasItems.map((c) => (c.id === itemId ? { ...c, ...patch } : c)),
    }))
  }

  function selectLayer(targetId: string) {
    setSelectedTargetId(targetId)
    setContextMenu(null)
    requestAnimationFrame(() => {
      const preview = document.querySelector(".wb-preview")
      const el = preview?.querySelector(`[data-layer-target="${CSS.escape(targetId)}"]`) as HTMLElement | null
      el?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" })
    })
  }

  function openFieldInspector(targetId: string) {
    selectLayer(targetId)
    requestAnimationFrame(() => {
      document.getElementById("website-field-inspector")?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    })
  }

  function onCreatePhotoAtDrop(imageUrl: string, offsetX: number, offsetY: number) {
    addPhotoFieldAt(imageUrl, offsetX, offsetY)
    setContextMenu(null)
  }

  function removeCanvasItem(itemId: string) {
    setSettings((s) => {
      const textStyles = { ...s.textStyles }
      const textStylesMobile = { ...s.textStylesMobile }
      delete textStyles[`canvas.${itemId}`]
      delete textStylesMobile[`canvas.${itemId}`]
      return {
        ...s,
        canvasItems: s.canvasItems.filter((c) => c.id !== itemId),
        textStyles,
        textStylesMobile,
      }
    })
    setSelectedTargetId(null)
    setContextMenu(null)
  }

  function setCanvasItemOnAllPages(itemId: string, allPages: boolean) {
    setSettings((s) => {
      const pages = allPages ? enabledWebsitePublicPageIds(s) : [previewPage]
      return {
        ...s,
        canvasItems: s.canvasItems.map((c) => (c.id === itemId ? { ...c, pages } : c)),
      }
    })
  }

  function canvasPageScopeControl(item: WebsiteCanvasItem) {
    const allPages = enabledWebsitePublicPageIds(settings)
    const onAll = canvasItemOnAllEnabledPages(item, allPages)
    return (
      <fieldset style={{ display: "grid", gap: 6, margin: 0, padding: 0, border: "none" }}>
        <legend style={{ fontSize: 11, fontWeight: 800, color: "#334155" }}>Show this field on</legend>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
          <input
            type="radio"
            name={`canvas-pages-${item.id}`}
            checked={!onAll}
            onChange={() => setCanvasItemOnAllPages(item.id, false)}
          />
          This page only
        </label>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
          <input
            type="radio"
            name={`canvas-pages-${item.id}`}
            checked={onAll}
            onChange={() => setCanvasItemOnAllPages(item.id, true)}
          />
          Home and all subpages
        </label>
      </fieldset>
    )
  }

  function addSubPage() {
    if (!settings.subPages.about.enabled) {
      setSettings((s) => ({ ...s, subPages: { ...s.subPages, about: { ...s.subPages.about, enabled: true } } }))
      setPreviewPage("about")
      setMessage("About page added. Right-click its name to rename it.")
      return
    }
    if (!settings.subPages.contact.enabled) {
      setSettings((s) => ({ ...s, subPages: { ...s.subPages, contact: { ...s.subPages.contact, enabled: true } } }))
      setPreviewPage("contact")
      setMessage("Contact page added. Right-click its name to rename it.")
      return
    }
    const id = `page_${Date.now().toString(36)}`
    setSettings((s) => ({
      ...s,
      customPages: [...s.customPages, { id, enabled: true, title: "New page", body: "Tell customers about this topic…" }].slice(0, 6),
    }))
    setPreviewPage(`custom:${id}`)
    setRenamingPageId(`custom:${id}`)
    setMessage("Sub-page added. Right-click its name anytime to rename it.")
  }

  function renameSubPage(pageId: WebsitePublicPageId, title: string) {
    const next = title.trim().slice(0, 80)
    if (!next) return
    setSettings((s) => {
      if (pageId === "about") {
        return { ...s, subPages: { ...s.subPages, about: { ...s.subPages.about, title: next } } }
      }
      if (pageId === "contact") {
        return { ...s, subPages: { ...s.subPages, contact: { ...s.subPages.contact, title: next } } }
      }
      if (pageId.startsWith("custom:")) {
        const id = pageId.slice("custom:".length)
        return { ...s, customPages: s.customPages.map((p) => (p.id === id ? { ...p, title: next } : p)) }
      }
      return s
    })
  }

  function openPageRenameMenu(pageId: WebsitePublicPageId, x: number, y: number) {
    if (pageId === "home") return
    setContextMenu(null)
    setPageMenu({ x, y, pageId })
  }

  function addSocialPlatform(platform: WebsiteSocialPlatformId) {
    setSettings((s) => ({
      ...s,
      showSocialLinks: true,
      socialLinks: {
        ...s.socialLinks,
        [platform]: s.socialLinks[platform] || "",
      },
      facebookUrl: platform === "facebook" ? s.facebookUrl || s.socialLinks.facebook || "" : s.facebookUrl,
      instagramUrl: platform === "instagram" ? s.instagramUrl || s.socialLinks.instagram || "" : s.instagramUrl,
    }))
    const label = WEBSITE_SOCIAL_PLATFORM_OPTIONS.find((o) => o.id === platform)?.label || platform
    setMessage(`Add the ${label} URL below, then Save & publish.`)
  }

  function setSocialUrl(platform: WebsiteSocialPlatformId, url: string) {
    setSettings((s) => {
      const socialLinks = { ...s.socialLinks }
      if (!url.trim()) delete socialLinks[platform]
      else socialLinks[platform] = url.trim()
      return {
        ...s,
        socialLinks,
        facebookUrl: platform === "facebook" ? url.trim() : s.facebookUrl,
        instagramUrl: platform === "instagram" ? url.trim() : s.instagramUrl,
        showSocialLinks: true,
      }
    })
  }

  function removeSelected() {
    if (!selectedTargetId) return
    const canvasId = getCanvasItemIdFromTarget(selectedTargetId)
    if (canvasId) {
      removeCanvasItem(canvasId)
      return
    }
    const sectionId = sectionIdFromEditTarget(selectedTargetId)
    if (sectionId) {
      setSettings((s) => hideSectionFromSettings(s, sectionId))
      setSelectedTargetId(null)
      setContextMenu(null)
      return
    }
    if (selectedTargetId.startsWith("slot.")) {
      const slot = selectedTargetId.slice("slot.".length) as WebsiteImageSlotId
      assignSlot(slot, null)
      setContextMenu(null)
      return
    }
    setSettings((s) => hideWebsiteEditTarget(s, selectedTargetId, previewDevice))
    setSelectedTargetId(null)
    setContextMenu(null)
  }

  const selectedKind = selectedTargetId
    ? resolveWebsiteEditTargetKind(selectedTargetId, settings.canvasItems)
    : null
  const selectedCanvasId = selectedTargetId ? getCanvasItemIdFromTarget(selectedTargetId) : null
  const selectedCanvasItem = selectedCanvasId
    ? settings.canvasItems.find((c) => c.id === selectedCanvasId) || null
    : null
  const selectedText =
    selectedTargetId && selectedKind === "text" ? getWebsiteTextValue(settings, selectedTargetId) : ""
  const layoutStyles = previewDevice === "mobile" ? settings.textStylesMobile : settings.textStyles
  const selectedStyle = selectedTargetId ? layoutStyles[selectedTargetId] ?? {} : {}
  const photoLibraryUrls = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const url of settings.workPhotoUrls) {
      const u = url.trim()
      if (!u || seen.has(u)) continue
      seen.add(u)
      out.push(u)
    }
    for (const item of settings.canvasItems) {
      if (item.kind !== "photo") continue
      const u = item.imageUrl?.trim() || ""
      if (!u || seen.has(u)) continue
      seen.add(u)
      out.push(u)
    }
    return out
  }, [settings.workPhotoUrls, settings.canvasItems])
  const hiddenSections = WEBSITE_HOME_SECTION_OPTIONS.filter((o) => settings.homeSections[o.id] === false)
  const hiddenFields = hiddenWebsiteEditTargetIds(layoutStyles).filter((id) => builtInLayerOnPage(id, previewPage))
  const subPageRows: Array<{ id: WebsitePublicPageId; title: string }> = []
  if (settings.subPages.about.enabled) subPageRows.push({ id: "about", title: settings.subPages.about.title || "About Us" })
  if (settings.subPages.contact.enabled) subPageRows.push({ id: "contact", title: settings.subPages.contact.title || "Contact Us" })
  for (const page of settings.customPages) {
    if (page.enabled === false) continue
    subPageRows.push({ id: `custom:${page.id}`, title: page.title || "New page" })
  }
  const previewPageLabel =
    previewPage === "home"
      ? "Home"
      : subPageRows.find((row) => row.id === previewPage)?.title || "this page"
  const navBar = settings.navBar ?? defaultWebsiteNavBar()
  const showTemplatesAtTop = !settings.enabled || !settings.publishedSlug
  const brandSwatches: Array<{ label: string; color: string }> = [
    { label: "Primary", color: settings.theme.primaryColor },
    { label: "Accent", color: settings.theme.accentColor },
    { label: "Secondary", color: settings.theme.secondaryColor },
    ...(settings.theme.customColors ?? []).map((color, i) => ({ label: `Custom ${i + 1}`, color })),
  ]

  function applySelectedColor(hex: string) {
    if (!selectedTargetId) return
    if (selectedKind === "image") {
      patchTextStyle(selectedTargetId, { tintColor: hex, tintOpacity: selectedStyle.tintOpacity ?? 40 })
      return
    }
    patchTextStyle(selectedTargetId, { color: hex })
  }

  function onTemplateChange(id: BusinessProfileTemplateId) {
    if (id === "hair_plumbing" && !isHairPlumbingAccount) {
      setSettings((s) => ({ ...s, templateId: "showcase" }))
      setMessage("Classic template is reserved for Hair Plumbing — Showcase selected.")
      return
    }
    setSettings((s) => ({ ...s, templateId: id }))
  }

  function loadDraft(draft: WebsiteSavedDraft) {
    const parsed = parseBusinessPublicProfileSettings({
      [BUSINESS_PUBLIC_PROFILE_META_KEY]: draft.snapshot,
    })
    setSettings((s) => ({
      ...parsed,
      enabled: s.enabled,
      publishedSlug: s.publishedSlug,
      customDomain: s.customDomain,
      savedDrafts: s.savedDrafts,
      navBar: parsed.navBar ?? defaultWebsiteNavBar(),
    }))
    setSelectedTargetId(null)
    setMessage(`Loaded draft “${draft.name}”.`)
  }

  async function saveAsDraft() {
    const stamp = new Date()
    const draft: WebsiteSavedDraft = {
      id: `draft_${stamp.getTime()}`,
      name: `Draft ${stamp.toLocaleString()}`,
      savedAt: stamp.toISOString(),
      snapshot: cloneSettings({ ...settings, savedDrafts: [] }) as unknown as Record<string, unknown>,
    }
    const next: BusinessPublicProfileSettings = {
      ...settings,
      savedDrafts: [draft, ...(settings.savedDrafts ?? [])].slice(0, 20),
    }
    await persist(next, { draft: true })
  }

  function renderTemplatesCard(compact: boolean) {
    return (
      <details style={{ ...sectionCard, ...(compact ? { padding: 10, gap: 8 } : null) }}>
        <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>
          {compact ? "Templates" : "Choose a template"}
        </summary>
        {!compact ? (
          <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Pick a layout before you publish. Saved drafts appear here too.
          </p>
        ) : null}
        <BusinessProfileTemplatePicker value={settings.templateId} onChange={onTemplateChange} theme={settings.theme} />
        {(settings.savedDrafts ?? []).length ? (
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#475569" }}>Saved drafts</div>
            {(settings.savedDrafts ?? []).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => loadDraft(d)}
                style={{
                  textAlign: "left",
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: "#f8fafc",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {d.name}
              </button>
            ))}
          </div>
        ) : null}
      </details>
    )
  }

  if (loading) {
    return <p style={{ margin: 24, color: "#64748b" }}>Loading website builder…</p>
  }

  const previewEditor = {
    selectedTargetId,
    onSelectTarget,
    onTargetContextMenu,
    onDropImageOnSlot,
    onDropImageOnCanvasItem,
    onCreatePhotoAtDrop,
    onPatchTextStyle: patchTextStyle,
  }

  return (
    <div className="wb-root">
      <style>{`
        .wb-root {
          display: grid;
          grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
          height: calc(100dvh - 132px);
          max-height: calc(100dvh - 132px);
          overflow: hidden;
          min-height: 0;
        }
        .wb-root > .wb-editor,
        .wb-root > .wb-preview {
          min-height: 0;
          min-width: 0;
          max-height: 100%;
        }
        .wb-editor {
          color: ${EDITOR_INK};
          width: 100%;
          max-width: 100%;
          height: 100%;
          max-height: 100%;
          min-height: 0;
          overflow-x: clip;
          overflow-y: auto;
          overscroll-behavior: contain;
          box-sizing: border-box;
        }
        .wb-editor, .wb-editor * { box-sizing: border-box; }
        .wb-editor > *,
        .wb-editor details,
        .wb-editor label,
        .wb-editor pre,
        .wb-editor div {
          min-width: 0;
          max-width: 100%;
        }
        .wb-editor input,
        .wb-editor textarea,
        .wb-editor select {
          min-width: 0;
          max-width: 100%;
          color: ${EDITOR_INK};
        }
        .wb-editor button { color: ${EDITOR_INK}; max-width: 100%; }
        .wb-editor #website-field-inspector > :first-child {
          min-width: 0;
          max-width: 100%;
        }
        .wb-editor #website-field-inspector > :first-child > :first-child {
          flex: 1 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .wb-editor #website-field-inspector > :first-child > button {
          flex: 0 0 auto;
        }
        .wb-layer-row {
          min-width: 0;
          max-width: 100%;
        }
        .wb-layer-label {
          flex: 1 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .wb-layer-actions {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 2px;
        }
        .wb-preview {
          min-height: 0;
          height: 100%;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .wb-preview-scroll {
          flex: 1;
          min-height: 0;
          overflow: auto;
        }
        .wb-phone-stage {
          display: flex;
          justify-content: center;
          align-items: flex-start;
          padding: 20px 12px 32px;
          box-sizing: border-box;
          min-height: 100%;
        }
        .wb-phone-frame {
          width: 390px;
          height: 844px;
          flex-shrink: 0;
          border-radius: 36px;
          border: 10px solid #1e293b;
          box-shadow: 0 20px 50px rgba(0,0,0,0.45);
          overflow: hidden;
          background: #111;
          position: relative;
        }
        .wb-phone-screen {
          width: 100%;
          height: 100%;
          overflow: auto;
          overflow-x: hidden;
          background: #111;
        }
        @media (max-width: 960px) {
          .wb-root {
            grid-template-columns: 1fr;
            height: auto;
            max-height: none;
            overflow: visible;
          }
          .wb-editor { height: auto; max-height: 50vh; overflow-x: clip; }
          .wb-preview { min-height: 70vh; height: auto; }
        }
      `}</style>

      <aside
        className="wb-editor"
        style={{
          borderRight: `1px solid ${theme.border}`,
          background: "#f8fafc",
          padding: 14,
          display: "grid",
          gap: 12,
          alignContent: "start",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>Website Builder</h1>
        </div>

        <div style={{ ...sectionCard, padding: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 900, marginBottom: 6 }}>History</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              disabled={!canUndo}
              onClick={undo}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: canUndo ? "#fff" : "#f1f5f9",
                fontWeight: 800,
                cursor: canUndo ? "pointer" : "not-allowed",
                opacity: canUndo ? 1 : 0.55,
              }}
            >
              Undo
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={redo}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: canRedo ? "#fff" : "#f1f5f9",
                fontWeight: 800,
                cursor: canRedo ? "pointer" : "not-allowed",
                opacity: canRedo ? 1 : 0.55,
              }}
            >
              Redo
            </button>
          </div>
        </div>

        {showTemplatesAtTop ? renderTemplatesCard(false) : null}

        {selectedTargetId && selectedKind === "text" ? (
          <div id="website-field-inspector" style={{ ...sectionCard, borderColor: "#2563eb", boxShadow: "0 0 0 1px rgba(37,99,235,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 900 }}>
                {selectedCanvasItem ? "Custom text field" : websiteEditTargetLabel(selectedTargetId)}
              </div>
              <button
                type="button"
                title="Deselect"
                aria-label="Deselect"
                onClick={() => onSelectTarget(null)}
                style={{
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  borderRadius: 6,
                  width: 28,
                  height: 28,
                  fontWeight: 800,
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            {selectedCanvasItem ? canvasPageScopeControl(selectedCanvasItem) : null}
            <textarea
              rows={selectedTargetId.includes("body") || selectedTargetId === "hero.headline" || selectedCanvasItem ? 4 : 2}
              value={selectedText}
              onChange={(e) => setSettings((s) => setWebsiteTextValue(s, selectedTargetId, e.target.value))}
              style={{ ...field, resize: "vertical", fontSize: 13 }}
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Color
                <input
                  type="color"
                  value={selectedStyle.color || settings.theme.fontColor}
                  onChange={(e) => patchTextStyle(selectedTargetId, { color: e.target.value })}
                  style={{ width: "100%", height: 34, borderRadius: 8, border: `1px solid ${theme.border}` }}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Size
                <select
                  value={selectedStyle.fontSize || ""}
                  onChange={(e) => patchTextStyle(selectedTargetId, { fontSize: e.target.value || undefined })}
                  style={field}
                >
                  <option value="">Default</option>
                  {WEBSITE_FONT_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {brandSwatches.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  title={sw.label}
                  onClick={() => applySelectedColor(sw.color)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 8px",
                    borderRadius: 8,
                    border: `1px solid ${theme.border}`,
                    background: "#fff",
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ width: 12, height: 12, borderRadius: 999, background: sw.color, border: "1px solid #cbd5e1" }} />
                  {sw.label}
                </button>
              ))}
            </div>
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              Font
              <select
                  value={selectedStyle.fontFamily || ""}
                  onChange={(e) => patchTextStyle(selectedTargetId, { fontFamily: e.target.value || undefined })}
                  style={field}
                >
                <option value="">Default</option>
                {WEBSITE_FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.stack}>
                    {font.label}
                  </option>
                ))}
              </select>
            </label>
            {selectedCanvasItem ? (
              <div style={{ display: "grid", gap: 8 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={selectedStyle.showFieldBackground === true}
                    onChange={(e) =>
                      patchTextStyle(selectedTargetId, {
                        showFieldBackground: e.target.checked,
                        ...(e.target.checked && !selectedStyle.fieldBackgroundColor
                          ? { fieldBackgroundColor: "#ffffff" }
                          : {}),
                      })
                    }
                  />
                  Text background panel
                </label>
                {selectedStyle.showFieldBackground ? (
                  <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                    Background color
                    <input
                      type="color"
                      value={selectedStyle.fieldBackgroundColor || "#ffffff"}
                      onChange={(e) => patchTextStyle(selectedTargetId, { fieldBackgroundColor: e.target.value })}
                      style={{ width: "100%", height: 34, borderRadius: 8, border: `1px solid ${theme.border}` }}
                    />
                  </label>
                ) : null}
              </div>
            ) : null}
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={selectedStyle.scrollFixed === true}
                onChange={(e) => patchTextStyle(selectedTargetId, { scrollFixed: e.target.checked })}
              />
              Fixed while scrolling
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() =>
                  patchTextStyle(selectedTargetId, {
                    fontWeight: selectedStyle.fontWeight === "700" ? "400" : "700",
                  })
                }
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: selectedStyle.fontWeight === "700" ? "#e2e8f0" : "#fff",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Bold
              </button>
              <button
                type="button"
                onClick={() =>
                  patchTextStyle(selectedTargetId, {
                    fontStyle: selectedStyle.fontStyle === "italic" ? "normal" : "italic",
                  })
                }
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: selectedStyle.fontStyle === "italic" ? "#e2e8f0" : "#fff",
                  fontStyle: "italic",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Italic
              </button>
              {selectedTargetId && selectedKind === "text" ? (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedCanvasItem) {
                      removeCanvasItem(selectedCanvasItem.id)
                      setMessage("Field removed from the editor. Tap Save & publish to update the live site.")
                    }
                    else removeSelected()
                  }}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid #fecaca",
                    background: "#fff1f2",
                    color: "#b91c1c",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  Remove field
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedTargetId(null)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                  marginLeft: "auto",
                }}
              >
                Done
              </button>
            </div>
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              Link to
              <select
                value={(selectedStyle.linkTarget as WebsiteBuiltInLinkTarget | undefined) || (selectedTargetId === "hero.cta" ? "contact" : "none")}
                onChange={(e) => {
                  const value = e.target.value as WebsiteBuiltInLinkTarget
                  patchTextStyle(selectedTargetId, { linkTarget: value === "none" ? undefined : value })
                }}
                style={field}
              >
                {WEBSITE_BUILT_IN_LINK_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
              Drag the field on the preview to move it. Corner handle resizes width.
            </p>
          </div>
        ) : selectedTargetId && selectedKind === "section" ? (
          <div id="website-field-inspector" style={{ ...sectionCard, borderColor: "#2563eb" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 900 }}>{websiteEditTargetLabel(selectedTargetId)}</div>
              <button
                type="button"
                title="Deselect"
                aria-label="Deselect"
                onClick={() => onSelectTarget(null)}
                style={{
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  borderRadius: 6,
                  width: 28,
                  height: 28,
                  fontWeight: 800,
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>Right-click → Remove to hide this block from the site.</p>
            <button
              type="button"
              onClick={removeSelected}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #fecaca",
                background: "#fff1f2",
                color: "#b91c1c",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Remove section
            </button>
          </div>
        ) : selectedTargetId && (selectedKind === "shape" || selectedKind === "tool") && selectedCanvasItem ? (
          <div id="website-field-inspector" style={{ ...sectionCard, borderColor: "#2563eb", boxShadow: "0 0 0 1px rgba(37,99,235,0.2)" }}>
            <div style={{ fontSize: 12, fontWeight: 900 }}>
              {selectedKind === "shape" ? "Shape" : selectedCanvasItem.tool === "calendar" ? "Custom calendar" : "Contact us form"}
            </div>
            {canvasPageScopeControl(selectedCanvasItem)}
            {selectedKind === "shape" ? (
              <>
                <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 800 }}>
                  Shape type
                  <select
                    value={selectedCanvasItem.shape || "rectangle"}
                    onChange={(e) => patchCanvasItem(selectedCanvasItem.id, { shape: e.target.value as WebsiteShapeKind })}
                    style={field}
                  >
                    {WEBSITE_SHAPE_KINDS.map((shape) => (
                      <option key={shape} value={shape}>
                        {shape === "rounded" ? "Rounded rectangle" : shape[0].toUpperCase() + shape.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 800 }}>
                  Color
                  <input
                    type="color"
                    value={selectedCanvasItem.fillColor || "#1B4F72"}
                    onChange={(e) => patchCanvasItem(selectedCanvasItem.id, { fillColor: e.target.value })}
                  />
                </label>
                <p style={{ margin: 0, fontSize: 11, color: "#64748b" }}>
                  On the page, drag the side handles to change width or height, and the corner handles to change both.
                </p>
              </>
            ) : selectedCanvasItem.tool === "calendar" ? (
              <>
                <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
                  Visitors pick an open day and time. The request is emailed to this Tradesman profile and saved as a lead.
                </p>
                <WebsiteCalendarSettingsPanel
                  value={settings.websiteCalendar ?? defaultWebsiteCalendarToolSettings()}
                  userId={userId}
                  onChange={(websiteCalendar) => setSettings((s) => ({ ...s, websiteCalendar }))}
                />
              </>
            ) : (
              <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
                This form emails the address on the client’s Tradesman profile and saves the message as a lead.
              </p>
            )}
            <button
              type="button"
              onClick={() => removeCanvasItem(selectedCanvasItem.id)}
              style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "#fff", fontWeight: 800, cursor: "pointer" }}
            >
              Remove
            </button>
          </div>
        ) : selectedTargetId && selectedKind === "image" ? (
          <div id="website-field-inspector" style={{ ...sectionCard, borderColor: "#2563eb", boxShadow: "0 0 0 1px rgba(37,99,235,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 900 }}>
                {selectedCanvasItem ? "Photo" : websiteEditTargetLabel(selectedTargetId)}
              </div>
              <button
                type="button"
                title="Deselect"
                aria-label="Deselect"
                onClick={() => onSelectTarget(null)}
                style={{
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  borderRadius: 6,
                  width: 28,
                  height: 28,
                  fontWeight: 800,
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            {selectedCanvasItem?.kind === "photo" && selectedCanvasItem.imageUrl ? (
              <img src={selectedCanvasItem.imageUrl} alt="" style={{ width: "100%", maxHeight: 120, objectFit: "cover", borderRadius: 8 }} />
            ) : selectedTargetId.startsWith("slot.") ? (
              (() => {
                const slotId = selectedTargetId.slice("slot.".length) as WebsiteImageSlotId
                const src = resolveWebsiteSlotImage(settings.imageSlots, slotId, settings.workPhotoUrls, settings.profilePhotoUrl)
                return src ? <img src={src} alt="" style={{ width: "100%", maxHeight: 120, objectFit: "cover", borderRadius: 8 }} /> : null
              })()
            ) : null}
            {selectedCanvasItem ? canvasPageScopeControl(selectedCanvasItem) : null}
            {selectedTargetId === "slot.background" ? (
            <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>
              Click the page photo (or the empty area behind your headlines) to keep this panel open. Grayscale and tint can be used together. Zoom and focus move the crop.
            </p>
            ) : !selectedCanvasItem ? (
            <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>
              Drag a photo from the tray below onto this slot, or clear it.
            </p>
            ) : null}
            {selectedCanvasItem ? (
              <div style={{ display: "grid", gap: 8 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={selectedStyle.showFieldBackground === true}
                    onChange={(e) =>
                      patchTextStyle(selectedTargetId, {
                        showFieldBackground: e.target.checked,
                        ...(e.target.checked && !selectedStyle.fieldBackgroundColor
                          ? { fieldBackgroundColor: "#ffffff" }
                          : {}),
                      })
                    }
                  />
                  Photo background panel
                </label>
                {selectedStyle.showFieldBackground ? (
                  <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                    Background color
                    <input
                      type="color"
                      value={selectedStyle.fieldBackgroundColor || "#ffffff"}
                      onChange={(e) => patchTextStyle(selectedTargetId, { fieldBackgroundColor: e.target.value })}
                      style={{ width: "100%", height: 34, borderRadius: 8, border: `1px solid ${theme.border}` }}
                    />
                  </label>
                ) : null}
              </div>
            ) : null}
            {selectedTargetId === "slot.background" ? (
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={settings.fixedBackground !== false}
                  onChange={(e) => setSettings((s) => ({ ...s, fixedBackground: e.target.checked }))}
                />
                Keep background fixed while the page scrolls
              </label>
            ) : null}
            {selectedTargetId !== "slot.background" ? (
            <>
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              Scale mode
              <select
                value={selectedStyle.scaleMode || (isWebsiteImageFreeScale(selectedStyle) ? "free" : "fixed")}
                onChange={(e) => {
                  const mode = e.target.value === "free" ? "free" : "fixed"
                  const n = selectedStyle.maxWidth ?? selectedStyle.imageSize ?? (selectedCanvasItem ? 200 : 120)
                  patchTextStyle(selectedTargetId, {
                    scaleMode: mode,
                    ...(mode === "fixed" ? { maxWidth: n, imageSize: n } : {}),
                  })
                }}
                style={field}
              >
                <option value="fixed">Fixed scale</option>
                <option value="free">Free scale</option>
              </select>
            </label>
            {isWebsiteImageFreeScale(selectedStyle) ? (
            <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
              Free scale: set width and height separately. The photo fills the box (may crop).
            </p>
            ) : null}
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              {isWebsiteImageFreeScale(selectedStyle) ? "Width" : "Size"} ({selectedStyle.maxWidth ?? selectedStyle.imageSize ?? 120}px)
              <input
                type="range"
                min={40}
                max={640}
                value={selectedStyle.maxWidth ?? selectedStyle.imageSize ?? (selectedCanvasItem ? 200 : 120)}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  const fixed = !isWebsiteImageFreeScale(selectedStyle)
                  patchTextStyle(selectedTargetId, fixed ? { imageSize: n, maxWidth: n } : { maxWidth: n })
                }}
              />
            </label>
            {isWebsiteImageFreeScale(selectedStyle) && (
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Height ({selectedStyle.imageSize ?? 150}px)
                <input
                  type="range"
                  min={40}
                  max={640}
                  value={selectedStyle.imageSize ?? 150}
                  onChange={(e) => patchTextStyle(selectedTargetId, { imageSize: Number(e.target.value) })}
                />
              </label>
            )}
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              Link to
              <select
                value={(selectedStyle.linkTarget as WebsiteBuiltInLinkTarget | undefined) || "none"}
                onChange={(e) => {
                  const value = e.target.value as WebsiteBuiltInLinkTarget
                  patchTextStyle(selectedTargetId, { linkTarget: value === "none" ? undefined : value })
                }}
                style={field}
              >
                {WEBSITE_BUILT_IN_LINK_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            </>
            ) : null}
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800 }}>Look</div>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Grayscale ({selectedStyle.grayscale ?? 0}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedStyle.grayscale ?? 0}
                  onChange={(e) => patchTextStyle(selectedTargetId, { grayscale: Number(e.target.value) })}
                />
              </label>
              <div style={{ fontSize: 11, fontWeight: 800 }}>Tint</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {brandSwatches.map((sw) => (
                  <button
                    key={`tint-${sw.label}`}
                    type="button"
                    title={sw.label}
                    onClick={() =>
                      patchTextStyle(selectedTargetId, {
                        tintColor: sw.color,
                        tintOpacity: selectedStyle.tintOpacity ?? 35,
                      })
                    }
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 8px",
                      borderRadius: 8,
                      border: `1px solid ${theme.border}`,
                      background: "#fff",
                      fontSize: 10,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ width: 12, height: 12, borderRadius: 999, background: sw.color }} />
                    {sw.label}
                  </button>
                ))}
              </div>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Tint color
                <input
                  type="color"
                  value={selectedStyle.tintColor || settings.theme.primaryColor}
                  onChange={(e) => patchTextStyle(selectedTargetId, { tintColor: e.target.value })}
                  style={{ width: "100%", height: 34, borderRadius: 8, border: `1px solid ${theme.border}` }}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Tint strength ({selectedStyle.tintOpacity ?? 0}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedStyle.tintOpacity ?? 0}
                  onChange={(e) => patchTextStyle(selectedTargetId, { tintOpacity: Number(e.target.value) })}
                />
              </label>
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800 }}>Crop</div>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Focus X ({selectedStyle.cropX ?? 50}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedStyle.cropX ?? 50}
                  onChange={(e) => patchTextStyle(selectedTargetId, { cropX: Number(e.target.value) })}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Focus Y ({selectedStyle.cropY ?? 50}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedStyle.cropY ?? 50}
                  onChange={(e) => patchTextStyle(selectedTargetId, { cropY: Number(e.target.value) })}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                Zoom ({selectedStyle.cropZoom ?? 100}%)
                <input
                  type="range"
                  min={50}
                  max={300}
                  value={selectedStyle.cropZoom ?? 100}
                  onChange={(e) => patchTextStyle(selectedTargetId, { cropZoom: Number(e.target.value) })}
                />
              </label>
            </div>
            {selectedTargetId !== "slot.background" ? (
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={selectedStyle.scrollFixed === true}
                onChange={(e) => patchTextStyle(selectedTargetId, { scrollFixed: e.target.checked })}
              />
              Fixed while scrolling
            </label>
            ) : null}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  if (selectedCanvasItem) {
                    setSettings((s) => ({
                      ...s,
                      canvasItems: s.canvasItems.map((c) =>
                        c.id === selectedCanvasItem.id ? { ...c, imageUrl: null } : c,
                      ),
                    }))
                  } else {
                    removeSelected()
                  }
                }}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Clear image
              </button>
              {selectedCanvasItem ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      removeCanvasItem(selectedCanvasItem.id)
                      setMessage("Field removed from the editor. Tap Save & publish to update the live site.")
                    }}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: "1px solid #fecaca",
                    background: "#fff1f2",
                    color: "#b91c1c",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  Remove field
                </button>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedTargetId(null)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div style={sectionCard}>
            <div style={{ fontSize: 12, fontWeight: 900 }}>Nothing selected</div>
            <p style={{ margin: 0, fontSize: 12, color: "#64748b", lineHeight: 1.45 }}>
              Click a field in the preview, then drag it — headlines, body copy, service/feature photos, and freeform
              items all move. Use Quick add for new text/photo fields you can place anywhere.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedTargetId("slot.background")
                setContextMenu(null)
              }}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                fontWeight: 800,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              Edit background photo
            </button>
          </div>
        )}

        <div style={sectionCard}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 800 }}>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
            />
            Publish live
          </label>
          <div style={{ fontSize: 11, color: "#0f766e", fontWeight: 700, wordBreak: "break-all" }}>
            {publicUrl || "Set business name in Account for a public URL"}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              disabled={saving}
              onClick={() => void persist({ ...settings, enabled: true })}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                border: "none",
                background: theme.primary,
                color: "#fff",
                fontWeight: 800,
                cursor: saving ? "wait" : "pointer",
              }}
            >
              {saving ? "Saving…" : "Save & publish"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveAsDraft()}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                color: EDITOR_INK,
                fontWeight: 800,
                cursor: saving ? "wait" : "pointer",
              }}
            >
              Save as draft
            </button>
            <button
              type="button"
              onClick={openPopoutPreview}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                color: EDITOR_INK,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Pop-out preview
            </button>
          </div>
          {message ? <p style={{ margin: 0, fontSize: 12, color: "#0f766e", fontWeight: 800 }}>{message}</p> : null}
          {error ? <p style={{ margin: 0, fontSize: 12, color: "#b91c1c", fontWeight: 800 }}>{error}</p> : null}
        </div>

        <details style={sectionCard}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>Quick add</summary>
          <div style={{ display: "grid", gap: 6 }}>
            {(
              [
                ["Add a text field", addTextField],
                ["Add photo field", addPhotoField],
                ["Add shape", () => addShapeField("rectangle")],
                ["Contact us", () => addToolField("contact")],
                ["Custom calendar", () => addToolField("calendar")],
                ["Add new sub-page", addSubPage],
              ] as const
            ).map(([label, fn]) => (
              <button
                key={label}
                type="button"
                onClick={fn}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: "#f8fafc",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                  textAlign: "left",
                  color: EDITOR_INK,
                }}
              >
                + {label}
              </button>
            ))}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 800 }}>Sub-pages</div>
            <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
              Right-click a name to rename it. Click a name to edit that page.
            </p>
            {subPageRows.length === 0 ? (
              <p style={{ margin: 0, fontSize: 11, color: "#64748b" }}>No sub-pages yet.</p>
            ) : (
              subPageRows.map((row) => {
                const selected = previewPage === row.id
                return (
                  <div
                    key={row.id}
                    onClick={() => {
                      if (renamingPageId === row.id) return
                      setPreviewPage(row.id)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      openPageRenameMenu(row.id, e.clientX, e.clientY)
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      minWidth: 0,
                      maxWidth: "100%",
                      padding: "7px 8px",
                      borderRadius: 8,
                      border: selected ? "2px solid #2563eb" : `1px solid ${theme.border}`,
                      background: selected ? "#dbeafe" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    {renamingPageId === row.id ? (
                      <input
                        autoFocus
                        defaultValue={row.title}
                        aria-label="Page name"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur()
                          else if (e.key === "Escape") {
                            e.currentTarget.dataset.cancel = "1"
                            setRenamingPageId(null)
                          }
                        }}
                        onBlur={(e) => {
                          if (e.currentTarget.dataset.cancel === "1") {
                            setRenamingPageId(null)
                            return
                          }
                          renameSubPage(row.id, e.currentTarget.value)
                          setRenamingPageId(null)
                        }}
                        style={{ ...field, fontSize: 12 }}
                      />
                    ) : (
                      <span className="wb-layer-label" style={{ fontSize: 12, fontWeight: 800, color: EDITOR_INK }}>
                        {row.title}
                      </span>
                    )}
                  </div>
                )
              })
            )}
            {previewPage.startsWith("custom:") ? (
              <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700, minWidth: 0 }}>
                Page text
                <textarea
                  rows={3}
                  value={settings.customPages.find((p) => `custom:${p.id}` === previewPage)?.body || ""}
                  onChange={(e) => {
                    const id = previewPage.slice("custom:".length)
                    setSettings((s) => ({
                      ...s,
                      customPages: s.customPages.map((p) => (p.id === id ? { ...p, body: e.target.value } : p)),
                    }))
                  }}
                  style={{ ...field, resize: "vertical", fontSize: 12 }}
                />
              </label>
            ) : null}
          </div>
          <div style={{ fontSize: 11, fontWeight: 800, marginTop: 4 }}>Add social media link</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {WEBSITE_SOCIAL_PLATFORM_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                onClick={() => addSocialPlatform(opt.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "5px 8px",
                  borderRadius: 8,
                  border: `1px solid ${theme.border}`,
                  background: "#fff",
                  cursor: "pointer",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <PlatformBadge id={opt.id} size={18} />
                {opt.label}
              </button>
            ))}
          </div>
          {Object.keys(settings.socialLinks).length > 0 ? (
            <div style={{ display: "grid", gap: 8 }}>
              {WEBSITE_SOCIAL_PLATFORM_OPTIONS.filter((opt) => opt.id in settings.socialLinks).map((opt) => (
                <label key={opt.id} style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <PlatformBadge id={opt.id} size={18} />
                    {opt.label} URL
                  </span>
                  <input
                    value={settings.socialLinks[opt.id] || ""}
                    onChange={(e) => setSocialUrl(opt.id, e.target.value)}
                    placeholder={opt.id === "nextdoor" ? "https://nextdoor.com/pages/…" : "https://…"}
                    style={field}
                  />
                </label>
              ))}
            </div>
          ) : null}
        </details>

        <details style={sectionCard}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>Top navigation bar</summary>
          <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Show or hide each piece of the top bar. Turn everything off to hide the bar.
          </p>
          {(
            [
              ["showLogo", "Logo"],
              ["showBusinessName", "Company name"],
              ["showHome", "Home"],
              ["showAbout", "About Us"],
              ["showContact", "Contact"],
              ["showCall", "Call button"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={navBar[key] !== false}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    navBar: { ...(s.navBar ?? defaultWebsiteNavBar()), [key]: e.target.checked },
                  }))
                }
              />
              {label}
            </label>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              Bar background
              <input
                type="color"
                value={navBar.backgroundColor || "#ffffff"}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    navBar: { ...(s.navBar ?? defaultWebsiteNavBar()), backgroundColor: e.target.value },
                  }))
                }
                style={{ width: "100%", height: 32, borderRadius: 8, border: `1px solid ${theme.border}` }}
              />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 700 }}>
              Bar text
              <input
                type="color"
                value={navBar.textColor || "#0f172a"}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    navBar: { ...(s.navBar ?? defaultWebsiteNavBar()), textColor: e.target.value },
                  }))
                }
                style={{ width: "100%", height: 32, borderRadius: 8, border: `1px solid ${theme.border}` }}
              />
            </label>
          </div>
        </details>

        <details style={sectionCard}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>Scroll bands</summary>
          <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Dark/light bars that scroll over the fixed background. Add, remove, recolor, or texture them.
          </p>
          {settings.scrollBands.map((band, idx) => (
            <div key={band.id} style={{ display: "grid", gap: 6, padding: 8, borderRadius: 8, border: `1px solid ${theme.border}` }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={band.enabled !== false}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      scrollBands: s.scrollBands.map((b, i) => (i === idx ? { ...b, enabled: e.target.checked } : b)),
                    }))
                  }
                />
                Visible
              </label>
              <input
                value={band.title}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    scrollBands: s.scrollBands.map((b, i) => (i === idx ? { ...b, title: e.target.value } : b)),
                  }))
                }
                placeholder="Band title"
                style={field}
              />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
                  Tone
                  <select
                    value={band.tone}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        scrollBands: s.scrollBands.map((b, i) =>
                          i === idx
                            ? { ...b, tone: e.target.value as WebsiteScrollBand["tone"] }
                            : b,
                        ),
                      }))
                    }
                    style={field}
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                    <option value="clear">Clear</option>
                  </select>
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
                  Color
                  <input
                    type="color"
                    value={band.backgroundColor || (band.tone === "light" ? "#ffffff" : "#000000")}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        scrollBands: s.scrollBands.map((b, i) =>
                          i === idx ? { ...b, backgroundColor: e.target.value } : b,
                        ),
                      }))
                    }
                    style={{ width: "100%", height: 32, borderRadius: 8, border: `1px solid ${theme.border}` }}
                  />
                </label>
              </div>
              <label style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
                Texture
                <select
                  value={band.texture || "none"}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      scrollBands: s.scrollBands.map((b, i) =>
                        i === idx
                          ? {
                              ...b,
                              texture: e.target.value === "none" ? undefined : (e.target.value as WebsiteScrollBand["texture"]),
                            }
                          : b,
                      ),
                    }))
                  }
                  style={field}
                >
                  {WEBSITE_BAND_TEXTURE_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
                Overlay ({band.overlayOpacity ?? 85}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={band.overlayOpacity ?? 85}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      scrollBands: s.scrollBands.map((b, i) =>
                        i === idx ? { ...b, overlayOpacity: Number(e.target.value) } : b,
                      ),
                    }))
                  }
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    scrollBands: s.scrollBands.filter((_, i) => i !== idx),
                  }))
                }
                style={{
                  justifySelf: "start",
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: "1px solid #fecaca",
                  background: "#fff1f2",
                  color: "#b91c1c",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: 11,
                }}
              >
                Remove band
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={settings.scrollBands.length >= 12}
            onClick={() =>
              setSettings((s) => ({
                ...s,
                scrollBands: [
                  ...s.scrollBands,
                  {
                    id: `band_${Date.now()}`,
                    title: "New band",
                    body: "",
                    tone: "dark",
                    enabled: true,
                  },
                ],
              }))
            }
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: `1px solid ${theme.border}`,
              background: "#f8fafc",
              fontWeight: 800,
              cursor: settings.scrollBands.length >= 12 ? "not-allowed" : "pointer",
            }}
          >
            + Add scroll band
          </button>
        </details>

        <details open style={sectionCard}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>
            Photos ({photoLibraryUrls.length}/{BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX})
          </summary>
          <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Upload photos here to see thumbnails. Large photos are resized automatically and saved to this library.
            Drag a thumbnail onto the page. Use × to remove a photo from this tray (also clears it from page slots that
            use it).
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <label
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: `1px dashed ${theme.border}`,
                background: "#fff",
                fontSize: 12,
                fontWeight: 800,
                cursor: photoLibraryUrls.length >= BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX ? "not-allowed" : "pointer",
              }}
            >
              {uploading ? "Uploading…" : "+ Photo"}
              <input
                type="file"
                accept="image/*,.heic,.heif,image/heic,image/heif"
                multiple
                hidden
                onChange={(e) => void onPhotoUpload(e)}
                disabled={uploading || photoLibraryUrls.length >= BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX}
              />
            </label>
            <label
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: `1px dashed ${theme.border}`,
                background: "#fff",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {uploadingLogo ? "Uploading…" : "Logo"}
              <input type="file" accept="image/*" hidden onChange={(e) => void onLogoUpload(e)} disabled={uploadingLogo} />
            </label>
            <label
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: `1px dashed ${theme.border}`,
                background: "#fff",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
              }}
              title="Browser tab icon (favicon)"
            >
              {uploadingFavicon ? "Uploading…" : "Browser icon"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico"
                hidden
                onChange={(e) => void onFaviconUpload(e)}
                disabled={uploadingFavicon}
              />
            </label>
          </div>
          {settings.faviconUrl || settings.profilePhotoUrl || contact.companyLogoUrl ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11, color: "#475569" }}>
              <img
                src={settings.faviconUrl || settings.profilePhotoUrl || contact.companyLogoUrl || ""}
                alt=""
                style={{ width: 28, height: 28, objectFit: "contain", borderRadius: 6, border: `1px solid ${theme.border}`, background: "#fff" }}
              />
              <span style={{ flex: 1 }}>
                Browser tab icon {settings.faviconUrl ? "(custom)" : "(uses logo until you upload one)"}
              </span>
              {settings.faviconUrl ? (
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, faviconUrl: null }))}
                  style={{
                    padding: "4px 8px",
                    borderRadius: 6,
                    border: `1px solid ${theme.border}`,
                    background: "#fff",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Clear
                </button>
              ) : null}
            </div>
          ) : null}
          {photoLibraryUrls.length ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: 8,
                maxHeight: 360,
                overflowY: "auto",
                padding: 4,
                background: "#f8fafc",
                borderRadius: 10,
                border: `1px solid ${theme.border}`,
              }}
            >
              {photoLibraryUrls.map((url) => (
                <div key={url} style={{ position: "relative" }}>
                  <img
                    src={url}
                    alt=""
                    draggable
                    onDragStart={(e) => onPhotoDragStart(url, e)}
                    title="Drag onto the preview"
                    style={{
                      width: "100%",
                      aspectRatio: "1",
                      height: 88,
                      objectFit: "cover",
                      borderRadius: 8,
                      border:
                        settings.imageSlots.background === url ? "2px solid #c81e1e" : `1px solid ${theme.border}`,
                      cursor: "grab",
                      display: "block",
                      background: "#fff",
                    }}
                  />
                  <button
                    type="button"
                    title="Remove photo from this tray"
                    onClick={() => removeWorkPhoto(url)}
                    style={{
                      position: "absolute",
                      top: 4,
                      right: 4,
                      width: 22,
                      height: 22,
                      border: "none",
                      borderRadius: 999,
                      background: "rgba(15,23,42,0.88)",
                      color: "#fff",
                      fontSize: 15,
                      fontWeight: 800,
                      lineHeight: 1,
                      padding: 0,
                      cursor: "pointer",
                    }}
                  >
                    ×
                  </button>
                  <button
                    type="button"
                    title="Use as fixed page background"
                    onClick={() => assignSlot("background", url)}
                    style={{
                      position: "absolute",
                      left: 4,
                      right: 28,
                      bottom: 4,
                      border: "none",
                      borderRadius: 4,
                      background: "rgba(15,23,42,0.82)",
                      color: "#fff",
                      fontSize: 9,
                      fontWeight: 800,
                      padding: "2px 0",
                      cursor: "pointer",
                    }}
                  >
                    BG
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 11, color: "#64748b" }}>No photos yet — click + Photo to add thumbnails.</p>
          )}
          <div style={{ fontSize: 12, fontWeight: 900, color: EDITOR_INK, marginTop: 8 }}>Stationary background</div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700, color: EDITOR_INK }}>
            <input
              type="checkbox"
              checked={settings.fixedBackground !== false}
              onChange={(e) => setSettings((s) => ({ ...s, fixedBackground: e.target.checked }))}
            />
            Keep background photo fixed while bars scroll over it
          </label>
        </details>

        <details open style={sectionCard}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900, color: EDITOR_INK }}>Layers</summary>
          <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Layers on {previewPageLabel}. Top of this list sits in front when pieces overlap. Dragging on the page still moves them.
          </p>
          <div style={{ display: "grid", gap: 6 }}>
            {layerIdsFor(settings).map((id) => {
              const canvasId = id.startsWith("canvas.") ? id.slice("canvas.".length) : ""
              const item = canvasId ? settings.canvasItems.find((c) => c.id === canvasId) : undefined
              const slotId = id.startsWith("slot.") ? (id.slice("slot.".length) as WebsiteImageSlotId) : null
              const sectionId = id.startsWith("section.") ? id.slice("section.".length) : ""
              const label = item
                ? item.kind === "text"
                  ? (item.text || "Text").replace(/\s+/g, " ").trim().slice(0, 42) || "Text"
                  : item.kind === "shape"
                    ? item.shape === "circle"
                      ? "Circle"
                      : item.shape === "triangle"
                        ? "Triangle"
                        : item.shape === "rounded"
                          ? "Rounded shape"
                          : "Rectangle"
                    : item.kind === "tool"
                      ? item.tool === "calendar"
                        ? "Custom calendar"
                        : "Contact us form"
                      : item.imageUrl
                        ? "Photo"
                        : "Empty photo"
                : id === "slot.background"
                  ? "Page background"
                  : slotId
                    ? WEBSITE_IMAGE_SLOT_OPTIONS.find((slot) => slot.id === slotId)?.label ?? slotId
                    : sectionId
                      ? WEBSITE_HOME_SECTION_OPTIONS.find((opt) => opt.id === sectionId)?.label ?? sectionId
                      : websiteEditTargetLabel(id)
              const thumb = item?.kind === "photo" ? item.imageUrl : slotId ? resolveWebsiteSlotImage(settings.imageSlots, slotId, settings.workPhotoUrls, settings.profilePhotoUrl) : null
              const swatch = item?.kind === "shape" ? item.fillColor || "#1B4F72" : ""
              return (
                <div
                  key={id}
                  className="wb-layer-row"
                  onClick={() => selectLayer(id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: selectedTargetId === id ? "2px solid #2563eb" : `1px solid ${theme.border}`,
                    background: selectedTargetId === id ? "#dbeafe" : "#fff",
                    boxShadow: selectedTargetId === id ? "0 0 0 3px rgba(37,99,235,0.2)" : undefined,
                    cursor: "pointer",
                  }}
                >
                  {thumb ? (
                    <img src={thumb} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: swatch ? 6 : 6, flexShrink: 0 }} />
                  ) : swatch ? (
                    <span style={{ width: 36, height: 36, borderRadius: item?.shape === "circle" ? "50%" : 6, background: swatch, flexShrink: 0 }} />
                  ) : (
                    <span style={{ width: 36, height: 36, borderRadius: 6, background: "#e2e8f0", flexShrink: 0 }} />
                  )}
                  <span className="wb-layer-label" style={{ fontSize: 12, fontWeight: 800, color: EDITOR_INK }}>{label}</span>
                  <span className="wb-layer-actions">
                  <button type="button" title="Bring forward" onClick={(e) => { e.stopPropagation(); moveLayer(id, -1) }} style={{ border: "none", background: "transparent", cursor: "pointer", color: EDITOR_INK, fontWeight: 900, padding: "2px 4px" }}>↑</button>
                  <button type="button" title="Send backward" onClick={(e) => { e.stopPropagation(); moveLayer(id, 1) }} style={{ border: "none", background: "transparent", cursor: "pointer", color: EDITOR_INK, fontWeight: 900, padding: "2px 4px" }}>↓</button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); openFieldInspector(id) }} style={{ border: `1px solid ${theme.border}`, background: "#fff", borderRadius: 6, padding: "2px 6px", cursor: "pointer", color: EDITOR_INK, fontWeight: 800, fontSize: 11 }}>Edit</button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (item) removeCanvasItem(item.id)
                      else if (sectionId) setSettings((s) => hideSectionFromSettings(s, sectionId as WebsiteHomeSectionId))
                      else if (slotId) {
                        assignSlot(slotId, null)
                        setSettings((s) => hideWebsiteEditTarget(s, id, previewDevice))
                      } else {
                        setSettings((s) => hideWebsiteEditTarget(s, id, previewDevice))
                      }
                      if (selectedTargetId === id) setSelectedTargetId(null)
                    }}
                    style={{ border: `1px solid ${theme.border}`, background: "#fff", borderRadius: 6, padding: "2px 6px", cursor: "pointer", color: EDITOR_INK, fontWeight: 800, fontSize: 11 }}
                  >
                    Remove
                  </button>
                  </span>
                </div>
              )
            })}
          </div>
          {previewPage === "home" ? (
            <>
          <div style={{ fontSize: 12, fontWeight: 900, color: EDITOR_INK, marginTop: 10 }}>Add / restore sections</div>
          {hiddenSections.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>All sections are on the page.</p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {hiddenSections.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings((s) => showSectionInSettings(s, opt.id as WebsiteHomeSectionId))}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 999,
                    border: `1px solid ${theme.border}`,
                    background: "#fff",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  + {opt.label}
                </button>
              ))}
            </div>
          )}
            </>
          ) : null}
          <div style={{ fontSize: 12, fontWeight: 900, color: EDITOR_INK, marginTop: 10 }}>Hidden fields</div>
          {hiddenFields.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
              Right-click any headline, tagline, or button → Remove field. Restore it here.
            </p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {hiddenFields.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSettings((s) => showWebsiteEditTarget(s, id, previewDevice))}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 999,
                    border: `1px solid ${theme.border}`,
                    background: "#fff",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  + {websiteEditTargetLabel(id)}
                </button>
              ))}
            </div>
          )}
        </details>

        <details style={sectionCard}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>Brand colors</summary>
          <p style={{ margin: 0, fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Primary, Accent, and Secondary appear on selected text/images. Add extra colors, or randomize.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            {(
              [
                ["primaryColor", "Primary"],
                ["accentColor", "Accent"],
                ["secondaryColor", "Secondary"],
              ] as const
            ).map(([key, name]) => (
              <label key={key} style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
                {name}
                <input
                  type="color"
                  value={settings.theme[key]}
                  onChange={(e) => setSettings((s) => ({ ...s, theme: { ...s.theme, [key]: e.target.value } }))}
                  style={{ width: "100%", height: 32, borderRadius: 8, border: `1px solid ${theme.border}` }}
                />
              </label>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
              Field background
              <input
                type="color"
                value={settings.theme.fieldBackgroundColor}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, theme: { ...s.theme, fieldBackgroundColor: e.target.value } }))
                }
                style={{ width: "100%", height: 32, borderRadius: 8, border: `1px solid ${theme.border}` }}
              />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 10, fontWeight: 700 }}>
              Default text
              <input
                type="color"
                value={settings.theme.fontColor}
                onChange={(e) => setSettings((s) => ({ ...s, theme: { ...s.theme, fontColor: e.target.value } }))}
                style={{ width: "100%", height: 32, borderRadius: 8, border: `1px solid ${theme.border}` }}
              />
            </label>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            {(settings.theme.customColors ?? []).map((c, i) => (
              <button
                key={`${c}-${i}`}
                type="button"
                title="Remove custom color"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    theme: {
                      ...s.theme,
                      customColors: (s.theme.customColors ?? []).filter((_, idx) => idx !== i),
                    },
                  }))
                }
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  border: `2px solid ${theme.border}`,
                  background: c,
                  cursor: "pointer",
                }}
              />
            ))}
            <button
              type="button"
              onClick={() => {
                const hex = `#${Math.floor(Math.random() * 0xffffff)
                  .toString(16)
                  .padStart(6, "0")}`
                setSettings((s) => ({
                  ...s,
                  theme: {
                    ...s.theme,
                    customColors: [...(s.theme.customColors ?? []), hex].slice(0, 12),
                  },
                }))
              }}
              style={{
                padding: "6px 10px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: "#fff",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              + Add color
            </button>
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, theme: randomizeBusinessProfileTheme(s.theme) }))}
              style={{
                padding: "6px 10px",
                borderRadius: 8,
                border: `1px solid ${theme.border}`,
                background: "#f8fafc",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Randomize
            </button>
          </div>
        </details>

        {!showTemplatesAtTop ? renderTemplatesCard(true) : null}

        <details style={sectionCard} open={dnsOpen} onToggle={(e) => setDnsOpen((e.target as HTMLDetailsElement).open)}>
          <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 900 }}>Custom domain / DNS</summary>
          <p style={{ margin: "10px 0 0", fontSize: 12, color: "#334155", lineHeight: 1.5 }}>
            Put the <strong>customer’s public domain</strong> here (example: <code>www.hairplumbing.com</code>).
            Saving in this editor updates the live Tradesman-hosted site immediately — there is no separate “push to
            Vercel” step for content.
          </p>
          <p style={{ margin: "8px 0 0", fontSize: 12, color: "#334155", lineHeight: 1.5 }}>
            <strong>Important:</strong> add <code>hairplumbing.com</code> / <code>www.hairplumbing.com</code> on the{" "}
            <strong>Tradesman</strong> Vercel project (this app — tradesman-us.com), not the old static{" "}
            <code>hair-plumbing.vercel.app</code> project. That static project is only a leftover Design.com shell.
            Point Squarespace DNS at the Tradesman project so visitors see what you edit here.
          </p>
          <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700, marginTop: 10 }}>
            Customer domain
            <input
              value={settings.customDomain}
              onChange={(e) => setSettings((s) => ({ ...s, customDomain: e.target.value }))}
              placeholder="www.hairplumbing.com"
              style={field}
            />
          </label>
          <pre
            style={{
              margin: 0,
              whiteSpace: "pre-wrap",
              fontSize: 11,
              background: "#f1f5f9",
              padding: 10,
              borderRadius: 8,
              color: "#334155",
            }}
          >
            {`At Squarespace (or their DNS host) for hairplumbing.com:

A record (apex) → ${VERCEL_DNS_INSTRUCTIONS.apexA}
CNAME www → ${VERCEL_DNS_INSTRUCTIONS.wwwCname}
  (or CNAME www → cname.vercel-dns.com)

In Vercel → Tradesman project → Settings → Domains:
  add hairplumbing.com and www.hairplumbing.com

${VERCEL_DNS_INSTRUCTIONS.note}

Editor save → Supabase profile → public site.
Custom domain only routes that same published site to their brand URL.

Working URL today: ${slug ? businessWebProfilePublicUrl(slug, typeof window !== "undefined" ? window.location.origin : undefined) : "https://www.tradesman-us.com/hair-plumbing"}`}
          </pre>
        </details>

      </aside>

      <main className="wb-preview" style={{ background: "#0f172a" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 14px",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
            flexShrink: 0,
            zIndex: 5,
            background: "rgba(15,23,42,0.96)",
          }}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(
              [
                ["home", "Home"],
                ["about", settings.subPages.about.title || "About"],
                ["contact", settings.subPages.contact.title || "Contact"],
              ] as const
            ).map(([id, name]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreviewPage(id)}
                onContextMenu={(e) => {
                  if (id === "home") return
                  e.preventDefault()
                  openPageRenameMenu(id, e.clientX, e.clientY)
                }}
                style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: previewPage === id ? "2px solid #fbbf24" : "1px solid rgba(255,255,255,0.25)",
                  background: previewPage === id ? "rgba(251,191,36,0.15)" : "transparent",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                  maxWidth: 160,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {name}
              </button>
            ))}
            {settings.customPages.filter((p) => p.enabled !== false).map((page) => {
              const id = `custom:${page.id}` as WebsitePublicPageId
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => setPreviewPage(id)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    openPageRenameMenu(id, e.clientX, e.clientY)
                  }}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 8,
                    border: previewPage === id ? "2px solid #fbbf24" : "1px solid rgba(255,255,255,0.25)",
                    background: previewPage === id ? "rgba(251,191,36,0.15)" : "transparent",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer",
                    maxWidth: 160,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {page.title || "Page"}
                </button>
              )
            })}
          </div>
          <p style={{ margin: "8px 0 4px", fontSize: 11, color: "rgba(255,255,255,0.72)", lineHeight: 1.4, maxWidth: 720 }}>
            Fields set to Home and all subpages share the same spot from the top of the page. About and Contact now
            have extra canvas below the built-in blocks so you can add more photos and text. Powered by Tradesman is
            hidden in this editor and prints at the bottom of each live page.
          </p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={openPopoutPreview}
              style={{
                padding: "7px 12px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.25)",
                background: "rgba(255,255,255,0.08)",
                color: "#fff",
                fontWeight: 800,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Pop-out
            </button>
            {(
              [
                ["desktop", "Desktop"],
                ["mobile", "Mobile"],
              ] as const
            ).map(([id, name]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreviewDevice(id)}
                style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: previewDevice === id ? "2px solid #fbbf24" : "1px solid rgba(255,255,255,0.25)",
                  background: previewDevice === id ? "rgba(251,191,36,0.15)" : "transparent",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 11, color: "rgba(255,255,255,0.72)", lineHeight: 1.4 }}>
            {previewDevice === "mobile"
              ? "Editing the Mobile layout. Moves and style changes here stay on phones and do not change Desktop."
              : "Editing the Desktop layout. Moves and style changes here stay on wide screens and do not change Mobile."}
          </p>
        </div>

        <div
          className="wb-preview-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflow: "auto",
            boxSizing: "border-box",
            background: "#0b1220",
          }}
        >
          {previewDevice === "mobile" ? (
            <div className="wb-phone-stage">
              <div className="wb-phone-frame">
                <div className="wb-phone-screen">
                  <BusinessProfilePublicSite
                    data={previewData}
                    previewMode
                    layoutViewport="mobile"
                    activePage={previewPage}
                    onNavigatePage={setPreviewPage}
                    editor={previewEditor}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                width: WEBSITE_FREEFORM_DESIGN_WIDTH,
                minWidth: WEBSITE_FREEFORM_DESIGN_WIDTH,
                minHeight: "100%",
                margin: "0 auto",
                background: "#111",
                position: "relative",
              }}
            >
              <BusinessProfilePublicSite
                data={previewData}
                previewMode
                layoutViewport="desktop"
                activePage={previewPage}
                onNavigatePage={setPreviewPage}
                editor={previewEditor}
              />
            </div>
          )}
        </div>

        {pageMenu ? (
          <div
            role="menu"
            data-wb-context-menu
            style={{
              position: "fixed",
              left: pageMenu.x,
              top: pageMenu.y,
              zIndex: 80,
              minWidth: 140,
              background: "#fff",
              border: "1px solid #94a3b8",
              borderRadius: 6,
              boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
              padding: 4,
            }}
          >
            <button
              type="button"
              onClick={() => {
                const id = pageMenu.pageId
                setPageMenu(null)
                setPreviewPage(id)
                setRenamingPageId(id)
              }}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                border: "none",
                background: "transparent",
                padding: "8px 10px",
                borderRadius: 4,
                cursor: "pointer",
                fontWeight: 800,
                fontSize: 13,
                color: EDITOR_INK,
              }}
            >
              Rename
            </button>
            {pageMenu.pageId.startsWith("custom:") ? (
              <button
                type="button"
                onClick={() => {
                  const id = pageMenu.pageId.slice("custom:".length)
                  setSettings((s) => ({ ...s, customPages: s.customPages.filter((p) => p.id !== id) }))
                  if (previewPage === pageMenu.pageId) setPreviewPage("home")
                  setPageMenu(null)
                }}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  border: "none",
                  background: "transparent",
                  padding: "8px 10px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontWeight: 800,
                  fontSize: 13,
                  color: "#b91c1c",
                }}
              >
                Remove page
              </button>
            ) : null}
          </div>
        ) : null}

        {contextMenu ? (
          <div
            role="menu"
            data-wb-context-menu
            style={{
              position: "fixed",
              left: contextMenu.x,
              top: contextMenu.y,
              zIndex: 80,
              minWidth: 168,
              maxWidth: 240,
              background: "#ffffff",
              border: "1px solid #94a3b8",
              borderRadius: 6,
              boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
              padding: 4,
              color: "#0f172a",
              fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "6px 10px",
                border: "none",
                background: "transparent",
                borderRadius: 4,
                fontWeight: 650,
                fontSize: 12.5,
                lineHeight: 1.35,
                cursor: "pointer",
                color: "#0f172a",
              }}
              onClick={() => {
                setSelectedTargetId(contextMenu.targetId)
                setContextMenu(null)
              }}
            >
              Edit “{websiteEditTargetLabel(contextMenu.targetId)}”
            </button>
            {websiteEditTargetKind(contextMenu.targetId) === "text" ||
            resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "text" ? (
              <>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const cur = layoutStyles[id]?.fontSize || "22px"
                    const idx = WEBSITE_FONT_SIZE_OPTIONS.indexOf(cur as (typeof WEBSITE_FONT_SIZE_OPTIONS)[number])
                    const next = WEBSITE_FONT_SIZE_OPTIONS[Math.min(WEBSITE_FONT_SIZE_OPTIONS.length - 1, Math.max(0, idx) + 1)]
                    patchTextStyle(id, { fontSize: next })
                    setContextMenu(null)
                  }}
                >
                  Larger text
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const cur = layoutStyles[id]?.fontSize || "22px"
                    const idx = WEBSITE_FONT_SIZE_OPTIONS.indexOf(cur as (typeof WEBSITE_FONT_SIZE_OPTIONS)[number])
                    const next = WEBSITE_FONT_SIZE_OPTIONS[Math.max(0, (idx < 0 ? 4 : idx) - 1)]
                    patchTextStyle(id, { fontSize: next })
                    setContextMenu(null)
                  }}
                >
                  Smaller text
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    patchTextStyle(contextMenu.targetId, { offsetX: 0, offsetY: 0 })
                    setContextMenu(null)
                  }}
                >
                  Reset position
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const on = layoutStyles[id]?.scrollFixed === true
                    patchTextStyle(id, { scrollFixed: !on })
                    setContextMenu(null)
                  }}
                >
                  {layoutStyles[contextMenu.targetId]?.scrollFixed
                    ? "Unpin (scroll with page)"
                    : "Pin (fixed while scrolling)"}
                </button>
              </>
            ) : null}
            {resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "image" ? (
              <>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const curFree = isWebsiteImageFreeScale(layoutStyles[id])
                    const n = layoutStyles[id]?.maxWidth ?? layoutStyles[id]?.imageSize ?? 120
                    patchTextStyle(id, curFree
                      ? { scaleMode: "fixed", maxWidth: n, imageSize: n }
                      : { scaleMode: "free" })
                    setSelectedTargetId(id)
                    setContextMenu(null)
                  }}
                >
                  {isWebsiteImageFreeScale(layoutStyles[contextMenu.targetId])
                    ? "Use fixed scale"
                    : "Use free scale"}
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const cur = layoutStyles[id]?.imageSize ?? layoutStyles[id]?.maxWidth ?? 120
                    patchTextStyle(id, { imageSize: Math.min(640, cur + 24), maxWidth: Math.min(640, cur + 24) })
                    setContextMenu(null)
                  }}
                >
                  Larger image
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const cur = layoutStyles[id]?.imageSize ?? layoutStyles[id]?.maxWidth ?? 120
                    patchTextStyle(id, { imageSize: Math.max(40, cur - 24), maxWidth: Math.max(40, cur - 24) })
                    setContextMenu(null)
                  }}
                >
                  Smaller image
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    setSelectedTargetId(contextMenu.targetId)
                    setContextMenu(null)
                    setMessage("Adjust crop focus and zoom in the left inspector.")
                  }}
                >
                  Crop…
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    patchTextStyle(id, {
                      tintColor: settings.theme.primaryColor,
                      tintOpacity: Math.min(100, (layoutStyles[id]?.tintOpacity ?? 0) + 20 || 35),
                    })
                    setSelectedTargetId(id)
                    setContextMenu(null)
                  }}
                >
                  Tint…
                </button>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 10px",
                    border: "none",
                    background: "transparent",
                    borderRadius: 4,
                    fontWeight: 650,
                    fontSize: 12.5,
                    lineHeight: 1.35,
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                  onClick={() => {
                    const id = contextMenu.targetId
                    const on = layoutStyles[id]?.scrollFixed === true
                    patchTextStyle(id, { scrollFixed: !on })
                    setSelectedTargetId(id)
                    setContextMenu(null)
                  }}
                >
                  {layoutStyles[contextMenu.targetId]?.scrollFixed
                    ? "Unpin (scroll with page)"
                    : "Pin (fixed while scrolling)"}
                </button>
              </>
            ) : null}
            {(resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "section" ||
              resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "image" ||
              getCanvasItemIdFromTarget(contextMenu.targetId) ||
              resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "text") && (
              <button
                type="button"
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "8px 10px",
                  border: "none",
                  background: "transparent",
                  borderRadius: 6,
                  fontWeight: 700,
                  color: "#b91c1c",
                  cursor: "pointer",
                }}
                onClick={() => {
                  const tid = contextMenu.targetId
                  setContextMenu(null)
                  const canvasId = getCanvasItemIdFromTarget(tid)
                  if (canvasId) {
                    removeCanvasItem(canvasId)
                    return
                  }
                  const sectionId = sectionIdFromEditTarget(tid)
                  if (sectionId) {
                    setSettings((s) => hideSectionFromSettings(s, sectionId))
                    setSelectedTargetId(null)
                    return
                  }
                  if (tid.startsWith("slot.")) {
                    assignSlot(tid.slice("slot.".length) as WebsiteImageSlotId, null)
                    setSelectedTargetId(null)
                    return
                  }
                  setSettings((s) => hideWebsiteEditTarget(s, tid, previewDevice))
                  setSelectedTargetId(null)
                }}
              >
                {getCanvasItemIdFromTarget(contextMenu.targetId)
                  ? "Remove field"
                  : resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "image"
                    ? "Clear image"
                    : resolveWebsiteEditTargetKind(contextMenu.targetId, settings.canvasItems) === "section"
                      ? "Remove section"
                      : "Remove field"}
              </button>
            )}
          </div>
        ) : null}
      </main>
    </div>
  )
}
