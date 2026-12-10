import type { PortalConfig } from "../types/portal-builder"
import type { ManageableUserRow } from "./portalViewRules"

type CachedRole =
  | "user"
  | "new_user"
  | "demo_user"
  | "office_manager"
  | "admin"
  | "corporate_management"
  | "corporate_external"
  | "corporate_internal"

const AUTH_KEY = (userId: string) => `tradesman_auth_profile_v1:${userId}`
const VIEW_KEY = (userId: string) => `tradesman_view_as_users_v1:${userId}`

const ROLES: CachedRole[] = [
  "user",
  "new_user",
  "demo_user",
  "office_manager",
  "admin",
  "corporate_management",
  "corporate_external",
  "corporate_internal",
]

export type CachedAuthProfile = {
  role: CachedRole
  clientId: string
  portalConfig: PortalConfig | null
}

export function isDataApiOutageMessage(msg: string): boolean {
  return /schema cache|PGRST002|timed out|timeout|503/i.test(msg)
}

function parseRole(raw: unknown): CachedRole | null {
  return typeof raw === "string" && (ROLES as string[]).includes(raw) ? (raw as CachedRole) : null
}

export function readCachedAuthProfile(userId: string): CachedAuthProfile | null {
  if (!userId) return null
  try {
    const raw = localStorage.getItem(AUTH_KEY(userId))
    if (!raw) return null
    const o = JSON.parse(raw) as Record<string, unknown>
    const role = parseRole(o.role)
    if (!role) return null
    return {
      role,
      clientId: typeof o.clientId === "string" && o.clientId.trim() ? o.clientId : "00000000-0000-0000-0000-000000000001",
      portalConfig: o.portalConfig && typeof o.portalConfig === "object" ? (o.portalConfig as PortalConfig) : null,
    }
  } catch {
    return null
  }
}

export function writeCachedAuthProfile(userId: string, row: CachedAuthProfile): void {
  if (!userId || !row.role) return
  try {
    localStorage.setItem(AUTH_KEY(userId), JSON.stringify(row))
  } catch {
    /* ignore quota */
  }
}

export function readCachedViewAsUsers(userId: string): {
  directory: ManageableUserRow[]
  orgRows: ManageableUserRow[]
} | null {
  if (!userId) return null
  try {
    const raw = sessionStorage.getItem(VIEW_KEY(userId)) ?? localStorage.getItem(VIEW_KEY(userId))
    if (!raw) return null
    const o = JSON.parse(raw) as { directory?: ManageableUserRow[]; orgRows?: ManageableUserRow[] }
    const directory = Array.isArray(o.directory) ? o.directory.filter((r) => r && typeof r.userId === "string") : []
    const orgRows = Array.isArray(o.orgRows) ? o.orgRows.filter((r) => r && typeof r.userId === "string") : []
    if (directory.length === 0) return null
    return { directory, orgRows }
  } catch {
    return null
  }
}

export function writeCachedViewAsUsers(
  userId: string,
  directory: ManageableUserRow[],
  orgRows: ManageableUserRow[],
): void {
  if (!userId || directory.length === 0) return
  try {
    const payload = JSON.stringify({ directory, orgRows })
    localStorage.setItem(VIEW_KEY(userId), payload)
    sessionStorage.setItem(VIEW_KEY(userId), payload)
  } catch {
    /* ignore */
  }
}
