/** Account-level Project View assignment settings — profiles.metadata.project_view_settings_v1 */

export const PROJECT_VIEW_SETTINGS_META_KEY = "project_view_settings_v1"

export type ProjectExternalFieldKey = "name" | "email" | "phone" | "title" | "company"
export type ProjectFieldRequirement = "required" | "optional" | "hidden"

export const PROJECT_EXTERNAL_FIELD_DEFS: Array<{ key: ProjectExternalFieldKey; label: string; lockRequired?: boolean }> = [
  { key: "name", label: "Name", lockRequired: true },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone number" },
  { key: "title", label: "Title" },
  { key: "company", label: "Company" },
]

export type ProjectViewSettingsV1 = {
  v: 1
  allow_multiple_assignees: boolean
  external_fields: Record<ProjectExternalFieldKey, ProjectFieldRequirement>
  updated_at: string
}

function emptySettings(): ProjectViewSettingsV1 {
  return {
    v: 1,
    allow_multiple_assignees: false,
    external_fields: {
      name: "required",
      email: "optional",
      phone: "optional",
      title: "optional",
      company: "hidden",
    },
    updated_at: new Date().toISOString(),
  }
}

function parseReq(raw: unknown, fallback: ProjectFieldRequirement): ProjectFieldRequirement {
  if (raw === "required" || raw === "optional" || raw === "hidden") return raw
  return fallback
}

export function parseProjectViewSettings(raw: unknown): ProjectViewSettingsV1 {
  const base = emptySettings()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  const fields =
    o.external_fields && typeof o.external_fields === "object" && !Array.isArray(o.external_fields)
      ? (o.external_fields as Record<string, unknown>)
      : {}
  return {
    v: 1,
    allow_multiple_assignees: o.allow_multiple_assignees === true,
    external_fields: {
      name: "required",
      email: parseReq(fields.email, base.external_fields.email),
      phone: parseReq(fields.phone, base.external_fields.phone),
      title: parseReq(fields.title, base.external_fields.title),
      company: parseReq(fields.company, base.external_fields.company),
    },
    updated_at: typeof o.updated_at === "string" ? o.updated_at : base.updated_at,
  }
}

export function loadProjectViewSettingsFromMetadata(metadata: unknown): ProjectViewSettingsV1 {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return emptySettings()
  return parseProjectViewSettings((metadata as Record<string, unknown>)[PROJECT_VIEW_SETTINGS_META_KEY])
}

export function mergeProjectViewSettingsMetadata(
  prevMeta: Record<string, unknown>,
  settings: ProjectViewSettingsV1,
): Record<string, unknown> {
  return {
    ...prevMeta,
    [PROJECT_VIEW_SETTINGS_META_KEY]: { ...settings, v: 1, updated_at: new Date().toISOString() },
  }
}
