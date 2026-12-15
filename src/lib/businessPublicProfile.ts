import { normalizePlatformEmailSlug } from "./platformEmailSlug"

export const BUSINESS_PUBLIC_PROFILE_META_KEY = "business_public_profile_v1"
export const BUSINESS_WEB_PROFILE_TAGLINE_MAX = 120
export const BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX = 48

export type BusinessPublicEmailSource = "tradesman" | "custom"

export type BusinessProfileTemplateId = "classic" | "hero" | "split" | "gallery" | "showcase" | "hair_plumbing"

export type BusinessProfileTheme = {
  primaryColor: string
  secondaryColor: string
  fieldBackgroundColor: string
  fontColor: string
  /** Accent line (e.g. red “honest work” tag on Hair Plumbing). */
  accentColor: string
  /** Extra brand colors the customer can name/use in the editor. */
  customColors?: string[]
}

export type WebsiteNavBarSettings = {
  showLogo: boolean
  showBusinessName: boolean
  showHome: boolean
  showAbout: boolean
  showContact: boolean
  showCall: boolean
  /** Optional bar background override. */
  backgroundColor?: string
  textColor?: string
}

export function defaultWebsiteNavBar(): WebsiteNavBarSettings {
  return {
    showLogo: true,
    showBusinessName: true,
    showHome: true,
    showAbout: true,
    showContact: true,
    showCall: true,
  }
}

export function parseWebsiteNavBar(raw: unknown): WebsiteNavBarSettings {
  const base = defaultWebsiteNavBar()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  return {
    showLogo: o.showLogo !== false,
    showBusinessName: o.showBusinessName !== false,
    showHome: o.showHome !== false,
    showAbout: o.showAbout !== false,
    showContact: o.showContact !== false,
    showCall: o.showCall !== false,
    backgroundColor:
      typeof o.backgroundColor === "string" && /^#[0-9a-fA-F]{6}$/.test(o.backgroundColor.trim())
        ? o.backgroundColor.trim().toLowerCase()
        : undefined,
    textColor:
      typeof o.textColor === "string" && /^#[0-9a-fA-F]{6}$/.test(o.textColor.trim())
        ? o.textColor.trim().toLowerCase()
        : undefined,
  }
}

export type WebsiteBandTexture = "none" | "noise" | "dots" | "lines" | "gradient"

export type WebsiteScrollBandTone = "dark" | "light" | "clear"

export type WebsiteScrollBand = {
  id: string
  title: string
  body: string
  tone: WebsiteScrollBandTone
  /** When false, band is hidden on the home page. */
  enabled?: boolean
  /** Optional solid/override background. */
  backgroundColor?: string
  texture?: WebsiteBandTexture
  /** 0–100 overlay strength when texture/tint applied. */
  overlayOpacity?: number
}

/** Saved draft snapshots selectable from the Templates menu. */
export type WebsiteSavedDraft = {
  id: string
  name: string
  savedAt: string
  /** Partial settings snapshot (template + content). */
  snapshot: Record<string, unknown>
}

/** Where uploaded photos can be placed on Hair Plumbing–style layouts. */
export const WEBSITE_IMAGE_SLOT_OPTIONS = [
  { id: "background", label: "Fixed background", hint: "Stays put while horizontal bars scroll over it" },
  { id: "hero", label: "Hero spotlight", hint: "Optional hero overlay image (falls back to background)" },
  { id: "feature_1", label: "Feature strip · left", hint: "Small image in the about bar" },
  { id: "feature_2", label: "Feature strip · right", hint: "Small image in the about bar" },
  { id: "service_1", label: "Service card 1", hint: "First “Specialize In” card photo" },
  { id: "service_2", label: "Service card 2", hint: "Second service card photo" },
  { id: "service_3", label: "Service card 3", hint: "Third service card photo" },
] as const

export type WebsiteImageSlotId = (typeof WEBSITE_IMAGE_SLOT_OPTIONS)[number]["id"]

export type WebsiteImageSlots = Partial<Record<WebsiteImageSlotId, string>>

/** Title + body cards used in Classic feature strip / service trio (editable in preview). */
export type WebsiteContentCard = {
  id: string
  title: string
  body: string
}

/** Built-in destinations for CTA / text links in the editor (no free-form URLs required). */
export const WEBSITE_BUILT_IN_LINK_OPTIONS = [
  { id: "none", label: "No link" },
  { id: "home", label: "Home page" },
  { id: "about", label: "About page" },
  { id: "contact", label: "Contact page" },
  { id: "phone", label: "Call phone" },
  { id: "email", label: "Send email" },
] as const

export type WebsiteBuiltInLinkTarget = (typeof WEBSITE_BUILT_IN_LINK_OPTIONS)[number]["id"]

export const WEBSITE_SOCIAL_PLATFORM_OPTIONS = [
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "google", label: "Google Business" },
  { id: "yelp", label: "Yelp" },
  { id: "nextdoor", label: "Nextdoor" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "x", label: "X" },
  { id: "linkedin", label: "LinkedIn" },
] as const

export type WebsiteSocialPlatformId = (typeof WEBSITE_SOCIAL_PLATFORM_OPTIONS)[number]["id"]

export type WebsiteSocialLinks = Partial<Record<WebsiteSocialPlatformId, string>>

export const WEBSITE_SHAPE_KINDS = ["rectangle", "rounded", "circle", "triangle"] as const
export type WebsiteShapeKind = (typeof WEBSITE_SHAPE_KINDS)[number]

export const WEBSITE_CALENDAR_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const
export type WebsiteCalendarDay = (typeof WEBSITE_CALENDAR_DAYS)[number]

export const WEBSITE_CALENDAR_DAY_OPTIONS: Array<{ id: WebsiteCalendarDay; label: string }> = [
  { id: "sun", label: "Sun" },
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
]

export const WEBSITE_CALENDAR_REQUIRED_FIELDS = [
  "full_name",
  "email",
  "phone",
  "address",
  "secondary_time",
] as const
export type WebsiteCalendarRequiredField = (typeof WEBSITE_CALENDAR_REQUIRED_FIELDS)[number]

export const WEBSITE_CALENDAR_REQUIRED_FIELD_OPTIONS: Array<{ id: WebsiteCalendarRequiredField; label: string }> = [
  { id: "full_name", label: "Full name" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone number" },
  { id: "address", label: "Address" },
  { id: "secondary_time", label: "Secondary time" },
]

/** Availability and booking fields for the website Custom Calendar tool. */
export type WebsiteCalendarToolSettings = {
  jobTypeDescription: string
  jobTypeId: string | null
  days: WebsiteCalendarDay[]
  startTime: string
  endTime: string
  slotMinutes: number
  requiredFields: WebsiteCalendarRequiredField[]
}

/** Freeform photo/text/shape/tool blocks clients can place anywhere on Classic / Showcase. */
export type WebsiteCanvasItem = {
  id: string
  kind: "text" | "photo" | "shape" | "tool"
  /** Text content when kind === "text". */
  text?: string
  /** Image URL when kind === "photo". */
  imageUrl?: string | null
  /**
   * Pages this item appears on. Missing/empty = every page (legacy).
   * New items default to the page being edited.
   */
  pages?: WebsitePublicPageId[]
  shape?: WebsiteShapeKind
  fillColor?: string
  tool?: "contact" | "calendar"
}

/** Max freeform fields per site (text + photos). */
export const WEBSITE_CANVAS_ITEMS_MAX = 48

/** Editor canvas floor so Home / About / Contact share enough room for extra fields. */
export const WEBSITE_EDITOR_PAGE_CANVAS_MIN_PX = 2600

export function parseWebsiteCanvasItems(raw: unknown): WebsiteCanvasItem[] {
  if (!Array.isArray(raw)) return []
  const out: WebsiteCanvasItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const o = item as Record<string, unknown>
    const id =
      typeof o.id === "string" && o.id.trim()
        ? o.id.trim().replace(/[^a-z0-9_-]/gi, "").slice(0, 40)
        : ""
    if (!id) continue
    const kind =
      o.kind === "photo" ? "photo" : o.kind === "shape" ? "shape" : o.kind === "tool" ? "tool" : o.kind === "text" ? "text" : null
    if (!kind) continue
    const shape: WebsiteShapeKind =
      o.shape === "rounded" || o.shape === "circle" || o.shape === "triangle" || o.shape === "rectangle" ? o.shape : "rectangle"
    const fillColor = typeof o.fillColor === "string" && /^#[0-9a-fA-F]{6}$/.test(o.fillColor.trim()) ? o.fillColor.trim() : "#1B4F72"
    const tool = o.tool === "calendar" ? "calendar" : "contact"
    out.push({
      id,
      kind,
      text: typeof o.text === "string" ? o.text.slice(0, 2000) : kind === "text" ? "New text" : undefined,
      imageUrl: typeof o.imageUrl === "string" && o.imageUrl.trim() ? o.imageUrl.trim().slice(0, 800) : null,
      pages: Array.isArray(o.pages)
        ? o.pages.map(parseWebsitePublicPageId).filter((p): p is WebsitePublicPageId => p != null).slice(0, 12)
        : undefined,
      shape: kind === "shape" ? shape : undefined,
      fillColor: kind === "shape" ? fillColor : undefined,
      tool: kind === "tool" ? tool : undefined,
    })
    if (out.length >= WEBSITE_CANVAS_ITEMS_MAX) break
  }
  return out
}

export function defaultWebsiteCalendarToolSettings(): WebsiteCalendarToolSettings {
  return {
    jobTypeDescription: "",
    jobTypeId: null,
    days: ["mon", "tue", "wed", "thu", "fri"],
    startTime: "08:00",
    endTime: "17:00",
    slotMinutes: 60,
    requiredFields: ["full_name", "email", "phone"],
  }
}

function parseHm(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim())
  if (!m) return fallback
  const h = Math.min(23, Math.max(0, Number(m[1])))
  const min = Math.min(59, Math.max(0, Number(m[2])))
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`
}

export function parseWebsiteCalendarToolSettings(raw: unknown): WebsiteCalendarToolSettings {
  const base = defaultWebsiteCalendarToolSettings()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  const days = Array.isArray(o.days)
    ? o.days.filter((d): d is WebsiteCalendarDay => WEBSITE_CALENDAR_DAYS.includes(d as WebsiteCalendarDay))
    : base.days
  const requiredFields = Array.isArray(o.requiredFields)
    ? o.requiredFields.filter((f): f is WebsiteCalendarRequiredField =>
        WEBSITE_CALENDAR_REQUIRED_FIELDS.includes(f as WebsiteCalendarRequiredField),
      )
    : base.requiredFields
  const slot = typeof o.slotMinutes === "number" && Number.isFinite(o.slotMinutes) ? Math.round(o.slotMinutes) : base.slotMinutes
  return {
    jobTypeDescription: typeof o.jobTypeDescription === "string" ? o.jobTypeDescription.slice(0, 500) : "",
    jobTypeId: typeof o.jobTypeId === "string" && o.jobTypeId.trim() ? o.jobTypeId.trim().slice(0, 80) : null,
    days: days.length ? days : base.days,
    startTime: parseHm(o.startTime, base.startTime),
    endTime: parseHm(o.endTime, base.endTime),
    slotMinutes: Math.min(240, Math.max(15, slot)),
    requiredFields,
  }
}

/** Clock times from start through the last slot that still fits before end. */
export function websiteCalendarSlotTimes(start: string, end: string, slotMinutes: number): string[] {
  const toMin = (hm: string) => {
    const [h, m] = hm.split(":").map((n) => Number(n))
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
  }
  const startM = toMin(start)
  const endM = toMin(end)
  const step = Math.min(240, Math.max(15, Math.round(slotMinutes) || 60))
  const out: string[] = []
  if (endM <= startM) return out
  for (let t = startM; t + step <= endM && out.length < 48; t += step) {
    const h = Math.floor(t / 60)
    const m = t % 60
    out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`)
  }
  return out
}

/** Extra About-style pages beyond About / Contact. */
export type WebsiteCustomPage = {
  id: string
  enabled: boolean
  title: string
  body: string
}

/** Per-field typography overrides keyed by edit target id (e.g. hero.headline). */
export type WebsiteTextStyle = {
  color?: string
  fontSize?: string
  fontFamily?: string
  fontWeight?: string
  fontStyle?: string
  letterSpacing?: string
  textTransform?: "none" | "uppercase" | "capitalize"
  /**
   * Canvas nudge in design-space pixels (reference width 1200).
   * Live/preview scale these by containerWidth / WEBSITE_FREEFORM_DESIGN_WIDTH.
   */
  offsetX?: number
  offsetY?: number
  /** Optional max width for wrapping / resize. */
  maxWidth?: number
  /** Built-in link for buttons / clickable text. */
  linkTarget?: WebsiteBuiltInLinkTarget
  /** Image slot display size (feature thumbs, etc.). */
  imageSize?: number
  /** Image tint overlay color. */
  tintColor?: string
  /** Tint strength 0–100. */
  tintOpacity?: number
  /** fixed = natural shape, one size, no crop; free = independent width/height with crop. */
  scaleMode?: "fixed" | "free"
  /** Simple crop: focus % and zoom. */
  cropX?: number
  cropY?: number
  cropZoom?: number
  /** 0–100 grayscale on photos / background. */
  grayscale?: number
  /** Optional solid/panel behind freeform (and other) text — off by default. */
  showFieldBackground?: boolean
  /** Background fill when showFieldBackground is on. */
  fieldBackgroundColor?: string
  /** Keep this element fixed on screen while the page scrolls. */
  scrollFixed?: boolean
  /** Hide this built-in field from the live site and editor canvas. */
  hidden?: boolean
}

/** True when the photo uses independent width/height (crop-to-box). */
export function isWebsiteImageFreeScale(style: WebsiteTextStyle | undefined): boolean {
  if (!style) return false
  if (style.scaleMode === "free") return true
  if (style.scaleMode === "fixed") return false
  // Legacy photos stored width + height with no mode; keep the old crop box.
  return (
    typeof style.maxWidth === "number" &&
    typeof style.imageSize === "number" &&
    style.maxWidth !== style.imageSize
  )
}

export type WebsiteTextStyles = Partial<Record<string, WebsiteTextStyle>>

export type WebsiteLayoutViewport = "desktop" | "mobile"

export const WEBSITE_MOBILE_LAYOUT_MAX_PX = 767

export function cloneWebsiteTextStyles(styles: WebsiteTextStyles): WebsiteTextStyles {
  return parseWebsiteTextStyles(styles)
}

export function resolveWebsiteTextStylesForViewport(
  desktop: WebsiteTextStyles | undefined,
  mobile: WebsiteTextStyles | undefined,
  viewport: WebsiteLayoutViewport,
): WebsiteTextStyles {
  const desk = desktop ?? {}
  if (viewport !== "mobile") return desk
  const mob = mobile ?? {}
  return Object.keys(mob).length > 0 ? mob : desk
}

export const WEBSITE_BUILDER_PREVIEW_STORAGE_KEY = "tradesman_website_builder_preview_v1"
export const WEBSITE_BUILDER_PREVIEW_CHANNEL = "tradesman_website_builder_preview_v1"
export const WEBSITE_BUILDER_PREVIEW_MESSAGE = "tradesman-website-builder-preview"

export const WEBSITE_FONT_OPTIONS = [
  { id: "Oswald", label: "Oswald (headlines)", stack: '"Oswald", system-ui, sans-serif' },
  { id: "Jost", label: "Jost (body)", stack: '"Jost", system-ui, sans-serif' },
  { id: "Montserrat", label: "Montserrat", stack: '"Montserrat", system-ui, sans-serif' },
  { id: "RobotoSlab", label: "Roboto Slab", stack: '"Roboto Slab", Georgia, serif' },
  { id: "Playfair", label: "Playfair Display", stack: '"Playfair Display", Georgia, serif' },
  { id: "SourceSans", label: "Source Sans 3", stack: '"Source Sans 3", system-ui, sans-serif' },
  { id: "Lato", label: "Lato", stack: '"Lato", system-ui, sans-serif' },
  { id: "Merriweather", label: "Merriweather", stack: 'Merriweather, Georgia, serif' },
  { id: "Georgia", label: "Georgia", stack: 'Georgia, "Times New Roman", serif' },
  { id: "System", label: "System", stack: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
] as const

export const WEBSITE_FONT_SIZE_OPTIONS = ["12px", "14px", "16px", "18px", "22px", "28px", "36px", "48px", "64px"] as const

/** Freeform placement is authored at this width; render scales to the live container. */
export const WEBSITE_FREEFORM_DESIGN_WIDTH = 1200

/**
 * Map container CSS px → design-space scale for offsets/sizes.
 * Never exceeds 1: wide viewports keep a 1200px design rail (builder / pop-out / live match).
 */
export function websiteDesignScale(containerWidthPx: number): number {
  const w = Number.isFinite(containerWidthPx) ? containerWidthPx : WEBSITE_FREEFORM_DESIGN_WIDTH
  return Math.max(0.2, Math.min(1, w / WEBSITE_FREEFORM_DESIGN_WIDTH))
}

/** Scale authored px font sizes with the 1200 design rail so editor and live match. */
export function scaleWebsiteFontSize(fontSize: string | undefined, scale: number): string | undefined {
  if (!fontSize) return undefined
  if (!Number.isFinite(scale) || scale <= 0 || Math.abs(scale - 1) < 0.004) return fontSize
  const m = /^(\d+(?:\.\d+)?)px$/i.exec(fontSize.trim())
  if (!m) return fontSize
  return `${Math.max(8, Math.round(Number(m[1]) * scale))}px`
}

export function websiteImageFilterCss(style: WebsiteTextStyle | undefined): string | undefined {
  const g = style?.grayscale ?? 0
  if (g <= 0) return undefined
  return `grayscale(${Math.min(100, Math.max(0, g)) / 100})`
}

/** Shared drag/save clamps (design-space px). Keep editor + parser in sync. */
export const WEBSITE_OFFSET_MIN_X = -1400
export const WEBSITE_OFFSET_MAX_X = 1400
export const WEBSITE_OFFSET_MIN_Y = -1200
export const WEBSITE_OFFSET_MAX_Y = 5000

export function clampWebsiteOffsetX(n: number): number {
  return Math.max(WEBSITE_OFFSET_MIN_X, Math.min(WEBSITE_OFFSET_MAX_X, Math.round(n)))
}

export function clampWebsiteOffsetY(n: number): number {
  return Math.max(WEBSITE_OFFSET_MIN_Y, Math.min(WEBSITE_OFFSET_MAX_Y, Math.round(n)))
}

/** Home-page blocks the editor can turn off entirely. */
export const WEBSITE_HOME_SECTION_OPTIONS = [
  { id: "hero", label: "Hero / headline" },
  { id: "about_band", label: "About scroll bar" },
  { id: "services_band", label: "Services scroll bar" },
  { id: "gallery", label: "Photo gallery" },
  { id: "areas_hours", label: "Service areas & hours" },
  { id: "contact_home", label: "Contact block on home" },
  { id: "sticky_cta", label: "Mobile sticky call bar" },
] as const

export type WebsiteHomeSectionId = (typeof WEBSITE_HOME_SECTION_OPTIONS)[number]["id"]

export type WebsiteHomeSections = Record<WebsiteHomeSectionId, boolean>

export function defaultWebsiteHomeSectionOrder(): WebsiteHomeSectionId[] {
  return WEBSITE_HOME_SECTION_OPTIONS.map((o) => o.id)
}

export function parseWebsiteHomeSectionOrder(raw: unknown): WebsiteHomeSectionId[] {
  const all = defaultWebsiteHomeSectionOrder()
  if (!Array.isArray(raw)) return all
  const seen = new Set<string>()
  const out: WebsiteHomeSectionId[] = []
  for (const item of raw) {
    if (typeof item !== "string") continue
    if (!(all as string[]).includes(item) || seen.has(item)) continue
    seen.add(item)
    out.push(item as WebsiteHomeSectionId)
  }
  for (const id of all) {
    if (!seen.has(id)) out.push(id)
  }
  return out
}

/** Ids are edit targets. Empty array means "do not override stacking." */
export function parseWebsiteLayerOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== "string") continue
    const id = item.trim().slice(0, 80)
    if (!id || seen.has(id) || !/^[a-z0-9_.:-]+$/i.test(id)) continue
    seen.add(id)
    out.push(id)
    if (out.length >= 120) break
  }
  return out
}

/** Higher number paints in front. Index 0 in the layer list is the front. */
export function websiteLayerZIndex(order: string[] | undefined, targetId: string): number | undefined {
  if (!order?.length || !targetId) return undefined
  const idx = order.indexOf(targetId)
  if (idx < 0) return undefined
  return 480 - idx
}

export type WebsiteSubPageId = "about" | "contact"

export type WebsiteSubPages = {
  about: { enabled: boolean; title: string; body: string }
  contact: { enabled: boolean; title: string }
}

export type WebsitePublicPageId = "home" | WebsiteSubPageId | `custom:${string}`

export function parseWebsitePublicPageId(raw: unknown): WebsitePublicPageId | null {
  if (typeof raw !== "string") return null
  const id = raw.trim()
  if (id === "home" || id === "about" || id === "contact") return id
  if (id.startsWith("custom:") && id.length > 7 && id.length <= 48) return id as WebsitePublicPageId
  return null
}

/** Enabled site pages (home + About/Contact + custom) for canvas item scope. */
export function enabledWebsitePublicPageIds(settings: {
  subPages: WebsiteSubPages
  customPages: WebsiteCustomPage[]
}): WebsitePublicPageId[] {
  const ids: WebsitePublicPageId[] = ["home"]
  if (settings.subPages.about.enabled) ids.push("about")
  if (settings.subPages.contact.enabled) ids.push("contact")
  for (const page of settings.customPages) {
    if (page.enabled) ids.push(`custom:${page.id}`)
  }
  return ids
}

/** Missing/empty `pages` = legacy site-wide item (all pages). */
export function normalizeWebsiteCanvasText(value: string | undefined | null): string {
  return (value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}

/** Custom canvas text that repeats the built-in hero tagline (seed leftover / replacement). */
export function canvasTextItemDuplicatesTagline(item: WebsiteCanvasItem, tagline: string | undefined): boolean {
  if (item.kind !== "text") return false
  const t = normalizeWebsiteCanvasText(tagline)
  if (!t) return false
  return normalizeWebsiteCanvasText(item.text) === t
}

export function websiteHasCanvasTaglineReplacement(
  items: WebsiteCanvasItem[] | undefined,
  tagline: string | undefined,
): boolean {
  if (!items?.length) return false
  return items.some((item) => canvasTextItemDuplicatesTagline(item, tagline))
}

/**
 * Missing/empty `pages` = legacy site-wide item (all pages).
 * Tagline-duplicate overlays without an explicit page list stay on Home only.
 */
export function canvasItemVisibleOnPage(
  item: WebsiteCanvasItem,
  page: WebsitePublicPageId,
  tagline?: string,
): boolean {
  if (canvasTextItemDuplicatesTagline(item, tagline)) {
    const pages = item.pages && item.pages.length ? item.pages : (["home"] as WebsitePublicPageId[])
    return pages.includes(page)
  }
  if (!item.pages || item.pages.length === 0) return true
  return item.pages.includes(page)
}

export function canvasItemOnAllEnabledPages(
  item: WebsiteCanvasItem,
  allPages: WebsitePublicPageId[],
): boolean {
  if (!item.pages || item.pages.length === 0) return true
  if (allPages.length === 0) return true
  return allPages.every((p) => item.pages!.includes(p))
}

export function websiteCanvasReachPx(
  items: WebsiteCanvasItem[] | undefined,
  textStyles: WebsiteTextStyles | undefined,
  page: WebsitePublicPageId,
  tagline?: string,
): number {
  let max = 0
  for (const item of items ?? []) {
    if (!canvasItemVisibleOnPage(item, page, tagline)) continue
    const st = textStyles?.[`canvas.${item.id}`]
    if (st?.scrollFixed) continue
    const oy = typeof st?.offsetY === "number" && Number.isFinite(st.offsetY) ? st.offsetY : 0
    const h =
      item.kind === "photo" || item.kind === "shape" || item.kind === "tool"
        ? typeof st?.imageSize === "number" && Number.isFinite(st.imageSize)
          ? st.imageSize
          : item.kind === "tool"
            ? 560
            : typeof st?.maxWidth === "number" && Number.isFinite(st.maxWidth)
              ? st.maxWidth
              : item.kind === "shape"
                ? 140
                : 200
        : 72
    max = Math.max(max, 140 + oy + Math.max(40, h))
  }
  return max
}

export function websiteCustomPagePathId(pageId: string): string {
  return pageId.replace(/^custom:/, "").replace(/[^a-z0-9-]/gi, "").slice(0, 40)
}

export function parseWebsiteCustomPages(raw: unknown): WebsiteCustomPage[] {
  if (!Array.isArray(raw)) return []
  const out: WebsiteCustomPage[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const o = item as Record<string, unknown>
    const id =
      typeof o.id === "string" && o.id.trim()
        ? o.id.trim().replace(/[^a-z0-9_-]/gi, "").slice(0, 40)
        : ""
    if (!id) continue
    const title =
      typeof o.title === "string" && o.title.trim() ? o.title.trim().slice(0, 80) : "New page"
    out.push({
      id,
      enabled: o.enabled !== false,
      title,
      body: typeof o.body === "string" ? o.body.trim().slice(0, 8000) : "",
    })
    if (out.length >= 6) break
  }
  return out
}

export function emptyWebsiteSocialLinks(): WebsiteSocialLinks {
  return {}
}

export function parseWebsiteSocialLinks(raw: unknown, facebookUrl = "", instagramUrl = ""): WebsiteSocialLinks {
  const out: WebsiteSocialLinks = emptyWebsiteSocialLinks()
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>
    for (const opt of WEBSITE_SOCIAL_PLATFORM_OPTIONS) {
      const v = o[opt.id]
      if (typeof v === "string" && v.trim()) out[opt.id] = v.trim().slice(0, 500)
    }
  }
  if (!out.facebook && facebookUrl.trim()) out.facebook = facebookUrl.trim().slice(0, 500)
  if (!out.instagram && instagramUrl.trim()) out.instagram = instagramUrl.trim().slice(0, 500)
  return out
}

export function isWebsiteBuiltInLinkTarget(value: unknown): value is WebsiteBuiltInLinkTarget {
  return typeof value === "string" && WEBSITE_BUILT_IN_LINK_OPTIONS.some((o) => o.id === value)
}

export function emptyWebsiteHomeSections(): WebsiteHomeSections {
  return {
    hero: true,
    about_band: true,
    services_band: true,
    gallery: true,
    areas_hours: true,
    contact_home: true,
    sticky_cta: true,
  }
}

export function defaultWebsiteSubPages(): WebsiteSubPages {
  return {
    about: { enabled: true, title: "About Us", body: "" },
    contact: { enabled: true, title: "Contact Us" },
  }
}

export function parseWebsiteHomeSections(raw: unknown): WebsiteHomeSections {
  const base = emptyWebsiteHomeSections()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  for (const opt of WEBSITE_HOME_SECTION_OPTIONS) {
    if (o[opt.id] === false) base[opt.id] = false
    else if (o[opt.id] === true) base[opt.id] = true
  }
  return base
}

export function parseWebsiteSubPages(raw: unknown): WebsiteSubPages {
  const base = defaultWebsiteSubPages()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  const about = o.about && typeof o.about === "object" && !Array.isArray(o.about) ? (o.about as Record<string, unknown>) : null
  const contact =
    o.contact && typeof o.contact === "object" && !Array.isArray(o.contact) ? (o.contact as Record<string, unknown>) : null
  return {
    about: {
      enabled: about?.enabled !== false,
      title: typeof about?.title === "string" && about.title.trim() ? about.title.trim().slice(0, 80) : base.about.title,
      body: typeof about?.body === "string" ? about.body.trim().slice(0, 8000) : "",
    },
    contact: {
      enabled: contact?.enabled !== false,
      title:
        typeof contact?.title === "string" && contact.title.trim()
          ? contact.title.trim().slice(0, 80)
          : base.contact.title,
    },
  }
}

export const BUSINESS_PROFILE_TEMPLATE_OPTIONS: Array<{ id: BusinessProfileTemplateId; label: string; hint: string }> = [
  {
    id: "hair_plumbing",
    label: "Classic",
    hint: "Fixed background photo with dark/light bars that scroll over it. Drag photos into hero, features, and service cards.",
  },
  {
    id: "showcase",
    label: "Showcase",
    hint: "Same marketing layout as Classic with neutral defaults.",
  },
  { id: "hero", label: "Hero banner", hint: "Full-width header band with logo and bold headline." },
  { id: "gallery", label: "Gallery focus", hint: "Large work-photo grid with compact business details." },
  { id: "split", label: "Split layout", hint: "Two-column desktop: story and contact beside photos." },
  { id: "classic", label: "Simple card", hint: "Centered card with clean sections — simple and reliable." },
]

export const DEFAULT_BUSINESS_PROFILE_THEME: BusinessProfileTheme = {
  primaryColor: "#0f766e",
  secondaryColor: "#0f172a",
  fieldBackgroundColor: "#f8fafc",
  fontColor: "#0f172a",
  accentColor: "#b91c1c",
  customColors: [],
}

/** @deprecated Prefer custom brand colors + randomize in the builder. Kept for parse compatibility. */
export const BUSINESS_PROFILE_BRAND_PRESETS: Array<{
  id: string
  label: string
  theme: BusinessProfileTheme
}> = []

export function randomizeBusinessProfileTheme(prev?: BusinessProfileTheme): BusinessProfileTheme {
  const pick = () =>
    `#${Math.floor(Math.random() * 0xffffff)
      .toString(16)
      .padStart(6, "0")}`
  const primary = pick()
  const secondary = pick()
  const accent = pick()
  return {
    primaryColor: primary,
    secondaryColor: secondary,
    fieldBackgroundColor: prev?.fieldBackgroundColor || "#f8fafc",
    fontColor: prev?.fontColor || "#0f172a",
    accentColor: accent,
    customColors: prev?.customColors?.length ? [...prev.customColors] : [],
  }
}

export const WEBSITE_BAND_TEXTURE_OPTIONS: Array<{ id: WebsiteBandTexture; label: string }> = [
  { id: "none", label: "Solid / default" },
  { id: "noise", label: "Noise" },
  { id: "dots", label: "Dots" },
  { id: "lines", label: "Lines" },
  { id: "gradient", label: "Gradient wash" },
]

export function emptyWebsiteImageSlots(): WebsiteImageSlots {
  return {}
}

export function defaultWebsiteScrollBands(): WebsiteScrollBand[] {
  return [
    {
      id: "about",
      title: "Your Local Plumbing Professionals",
      body: "As a leading plumbing company, we offer a wide range of services, including drain cleaning, water softeners, and water heater repair, and our skilled technicians are dedicated to providing efficient and reliable solutions for all your plumbing needs.",
      tone: "dark",
      enabled: true,
    },
    {
      id: "services",
      title: "What We Specialize In",
      body: "",
      tone: "light",
      enabled: true,
    },
  ]
}

export function defaultWebsiteFeatureCards(): WebsiteContentCard[] {
  return [
    {
      id: "feature_1",
      title: "Quality Fixtures",
      body: "We install and repair high-quality faucets to ensure optimal water flow and durability.",
    },
    {
      id: "feature_2",
      title: "Expert Pipe Repair",
      body: "Our skilled technicians can diagnose and repair any pipe issue, from leaks to clogs.",
    },
  ]
}

export function defaultWebsiteServiceCards(): WebsiteContentCard[] {
  return [
    {
      id: "service_1",
      title: "Water Softner Installation",
      body: "We install reliable water softening systems designed to improve your home's water quality, increase appliance efficiency, and provide softer water throughout your home.",
    },
    {
      id: "service_2",
      title: "Service Plumbing Repairs",
      body: "Whether it’s a small repair or a major plumbing concern, you can count on dependable service and solutions you can trust.",
    },
    {
      id: "service_3",
      title: "Water Heater Replacement",
      body: "When your water heater can no longer keep up with your household’s needs, it may be time for a reliable replacement. An aging or failing unit can lead to inconsistent hot water, higher energy costs, leaks, and unexpected breakdowns.",
    },
  ]
}

export function parseWebsiteContentCards(raw: unknown, fallback: WebsiteContentCard[], max = 6): WebsiteContentCard[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback.map((c) => ({ ...c }))
  const out: WebsiteContentCard[] = []
  for (const item of raw.slice(0, max)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const o = item as Record<string, unknown>
    const id = typeof o.id === "string" && o.id.trim() ? o.id.trim().slice(0, 40) : `card_${out.length + 1}`
    out.push({
      id,
      title: typeof o.title === "string" ? o.title.trim().slice(0, 120) : "",
      body: typeof o.body === "string" ? o.body.trim().slice(0, 2000) : "",
    })
  }
  return out.length ? out : fallback.map((c) => ({ ...c }))
}

export function parseWebsiteTextStyles(raw: unknown): WebsiteTextStyles {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: WebsiteTextStyles = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key.trim() || !value || typeof value !== "object" || Array.isArray(value)) continue
    const o = value as Record<string, unknown>
    const style: WebsiteTextStyle = {}
    if (typeof o.color === "string" && HEX_COLOR_RE.test(o.color.trim())) style.color = o.color.trim().toLowerCase()
    if (typeof o.fontSize === "string" && o.fontSize.trim()) style.fontSize = o.fontSize.trim().slice(0, 16)
    if (typeof o.fontFamily === "string" && o.fontFamily.trim()) style.fontFamily = o.fontFamily.trim().slice(0, 120)
    if (typeof o.fontWeight === "string" && o.fontWeight.trim()) style.fontWeight = o.fontWeight.trim().slice(0, 16)
    if (typeof o.fontStyle === "string" && o.fontStyle.trim()) style.fontStyle = o.fontStyle.trim().slice(0, 16)
    if (typeof o.letterSpacing === "string" && o.letterSpacing.trim()) style.letterSpacing = o.letterSpacing.trim().slice(0, 16)
    if (o.textTransform === "none" || o.textTransform === "uppercase" || o.textTransform === "capitalize") {
      style.textTransform = o.textTransform
    }
    // Wide clamps so deep-page / wide placements survive save (must match editor drag limits).
    if (typeof o.offsetX === "number" && Number.isFinite(o.offsetX)) style.offsetX = clampWebsiteOffsetX(o.offsetX)
    if (typeof o.offsetY === "number" && Number.isFinite(o.offsetY)) style.offsetY = clampWebsiteOffsetY(o.offsetY)
    if (typeof o.maxWidth === "number" && Number.isFinite(o.maxWidth)) style.maxWidth = Math.max(80, Math.min(1200, Math.round(o.maxWidth)))
    if (isWebsiteBuiltInLinkTarget(o.linkTarget) && o.linkTarget !== "none") style.linkTarget = o.linkTarget
    if (typeof o.imageSize === "number" && Number.isFinite(o.imageSize)) {
      style.imageSize = Math.max(32, Math.min(1200, Math.round(o.imageSize)))
    }
    if (typeof o.tintColor === "string" && HEX_COLOR_RE.test(o.tintColor.trim())) {
      style.tintColor = o.tintColor.trim().toLowerCase()
    }
    if (typeof o.tintOpacity === "number" && Number.isFinite(o.tintOpacity)) {
      style.tintOpacity = Math.max(0, Math.min(100, Math.round(o.tintOpacity)))
    }
    if (o.scaleMode === "fixed" || o.scaleMode === "free") style.scaleMode = o.scaleMode
    if (typeof o.cropX === "number" && Number.isFinite(o.cropX)) style.cropX = Math.max(0, Math.min(100, Math.round(o.cropX)))
    if (typeof o.cropY === "number" && Number.isFinite(o.cropY)) style.cropY = Math.max(0, Math.min(100, Math.round(o.cropY)))
    if (typeof o.cropZoom === "number" && Number.isFinite(o.cropZoom)) {
      style.cropZoom = Math.max(50, Math.min(300, Math.round(o.cropZoom)))
    }
    if (typeof o.grayscale === "number" && Number.isFinite(o.grayscale)) {
      style.grayscale = Math.max(0, Math.min(100, Math.round(o.grayscale)))
    }
    if (o.showFieldBackground === true) style.showFieldBackground = true
    if (typeof o.fieldBackgroundColor === "string" && HEX_COLOR_RE.test(o.fieldBackgroundColor.trim())) {
      style.fieldBackgroundColor = o.fieldBackgroundColor.trim().toLowerCase()
    }
    if (o.scrollFixed === true) style.scrollFixed = true
    if (o.hidden === true) style.hidden = true
    if (Object.keys(style).length) out[key.trim().slice(0, 80)] = style
  }
  return out
}

export function websiteTextStyleToCss(style: WebsiteTextStyle | undefined): {
  color?: string
  fontSize?: string
  fontFamily?: string
  fontWeight?: string
  fontStyle?: string
  letterSpacing?: string
  textTransform?: "none" | "uppercase" | "capitalize"
  transform?: string
  maxWidth?: number | string
  position?: "relative" | "fixed"
  display?: "inline-block"
  background?: string
  padding?: string
  borderRadius?: string
  zIndex?: number
} {
  if (!style) return {}
  const css: {
    color?: string
    fontSize?: string
    fontFamily?: string
    fontWeight?: string
    fontStyle?: string
    letterSpacing?: string
    textTransform?: "none" | "uppercase" | "capitalize"
    transform?: string
    maxWidth?: number | string
    position?: "relative" | "fixed"
    display?: "inline-block"
    background?: string
    padding?: string
    borderRadius?: string
    zIndex?: number
  } = {}
  if (style.color) css.color = style.color
  if (style.fontSize) css.fontSize = style.fontSize
  if (style.fontFamily) css.fontFamily = style.fontFamily
  if (style.fontWeight) css.fontWeight = style.fontWeight
  if (style.fontStyle) css.fontStyle = style.fontStyle
  if (style.letterSpacing) css.letterSpacing = style.letterSpacing
  if (style.textTransform) css.textTransform = style.textTransform
  const ox = style.offsetX ?? 0
  const oy = style.offsetY ?? 0
  // Offsets are applied by CanvasEditable / freeform layer with design-scale.
  // Keep typography-only here so live CSS does not double-apply transform.
  if ((ox !== 0 || oy !== 0) && !style.scrollFixed) {
    css.position = "relative"
    css.display = "inline-block"
  }
  if (typeof style.maxWidth === "number") css.maxWidth = style.maxWidth
  if (style.showFieldBackground) {
    css.background = style.fieldBackgroundColor || "rgba(255,255,255,0.88)"
    css.padding = "6px 8px"
    css.borderRadius = "8px"
  }
  if (style.scrollFixed) {
    css.position = "fixed"
    css.zIndex = 45
    css.display = "inline-block"
    if (ox !== 0 || oy !== 0) css.transform = `translate(${ox}px, ${oy}px)`
  }
  return css
}

export function parseWebsiteImageSlots(raw: unknown): WebsiteImageSlots {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyWebsiteImageSlots()
  const o = raw as Record<string, unknown>
  const out: WebsiteImageSlots = {}
  for (const opt of WEBSITE_IMAGE_SLOT_OPTIONS) {
    const v = o[opt.id]
    if (typeof v === "string" && v.trim()) out[opt.id] = v.trim()
  }
  return out
}

export function parseWebsiteScrollBands(raw: unknown): WebsiteScrollBand[] {
  const base = defaultWebsiteScrollBands()
  if (!Array.isArray(raw) || raw.length === 0) return base
  const out: WebsiteScrollBand[] = []
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const o = item as Record<string, unknown>
    const id = typeof o.id === "string" && o.id.trim() ? o.id.trim().slice(0, 40) : `band_${out.length + 1}`
    const tone: WebsiteScrollBandTone =
      o.tone === "light" || o.tone === "clear" || o.tone === "dark" ? o.tone : "dark"
    const texture: WebsiteBandTexture | undefined =
      o.texture === "noise" || o.texture === "dots" || o.texture === "lines" || o.texture === "gradient" || o.texture === "none"
        ? o.texture
        : undefined
    const band: WebsiteScrollBand = {
      id,
      title: typeof o.title === "string" ? o.title.trim().slice(0, 120) : "",
      body: typeof o.body === "string" ? o.body.trim().slice(0, 2000) : "",
      tone,
      enabled: o.enabled !== false,
    }
    if (typeof o.backgroundColor === "string" && HEX_COLOR_RE.test(o.backgroundColor.trim())) {
      band.backgroundColor = o.backgroundColor.trim().toLowerCase()
    }
    if (texture && texture !== "none") band.texture = texture
    if (typeof o.overlayOpacity === "number" && Number.isFinite(o.overlayOpacity)) {
      band.overlayOpacity = Math.max(0, Math.min(100, Math.round(o.overlayOpacity)))
    }
    out.push(band)
  }
  return out.length ? out : base
}

export function parseWebsiteSavedDrafts(raw: unknown): WebsiteSavedDraft[] {
  if (!Array.isArray(raw)) return []
  const out: WebsiteSavedDraft[] = []
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const o = item as Record<string, unknown>
    const id = typeof o.id === "string" && o.id.trim() ? o.id.trim().slice(0, 40) : ""
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 80) : ""
    const savedAt = typeof o.savedAt === "string" ? o.savedAt : ""
    const snapshot =
      o.snapshot && typeof o.snapshot === "object" && !Array.isArray(o.snapshot)
        ? (o.snapshot as Record<string, unknown>)
        : null
    if (!id || !name || !snapshot) continue
    out.push({ id, name, savedAt: savedAt || new Date().toISOString(), snapshot })
  }
  return out
}

/** Resolve a slot image, falling back through common aliases. */
export function resolveWebsiteSlotImage(
  slots: WebsiteImageSlots | undefined,
  slot: WebsiteImageSlotId,
  workPhotoUrls: string[] = [],
  logoUrl?: string | null,
): string | null {
  const direct = slots?.[slot]?.trim()
  if (direct) return direct
  // Do not auto-reuse service gallery photos as the page background — that made Hair Plumbing’s
  // water-softener shot appear as both the fixed background and the first service card.
  if (slot === "background") return null
  if (slot === "hero") return slots?.background?.trim() || null
  if (slot === "feature_1") return workPhotoUrls[1] || workPhotoUrls[0] || null
  if (slot === "feature_2") return workPhotoUrls[2] || workPhotoUrls[1] || null
  if (slot === "service_1") return workPhotoUrls[0] || null
  if (slot === "service_2") return workPhotoUrls[1] || null
  if (slot === "service_3") return workPhotoUrls[2] || null
  return logoUrl || null
}

export type BusinessPublicProfileSettings = {
  v: 1
  enabled: boolean
  /** Short tagline (e.g. for Google Business / social bios). */
  tagline: string
  aboutUs: string
  showPhone: boolean
  showEmail: boolean
  /** Tradesman @tradesman-us.com (A) or verified custom domain address (B). */
  emailSource: BusinessPublicEmailSource
  showAddress: boolean
  showServiceArea: boolean
  showBusinessHours: boolean
  /** Corporate profile image for the public page header. */
  profilePhotoUrl: string | null
  /** Browser tab favicon (falls back to profile/logo photo when empty). */
  faviconUrl: string | null
  workPhotoUrls: string[]
  /** Saved public URL slug when published. */
  publishedSlug: string
  templateId: BusinessProfileTemplateId
  theme: BusinessProfileTheme
  /** Comma- or line-separated cities, counties, states served. */
  serviceAreasText: string
  showServiceAreasList: boolean
  /** Comma-separated services — each item on its own line on the public page. */
  servicesOfferedText: string
  showServicesOffered: boolean
  showContactForm: boolean
  /** Optional social links — mirrored with Growth presencePages. */
  facebookUrl: string
  instagramUrl: string
  showSocialLinks: boolean
  /** Extended social profile URLs (includes facebook/instagram + more). */
  socialLinks: WebsiteSocialLinks
  /** Drag-and-drop image placements by page area. */
  imageSlots: WebsiteImageSlots
  /** Horizontal content bars that scroll over the fixed background. */
  scrollBands: WebsiteScrollBand[]
  /** Optional hero headline (defaults to business name). */
  heroHeadline: string
  /** Hero CTA button label. */
  ctaLabel: string
  /** Optional custom domain for this hosted site (DNS → Vercel). */
  customDomain: string
  /** Which home sections are visible. */
  homeSections: WebsiteHomeSections
  /** Standalone About / Contact pages (not only homepage anchors). */
  subPages: WebsiteSubPages
  /** Extra client-defined sub-pages. */
  customPages: WebsiteCustomPage[]
  /** Freeform drag/resize text, photo, shape, and tool fields on the canvas. */
  canvasItems: WebsiteCanvasItem[]
  /** Shared settings for the Custom Calendar tool (builder and Scheduling). */
  websiteCalendar: WebsiteCalendarToolSettings
  /** Feature highlight cards under the about band. */
  featureCards: WebsiteContentCard[]
  /** Specialty / service cards (title + body + image slot). */
  serviceCards: WebsiteContentCard[]
  /** Per-element typography overrides (click-to-edit in builder). Desktop layout. */
  textStyles: WebsiteTextStyles
  /** Independent mobile layout (positions, sizes, visibility). */
  textStylesMobile: WebsiteTextStyles
  /** Home section render order (top-to-bottom on the page). */
  homeSectionOrder: WebsiteHomeSectionId[]
  /**
   * Front-to-back overlap order. First id paints in front.
   * Empty means leave the current site stacking alone.
   */
  layerOrder: string[]
  /** Fixed background stays put while content scrolls (Classic). */
  fixedBackground: boolean
  /** Footer copyright line on Classic sites. */
  footerCopyright: string
  /** Show Tradesman “Powered by” badge (off by default for client Classic sites). */
  showPoweredBy: boolean
  /** Top navigation bar visibility / colors. */
  navBar: WebsiteNavBarSettings
  /** Local drafts selectable from the Templates menu. */
  savedDrafts: WebsiteSavedDraft[]
}

export function emptyBusinessPublicProfileSettings(): BusinessPublicProfileSettings {
  return {
    v: 1,
    enabled: false,
    tagline: "",
    aboutUs: "",
    showPhone: true,
    showEmail: true,
    emailSource: "tradesman",
    showAddress: true,
    showServiceArea: false,
    showBusinessHours: true,
    profilePhotoUrl: null,
    faviconUrl: null,
    workPhotoUrls: [],
    publishedSlug: "",
    templateId: "showcase",
    theme: { ...DEFAULT_BUSINESS_PROFILE_THEME },
    serviceAreasText: "",
    showServiceAreasList: false,
    servicesOfferedText: "",
    showServicesOffered: false,
    showContactForm: true,
    facebookUrl: "",
    instagramUrl: "",
    showSocialLinks: true,
    socialLinks: emptyWebsiteSocialLinks(),
    imageSlots: emptyWebsiteImageSlots(),
    scrollBands: [
      { id: "about", title: "About us", body: "", tone: "dark", enabled: true },
      { id: "services", title: "Our services", body: "", tone: "light", enabled: true },
    ],
    heroHeadline: "",
    ctaLabel: "Get a Quote",
    customDomain: "",
    homeSections: emptyWebsiteHomeSections(),
    subPages: defaultWebsiteSubPages(),
    customPages: [],
    canvasItems: [],
    websiteCalendar: defaultWebsiteCalendarToolSettings(),
    featureCards: [],
    serviceCards: [],
    textStyles: {},
    textStylesMobile: {},
    homeSectionOrder: defaultWebsiteHomeSectionOrder(),
    layerOrder: [],
    fixedBackground: true,
    footerCopyright: "",
    showPoweredBy: true,
    navBar: defaultWebsiteNavBar(),
    savedDrafts: [],
  }
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

export function normalizeBusinessProfileHexColor(raw: string, fallback: string): string {
  const t = raw.trim()
  if (HEX_COLOR_RE.test(t)) return t.toLowerCase()
  return fallback
}

export function parseBusinessProfileTheme(raw: unknown): BusinessProfileTheme {
  const base = { ...DEFAULT_BUSINESS_PROFILE_THEME, customColors: [] as string[] }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  const customColors: string[] = []
  if (Array.isArray(o.customColors)) {
    for (const c of o.customColors.slice(0, 12)) {
      if (typeof c !== "string") continue
      const hex = normalizeBusinessProfileHexColor(c, "")
      if (hex && !customColors.includes(hex)) customColors.push(hex)
    }
  }
  return {
    primaryColor: normalizeBusinessProfileHexColor(
      typeof o.primaryColor === "string" ? o.primaryColor : "",
      base.primaryColor,
    ),
    secondaryColor: normalizeBusinessProfileHexColor(
      typeof o.secondaryColor === "string" ? o.secondaryColor : "",
      base.secondaryColor,
    ),
    fieldBackgroundColor: normalizeBusinessProfileHexColor(
      typeof o.fieldBackgroundColor === "string" ? o.fieldBackgroundColor : "",
      base.fieldBackgroundColor,
    ),
    fontColor: normalizeBusinessProfileHexColor(typeof o.fontColor === "string" ? o.fontColor : "", base.fontColor),
    accentColor: normalizeBusinessProfileHexColor(
      typeof o.accentColor === "string" ? o.accentColor : "",
      base.accentColor,
    ),
    customColors,
  }
}

export function parseBusinessProfileTemplateId(raw: unknown): BusinessProfileTemplateId {
  if (
    raw === "hero" ||
    raw === "split" ||
    raw === "gallery" ||
    raw === "classic" ||
    raw === "showcase" ||
    raw === "hair_plumbing"
  ) {
    return raw
  }
  return "showcase"
}

/** Split comma, semicolon, or newline separated lists from settings fields. */
export function parseBusinessProfileListField(raw: string, maxItems = 40): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(/[,;\n]+/)) {
    const item = part.trim()
    if (!item) continue
    const key = item.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
    if (out.length >= maxItems) break
  }
  return out
}

/** URL slug from business name — not user-editable. */
export function businessWebProfileSlugFromName(displayName: string): string {
  return normalizePlatformEmailSlug(displayName)
}

export function businessWebProfilePublicUrl(slug: string, origin = "https://www.tradesman-us.com"): string {
  const safe = businessWebProfileSlugFromName(slug)
  return `${origin.replace(/\/+$/, "")}/${safe}`
}

function readNestedProfileString(o: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = o[key]
    if (typeof v === "string" && v.trim()) return v.trim()
  }
  return ""
}

export function parseBusinessPublicProfileSettings(metadata: unknown): BusinessPublicProfileSettings {
  const base = emptyBusinessPublicProfileSettings()
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return base
  const raw = (metadata as Record<string, unknown>)[BUSINESS_PUBLIC_PROFILE_META_KEY]
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  if (o.v !== 1 && o.v != null) return base
  const workPhotoUrls = Array.isArray(o.workPhotoUrls)
    ? o.workPhotoUrls.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX)
    : []
  return {
    v: 1,
    enabled: o.enabled === true,
    tagline: readNestedProfileString(o, "tagline", "short_description", "shortDescription").slice(0, BUSINESS_WEB_PROFILE_TAGLINE_MAX),
    aboutUs: readNestedProfileString(o, "aboutUs", "about_us").slice(0, 4000),
    showPhone: o.showPhone !== false,
    showEmail: o.showEmail !== false,
    emailSource: o.emailSource === "custom" ? "custom" : "tradesman",
    showAddress: o.showAddress !== false,
    showServiceArea: o.showServiceArea === true,
    showBusinessHours: o.showBusinessHours !== false,
    profilePhotoUrl: typeof o.profilePhotoUrl === "string" && o.profilePhotoUrl.trim() ? o.profilePhotoUrl.trim() : null,
    faviconUrl: typeof o.faviconUrl === "string" && o.faviconUrl.trim() ? o.faviconUrl.trim().slice(0, 800) : null,
    workPhotoUrls,
    publishedSlug: typeof o.publishedSlug === "string" ? normalizePlatformEmailSlug(o.publishedSlug) : "",
    templateId: parseBusinessProfileTemplateId(o.templateId),
    theme: parseBusinessProfileTheme(o.theme),
    serviceAreasText: readNestedProfileString(o, "serviceAreasText", "service_areas_text").slice(0, 2000),
    showServiceAreasList: o.showServiceAreasList === true,
    servicesOfferedText: readNestedProfileString(o, "servicesOfferedText", "services_offered_text").slice(0, 2000),
    showServicesOffered: o.showServicesOffered === true,
    showContactForm: o.showContactForm !== false,
    facebookUrl: readNestedProfileString(o, "facebookUrl", "facebook_url").slice(0, 500),
    instagramUrl: readNestedProfileString(o, "instagramUrl", "instagram_url").slice(0, 500),
    showSocialLinks: o.showSocialLinks !== false,
    socialLinks: parseWebsiteSocialLinks(
      o.socialLinks,
      readNestedProfileString(o, "facebookUrl", "facebook_url"),
      readNestedProfileString(o, "instagramUrl", "instagram_url"),
    ),
    imageSlots: parseWebsiteImageSlots(o.imageSlots),
    scrollBands: parseWebsiteScrollBands(o.scrollBands),
    heroHeadline: readNestedProfileString(o, "heroHeadline", "hero_headline").slice(0, 160),
    ctaLabel: readNestedProfileString(o, "ctaLabel", "cta_label").slice(0, 40) || base.ctaLabel,
    customDomain: readNestedProfileString(o, "customDomain", "custom_domain")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .slice(0, 120),
    homeSections: parseWebsiteHomeSections(o.homeSections),
    subPages: parseWebsiteSubPages(o.subPages),
    customPages: parseWebsiteCustomPages(o.customPages),
    canvasItems: parseWebsiteCanvasItems(o.canvasItems),
    websiteCalendar: parseWebsiteCalendarToolSettings(o.websiteCalendar),
    featureCards: parseWebsiteContentCards(o.featureCards, defaultWebsiteFeatureCards(), 4),
    serviceCards: parseWebsiteContentCards(o.serviceCards, defaultWebsiteServiceCards(), 6),
    textStyles: parseWebsiteTextStyles(o.textStyles),
    textStylesMobile:
      o.textStylesMobile == null
        ? parseWebsiteTextStyles(o.textStyles)
        : parseWebsiteTextStyles(o.textStylesMobile),
    homeSectionOrder: parseWebsiteHomeSectionOrder(o.homeSectionOrder),
    layerOrder: parseWebsiteLayerOrder(o.layerOrder),
    fixedBackground: o.fixedBackground !== false,
    footerCopyright: readNestedProfileString(o, "footerCopyright", "footer_copyright").slice(0, 200),
    showPoweredBy: o.showPoweredBy === true,
    navBar: parseWebsiteNavBar(o.navBar),
    savedDrafts: parseWebsiteSavedDrafts(o.savedDrafts),
  }
}

export function mergeBusinessPublicProfileMetadata(
  prevMeta: Record<string, unknown>,
  settings: BusinessPublicProfileSettings,
  publishedSlug?: string,
): Record<string, unknown> {
  const slug = publishedSlug ? normalizePlatformEmailSlug(publishedSlug) : settings.publishedSlug
  const prevSettings = parseBusinessPublicProfileSettings(prevMeta)
  return {
    ...prevMeta,
    [BUSINESS_PUBLIC_PROFILE_META_KEY]: {
      ...prevSettings,
      ...settings,
      v: 1,
      tagline: settings.tagline.trim().slice(0, BUSINESS_WEB_PROFILE_TAGLINE_MAX),
      aboutUs: settings.aboutUs.trim().slice(0, 4000),
      workPhotoUrls: settings.workPhotoUrls.slice(0, BUSINESS_WEB_PROFILE_WORK_PHOTOS_MAX),
      publishedSlug: slug,
      templateId: parseBusinessProfileTemplateId(settings.templateId),
      theme: parseBusinessProfileTheme(settings.theme),
      serviceAreasText: settings.serviceAreasText.trim().slice(0, 2000),
      showServiceAreasList: settings.showServiceAreasList === true,
      servicesOfferedText: settings.servicesOfferedText.trim().slice(0, 2000),
      showServicesOffered: settings.showServicesOffered === true,
      showContactForm: settings.showContactForm !== false,
      facebookUrl: (settings.socialLinks.facebook || settings.facebookUrl).trim().slice(0, 500),
      instagramUrl: (settings.socialLinks.instagram || settings.instagramUrl).trim().slice(0, 500),
      showSocialLinks: settings.showSocialLinks !== false,
      socialLinks: parseWebsiteSocialLinks(
        settings.socialLinks,
        settings.socialLinks.facebook || settings.facebookUrl,
        settings.socialLinks.instagram || settings.instagramUrl,
      ),
      profilePhotoUrl: settings.profilePhotoUrl,
      faviconUrl:
        typeof settings.faviconUrl === "string" && settings.faviconUrl.trim()
          ? settings.faviconUrl.trim().slice(0, 800)
          : null,
      imageSlots: parseWebsiteImageSlots(settings.imageSlots),
      scrollBands: parseWebsiteScrollBands(settings.scrollBands),
      heroHeadline: settings.heroHeadline.trim().slice(0, 160),
      ctaLabel: settings.ctaLabel.trim().slice(0, 40) || "Get a Quote",
      customDomain: settings.customDomain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .slice(0, 120),
      homeSections: parseWebsiteHomeSections(settings.homeSections),
      subPages: parseWebsiteSubPages(settings.subPages),
      customPages: parseWebsiteCustomPages(settings.customPages),
      canvasItems: parseWebsiteCanvasItems(settings.canvasItems),
      websiteCalendar: parseWebsiteCalendarToolSettings(settings.websiteCalendar),
      featureCards: parseWebsiteContentCards(settings.featureCards, defaultWebsiteFeatureCards(), 4),
      serviceCards: parseWebsiteContentCards(settings.serviceCards, defaultWebsiteServiceCards(), 6),
      textStyles: parseWebsiteTextStyles(settings.textStyles),
      textStylesMobile: parseWebsiteTextStyles(
        Object.keys(settings.textStylesMobile ?? {}).length > 0 ? settings.textStylesMobile : settings.textStyles,
      ),
      homeSectionOrder: parseWebsiteHomeSectionOrder(settings.homeSectionOrder),
      layerOrder: parseWebsiteLayerOrder(settings.layerOrder),
      fixedBackground: settings.fixedBackground !== false,
      footerCopyright: settings.footerCopyright.trim().slice(0, 200),
      showPoweredBy: settings.showPoweredBy === true,
      navBar: parseWebsiteNavBar(settings.navBar),
      savedDrafts: parseWebsiteSavedDrafts(settings.savedDrafts),
    },
  }
}

/** Pathname segments that must not resolve as a business web profile slug. */
export const RESERVED_BUSINESS_WEB_PROFILE_SLUGS = new Set([
  "privacy",
  "terms",
  "sms",
  "sms-consent",
  "sms-cta",
  "sms-cts",
  "account-deletion",
  "about",
  "pricing",
  "trial",
  "signup",
  "admin",
  "admin-login",
  "reset-password",
  "home-preview",
  "cta",
  "embed",
  "e",
  "voice-studio",
  "conference",
  "followthru",
  "api",
  "assets",
  "index.html",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  // Common bot / scanner paths — avoid public-profile API hits
  "website-builder-preview",
  "wp-admin",
  "wp-login",
  "wordpress",
  "phpmyadmin",
  ".env",
  "login",
  "logout",
  "register",
  "dashboard",
  "app",
  "office",
  "demo",
  "training",
  "home",
  "www",
  "static",
  "cdn",
  "media",
  "images",
  "img",
  "css",
  "js",
  "fonts",
  "vendor",
  "node_modules",
  "graphql",
  "actuator",
  "swagger",
  "docs",
  "health",
  "status",
  "metrics",
])

export function isReservedBusinessWebProfileSlug(slug: string): boolean {
  const s = slug.trim().toLowerCase()
  return !s || s.length < 3 || RESERVED_BUSINESS_WEB_PROFILE_SLUGS.has(s)
}
