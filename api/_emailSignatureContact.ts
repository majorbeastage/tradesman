/**
 * Decide whether an inbound email's signature phone is worth storing.
 * Prefer a real person's own cell/direct number. Skip spam, blasts, and leftover noise.
 */

const PHONE_RE_SOURCE = "(?:\\+?1[-.\\s]?)?(?:\\((?:\\d{3})\\)|\\d{3})[-.\\s]?\\d{3}[-.\\s]?\\d{4}\\b"

function phoneRegex(): RegExp {
  return new RegExp(PHONE_RE_SOURCE, "g")
}
const QUOTED_REPLY_SPLIT_RE =
  /\n(?:On .{8,200} wrote:\s*(?:\n|$)|-{3,}\s*Original Message\s*-{3,}|From:\s*.+\n(?:Sent|Date):\s*.+\n(?:To|Cc):\s*.+\n(?:Subject|Subj):\s*)/i
const AUTO_REPLY_SUBJECT_RE =
  /^(?:\s*(?:\[[^\]]+\]\s*)*)(?:auto(?:matic)?[- ]?reply|out of office|ooo\b|undeliverable|delivery (?:status|failure|notification)|mail delivery|newsletter|unsubscribe)\b/i
const SPAM_SUBJECT_RE =
  /\b(?:special offer|limited time|act now|don't miss|you'?ve won|free quote blast|unsubscribe)\b/i
const AUTOMATED_BODY_PHRASE_RE =
  /\b(?:this is an automated (?:message|email|notification)|do not reply to this (?:email|message)|you are receiving this (?:email|message) because)\b/i
const MARKETING_UNSUB_RE = /\bunsubscribe\b/i
const MARKETING_EXTRA_RE =
  /\b(?:view (?:this )?in (?:your )?browser|manage (?:your )?preferences|mailing list|opt[- ]out)\b/i
const LEGAL_FOOTER_RE =
  /\b(?:confidentiality notice|intended (?:solely )?for the (?:use of the )?addressee|privileged and confidential|if you (?:have )?received this (?:email|message) in error)\b/i
const SIG_DELIM_RE = /(?:^|\n)--[ \t]*(?:\n|$)/
const MOBILE_COMPOSE_FOOTER_RE = /\nSent from my [^\n]+$/i
const FAX_ONLY_LINE_RE = /\bfax\b/i
const PREFERRED_PHONE_LABEL_RE =
  /^(?:tel|telephone|phone|ph|cell|mobile|mbl|direct|office)\b|(?:cell|mobile|direct|phone|tel)\s*[:.]/i
const PERSONAL_PHONE_LABEL_RE = /\b(?:cell|mobile|direct|my (?:cell|mobile|phone|number))\b/i
const NON_PERSON_LOCAL_RE =
  /^(info|support|billing|accounts|webmaster|admin|customerservice|customer[-_]?service|invoicing|payments|news|newsletter|marketing|promo|deals|noreply|no[-_.]?reply)$/i
const TOLL_FREE_NPA_RE = /^(800|888|877|866|855|844|833)$/
const PROMOTIONAL_LOCAL_PART =
  /^(no[-_.]?reply|donotreply|do[-_.]?not[-_.]?reply|mailer[-_.]?daemon|postmaster|bounce|bounces|notifications?|newsletter|marketing|promo|unsubscribe|daemon|robot|automated|alerts?|notify|notification)$/i

export type SignaturePhoneCandidate = {
  fromEmail: string
  subject: string
  replyPreview: string
  signatureBlock: string
  phones: string[]
}

export function phoneDigitsKey(phone: string): string {
  const d = phone.replace(/\D/g, "")
  if (d.length === 11 && d.startsWith("1")) return d.slice(1)
  return d
}

export function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (!digits) return ""
  return raw.trim().startsWith("+") ? `+${digits}` : digits
}

function parseFromEmail(value: string): string {
  const trimmed = value.trim()
  const angle = trimmed.match(/<([^>]+)>/)
  return (angle ? angle[1] : trimmed).trim().toLowerCase()
}

function localPart(email: string): string {
  const at = email.lastIndexOf("@")
  return at > 0 ? email.slice(0, at) : ""
}

export function stripQuotedEmailContent(text: string): string {
  let t = text.replace(/\r\n/g, "\n")
  const split = t.search(QUOTED_REPLY_SPLIT_RE)
  if (split > 40) t = t.slice(0, split)
  t = t
    .split("\n")
    .filter((line) => !line.trimStart().startsWith(">"))
    .join("\n")
  return t.trim()
}

function looksLikeAutomatedEmailBody(body: string): boolean {
  const top = stripQuotedEmailContent(body)
  if (!top) return false
  if (AUTOMATED_BODY_PHRASE_RE.test(top)) return true
  if (LEGAL_FOOTER_RE.test(top) && MARKETING_UNSUB_RE.test(top)) return true
  return MARKETING_UNSUB_RE.test(top) && MARKETING_EXTRA_RE.test(top)
}

function isPromotionalFrom(email: string): boolean {
  const addr = parseFromEmail(email)
  if (!addr.includes("@")) return true
  const local = localPart(addr)
  if (!local) return true
  if (PROMOTIONAL_LOCAL_PART.test(local)) return true
  if (NON_PERSON_LOCAL_RE.test(local)) return true
  if (local.includes("noreply") || local.includes("donotreply") || local.includes("no-reply")) return true
  if (local.includes("unsubscribe")) return true
  return false
}

export function isTollFreePhone(phone: string): boolean {
  const key = phoneDigitsKey(phone)
  if (key.length < 10) return true
  return TOLL_FREE_NPA_RE.test(key.slice(0, 3))
}

export function isReservedDirectoryPhone(phone: string): boolean {
  const key = phoneDigitsKey(phone)
  if (key.length < 10) return true
  return key.slice(3, 6) === "555" && key.slice(6, 8) === "01"
}

export function isPertinentPersonalPhone(phone: string): boolean {
  const key = phoneDigitsKey(phone)
  if (key.length < 10) return false
  if (isTollFreePhone(phone) || isReservedDirectoryPhone(phone)) return false
  return true
}

/** True when this inbound looks like a person wrote it — not no-reply, auto-reply, or a blast. */
export function isRealPersonInboundEmail(opts: {
  fromEmail?: string
  subject?: string
  body?: string
}): boolean {
  const from = String(opts.fromEmail ?? "").trim()
  if (!from || !from.includes("@") || isPromotionalFrom(from)) return false
  const subject = String(opts.subject ?? "").trim()
  if (subject && (AUTO_REPLY_SUBJECT_RE.test(subject) || SPAM_SUBJECT_RE.test(subject))) return false
  if (looksLikeAutomatedEmailBody(opts.body ?? "")) return false
  return true
}

function looksLikeSignatureBlock(lines: string[]): boolean {
  const trimmed = lines.map((l) => l.trim()).filter(Boolean)
  if (trimmed.length === 0 || trimmed.length > 12) return false
  if (trimmed.some((l) => LEGAL_FOOTER_RE.test(l))) return false
  const long = trimmed.filter((l) => l.length > 90)
  if (long.length > 0) return false
  const text = trimmed.join("\n")
  if (!phoneRegex().test(text)) return false
  const hasLabel = trimmed.some((l) => PREFERRED_PHONE_LABEL_RE.test(l))
  const hasNameLike = trimmed.some((l) => /^[A-Z][a-z]+(?:\s+[A-Z][a-z.'-]+){0,3}$/.test(l))
  return (hasLabel && trimmed.length <= 10) || (hasNameLike && trimmed.length >= 2 && trimmed.length <= 8)
}

export function extractSenderSignatureBlock(text: string): string {
  const top = stripQuotedEmailContent(text)
  if (!top) return ""

  const delim = top.search(SIG_DELIM_RE)
  if (delim >= 0) {
    const after = top.slice(delim).replace(/^(?:\n)?--[ \t]*\n?/, "").trim()
    const afterLines = after.split("\n")
    if (looksLikeSignatureBlock(afterLines)) return afterLines.join("\n")
  }

  const withoutMobileFooter = top.replace(MOBILE_COMPOSE_FOOTER_RE, "").trim()
  const lines = withoutMobileFooter.split("\n")
  let i = lines.length - 1
  while (i >= 0 && !lines[i].trim()) i--
  const end = i
  while (i >= 0 && lines[i].trim()) i--
  const lastBlock = lines.slice(i + 1, end + 1)
  if (looksLikeSignatureBlock(lastBlock)) return lastBlock.join("\n")
  return ""
}

function phonesFromSignatureLine(line: string): string[] {
  const t = line.trim()
  if (!t) return []
  if (FAX_ONLY_LINE_RE.test(t) && !PREFERRED_PHONE_LABEL_RE.test(t)) return []
  if (LEGAL_FOOTER_RE.test(t) || MARKETING_UNSUB_RE.test(t)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const m of t.matchAll(phoneRegex())) {
    const norm = normalizePhoneDigits(m[0] ?? "")
    const key = phoneDigitsKey(norm)
    if (!isPertinentPersonalPhone(norm) || seen.has(key)) continue
    seen.add(key)
    out.push(norm)
  }
  return out
}

export function extractPhonesFromSenderSignature(text: string): string[] {
  const block = extractSenderSignatureBlock(text)
  if (!block) return []
  const labeled: string[] = []
  const unlabeled: string[] = []
  for (const line of block.split("\n")) {
    const found = phonesFromSignatureLine(line)
    if (!found.length) continue
    if (PREFERRED_PHONE_LABEL_RE.test(line.trim())) labeled.push(...found)
    else unlabeled.push(...found)
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const p of [...labeled, ...unlabeled]) {
    const key = phoneDigitsKey(p)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(p)
  }
  return out
}

/** Labeled cell/mobile/direct, or a short name card with exactly one local number. */
export function highConfidenceSignaturePhone(signatureBlock: string, phones: string[]): string | null {
  const pertinent = phones.filter(isPertinentPersonalPhone)
  if (pertinent.length !== 1) return null
  if (LEGAL_FOOTER_RE.test(signatureBlock)) return null
  if (PERSONAL_PHONE_LABEL_RE.test(signatureBlock)) return pertinent[0] ?? null
  const lines = signatureBlock.split("\n").map((l) => l.trim()).filter(Boolean)
  const hasNameLike = lines.some((l) => /^[A-Z][a-z]+(?:\s+[A-Z][a-z.'-]+){0,3}$/.test(l))
  if (hasNameLike && lines.length <= 6 && pertinent.length === 1) return pertinent[0] ?? null
  return null
}

export function collectSignaturePhoneCandidate(opts: {
  fromEmail: string
  subject?: string
  body: string
}): SignaturePhoneCandidate | null {
  if (!isRealPersonInboundEmail(opts)) return null
  const signatureBlock = extractSenderSignatureBlock(opts.body)
  if (!signatureBlock) return null
  const phones = extractPhonesFromSenderSignature(opts.body)
  if (!phones.length) return null
  const replyPreview = stripQuotedEmailContent(opts.body).slice(0, 500)
  return {
    fromEmail: parseFromEmail(opts.fromEmail),
    subject: String(opts.subject ?? "").trim(),
    replyPreview,
    signatureBlock,
    phones,
  }
}
