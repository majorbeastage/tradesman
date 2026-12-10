import type { SupabaseClient } from "@supabase/supabase-js"

export const FIELD_OPS_META_KEY = "field_ops_v1"

export type MaintenanceInterval = "weekly" | "monthly" | "quarterly" | "yearly"

export type MaintenanceItem = {
  id: string
  name: string
  notes: string
  interval: MaintenanceInterval
  nextDate: string
  estimatedCost: string
  calendarEventId?: string
}

export type ExpenseCategory = "maintenance" | "fuel" | "materials" | "other"

export type ExpenseItem = {
  id: string
  vendor: string
  amount: string
  date: string
  category: ExpenseCategory
  note: string
  equipmentId?: string
  fileName?: string
  fileUrl?: string
}

export type FieldOpsDoc = {
  v: 1
  equipment: MaintenanceItem[]
  expenses: ExpenseItem[]
}

export function emptyFieldOpsDoc(): FieldOpsDoc {
  return { v: 1, equipment: [], expenses: [] }
}

export function parseFieldOpsDoc(metadata: unknown): FieldOpsDoc {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return emptyFieldOpsDoc()
  const raw = (metadata as Record<string, unknown>)[FIELD_OPS_META_KEY]
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyFieldOpsDoc()
  const row = raw as Record<string, unknown>
  return {
    v: 1,
    equipment: Array.isArray(row.equipment) ? row.equipment.filter(isMaintenanceItem) : [],
    expenses: Array.isArray(row.expenses) ? row.expenses.filter(isExpenseItem) : [],
  }
}

function isMaintenanceItem(value: unknown): value is MaintenanceItem {
  if (!value || typeof value !== "object") return false
  const row = value as MaintenanceItem
  return typeof row.id === "string" && typeof row.name === "string"
}

function isExpenseItem(value: unknown): value is ExpenseItem {
  if (!value || typeof value !== "object") return false
  const row = value as ExpenseItem
  return typeof row.id === "string" && typeof row.vendor === "string"
}

export async function loadFieldOps(supabase: SupabaseClient, userId: string): Promise<FieldOpsDoc> {
  const { data, error } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
  if (error) throw new Error(error.message)
  return parseFieldOpsDoc(data?.metadata)
}

export async function saveFieldOps(supabase: SupabaseClient, userId: string, doc: FieldOpsDoc): Promise<void> {
  const { data, error } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
  if (error) throw new Error(error.message)
  const prev =
    data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
      ? { ...(data.metadata as Record<string, unknown>) }
      : {}
  prev[FIELD_OPS_META_KEY] = doc
  const { error: saveErr } = await supabase.from("profiles").update({ metadata: prev }).eq("id", userId)
  if (saveErr) throw new Error(saveErr.message)
}

export async function uploadFieldOpsFile(
  supabase: SupabaseClient,
  userId: string,
  file: File,
): Promise<{ fileName: string; fileUrl: string }> {
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(0, 80) || "invoice"
  const path = `${userId}/field-ops/${crypto.randomUUID()}-${safe}`
  const { error } = await supabase.storage.from("profile-photos").upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  })
  if (error) throw new Error(error.message)
  const { data } = supabase.storage.from("profile-photos").getPublicUrl(path)
  return { fileName: file.name, fileUrl: data.publicUrl }
}

export async function addMaintenanceCalendarReminder(
  supabase: SupabaseClient,
  userId: string,
  item: MaintenanceItem,
): Promise<string> {
  const start = new Date(`${item.nextDate}T08:00:00`)
  if (Number.isNaN(start.getTime())) throw new Error("Enter the next service date before adding a calendar reminder.")
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const row = {
    user_id: userId,
    title: `Maintenance: ${item.name}`,
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    notes: [item.notes, item.estimatedCost ? `Estimated cost $${item.estimatedCost}` : "", `Repeats ${item.interval}.`]
      .filter(Boolean)
      .join("\n"),
    metadata: { kind: "maintenance_reminder", equipment_id: item.id },
  }
  let result = await supabase.from("calendar_events").insert(row).select("id").maybeSingle()
  if (result.error && /metadata/i.test(result.error.message)) {
    result = await supabase
      .from("calendar_events")
      .insert({
        user_id: row.user_id,
        title: row.title,
        start_at: row.start_at,
        end_at: row.end_at,
        notes: row.notes,
      })
      .select("id")
      .maybeSingle()
  }
  if (result.error || !result.data?.id) throw new Error(result.error?.message || "Could not add the calendar reminder.")
  return String(result.data.id)
}

export function sumExpenseAmounts(expenses: ExpenseItem[]): number {
  return expenses.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
}

export function sumMaintenanceEstimates(equipment: MaintenanceItem[]): number {
  return equipment.reduce((sum, row) => sum + (Number(row.estimatedCost) || 0), 0)
}
