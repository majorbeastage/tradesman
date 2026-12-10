import { useEffect, useMemo, useState } from "react"
import { supabase } from "../lib/supabase"
import { useEffectiveUserId } from "../contexts/PortalViewContext"
import { useManagedByOfficeManager } from "./useManagedByOfficeManager"
import { useManagedOmCalendarPolicy } from "./useManagedOmCalendarPolicy"
import {
  loadProjectHubPrefsFromMetadata,
  resolveProjectHubAccess,
  type ProjectHubAccess,
  type ProjectHubPrefsV1,
} from "../lib/projectHubPrefs"
import { PROFILE_METADATA_APPLIED_EVENT } from "../lib/profileMetadataEvents"

export function useProjectHubAccess(): ProjectHubAccess & { prefsUserId: string | null; reload: () => void } {
  const userId = useEffectiveUserId()
  const managedByOfficeManager = useManagedByOfficeManager()
  const omPolicy = useManagedOmCalendarPolicy()
  const [prefs, setPrefs] = useState<ProjectHubPrefsV1>(() => loadProjectHubPrefsFromMetadata(null))
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const bump = () => setTick((n) => n + 1)
    window.addEventListener(PROFILE_METADATA_APPLIED_EVENT, bump)
    return () => window.removeEventListener(PROFILE_METADATA_APPLIED_EVENT, bump)
  }, [])

  useEffect(() => {
    if (!supabase || !userId) {
      setPrefs(loadProjectHubPrefsFromMetadata(null))
      return
    }
    let cancelled = false
    void supabase
      .from("profiles")
      .select("metadata")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        setPrefs(loadProjectHubPrefsFromMetadata(data?.metadata))
      })
    return () => {
      cancelled = true
    }
  }, [userId, tick])

  const access = useMemo(
    () =>
      resolveProjectHubAccess({
        prefs,
        managedByOfficeManager,
        allowProjectWorkflows: omPolicy.allow_project_workflows,
        allowDepartmentSubWorkflows: omPolicy.allow_department_sub_workflows,
      }),
    [prefs, managedByOfficeManager, omPolicy.allow_project_workflows, omPolicy.allow_department_sub_workflows],
  )

  return {
    ...access,
    prefsUserId: userId,
    reload: () => setTick((n) => n + 1),
  }
}
