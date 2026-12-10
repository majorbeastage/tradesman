const PROJECT_FOCUS_KEY = "tradesman_customers_focus_project_id"
export const CUSTOMERS_PROJECTS_PAGE = "customers-projects"

export function queueProjectFocus(projectId: string): void {
  if (!projectId || typeof window === "undefined") return
  try {
    sessionStorage.setItem(PROJECT_FOCUS_KEY, projectId)
  } catch {
    /* ignore */
  }
}

export function consumeQueuedProjectFocus(): string | null {
  if (typeof window === "undefined") return null
  try {
    const id = (sessionStorage.getItem(PROJECT_FOCUS_KEY) ?? "").trim()
    if (id) {
      sessionStorage.removeItem(PROJECT_FOCUS_KEY)
      return id
    }
  } catch {
    /* ignore */
  }
  return null
}

export function navigateToCustomersProjects(setPage?: (page: string) => void, projectId?: string): void {
  if (projectId) queueProjectFocus(projectId)
  setPage?.(CUSTOMERS_PROJECTS_PAGE)
}
