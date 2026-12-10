/** Per-user Project / department workflow flags — profiles.metadata.project_hub_prefs_v1 */

export const PROJECT_HUB_PREFS_META_KEY = "project_hub_prefs_v1"

export type ProjectHubOptionalFieldKey = "property_address" | "parcel_or_unit" | "target_close" | "notes"

export const PROJECT_HUB_OPTIONAL_FIELD_DEFS: Array<{ key: ProjectHubOptionalFieldKey; label: string }> = [
  { key: "property_address", label: "Property address" },
  { key: "parcel_or_unit", label: "Parcel / unit" },
  { key: "target_close", label: "Target close / completion" },
  { key: "notes", label: "Project notes" },
]

export type ProjectHubPrefsV1 = {
  v: 1
  /** Show Project Workflows + Project View for this user. */
  include_project_workflows: boolean
  /** Show Department & customer workflow as a subsidiary of the main chart. */
  include_department_sub_workflows: boolean
  /** After creating a project, open step assignment instead of requiring users on the template. */
  assign_worksteps_after_create: boolean
  optional_field_keys: ProjectHubOptionalFieldKey[]
  updated_at: string
}

function emptyPrefs(): ProjectHubPrefsV1 {
  return {
    v: 1,
    include_project_workflows: false,
    include_department_sub_workflows: true,
    assign_worksteps_after_create: true,
    optional_field_keys: [],
    updated_at: new Date().toISOString(),
  }
}

const OPTIONAL_KEYS = new Set<ProjectHubOptionalFieldKey>(
  PROJECT_HUB_OPTIONAL_FIELD_DEFS.map((d) => d.key),
)

export function parseProjectHubPrefs(raw: unknown): ProjectHubPrefsV1 {
  const base = emptyPrefs()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  const keys = Array.isArray(o.optional_field_keys)
    ? o.optional_field_keys.filter((k): k is ProjectHubOptionalFieldKey => typeof k === "string" && OPTIONAL_KEYS.has(k as ProjectHubOptionalFieldKey))
    : []
  return {
    v: 1,
    include_project_workflows: o.include_project_workflows === true,
    include_department_sub_workflows: o.include_department_sub_workflows !== false,
    assign_worksteps_after_create: o.assign_worksteps_after_create !== false,
    optional_field_keys: keys,
    updated_at: typeof o.updated_at === "string" ? o.updated_at : base.updated_at,
  }
}

export function loadProjectHubPrefsFromMetadata(metadata: unknown): ProjectHubPrefsV1 {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return emptyPrefs()
  return parseProjectHubPrefs((metadata as Record<string, unknown>)[PROJECT_HUB_PREFS_META_KEY])
}

export function mergeProjectHubPrefsMetadata(
  prevMeta: Record<string, unknown>,
  prefs: ProjectHubPrefsV1,
): Record<string, unknown> {
  return {
    ...prevMeta,
    [PROJECT_HUB_PREFS_META_KEY]: { ...prefs, v: 1, updated_at: new Date().toISOString() },
  }
}

export type ProjectHubAccess = {
  includeProjectWorkflows: boolean
  includeDepartmentSubWorkflows: boolean
  assignWorkstepsAfterCreate: boolean
  optionalFieldKeys: ProjectHubOptionalFieldKey[]
  prefs: ProjectHubPrefsV1
}

/**
 * Owner / solo users follow their own workflow Settings checkboxes.
 * Managed team members follow Team Management grants (shared from the owner).
 */
export function resolveProjectHubAccess(opts: {
  prefs: ProjectHubPrefsV1
  managedByOfficeManager: boolean
  allowProjectWorkflows?: boolean
  allowDepartmentSubWorkflows?: boolean
}): ProjectHubAccess {
  const includeProjectWorkflows = opts.managedByOfficeManager
    ? opts.allowProjectWorkflows === true
    : opts.prefs.include_project_workflows
  const includeDepartmentSubWorkflows = opts.managedByOfficeManager
    ? opts.allowDepartmentSubWorkflows !== false
    : opts.prefs.include_department_sub_workflows
  return {
    includeProjectWorkflows,
    includeDepartmentSubWorkflows,
    assignWorkstepsAfterCreate: opts.prefs.assign_worksteps_after_create,
    optionalFieldKeys: opts.prefs.optional_field_keys,
    prefs: opts.prefs,
  }
}
