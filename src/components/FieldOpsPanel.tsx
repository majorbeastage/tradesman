import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react"
import type { SupabaseClient } from "@supabase/supabase-js"
import { theme } from "../styles/theme"
import {
  addMaintenanceCalendarReminder,
  emptyFieldOpsDoc,
  loadFieldOps,
  saveFieldOps,
  sumExpenseAmounts,
  sumMaintenanceEstimates,
  uploadFieldOpsFile,
  type ExpenseCategory,
  type ExpenseItem,
  type FieldOpsDoc,
  type MaintenanceInterval,
  type MaintenanceItem,
} from "../lib/fieldOps"

const card: CSSProperties = {
  border: `1px solid ${theme.border}`,
  borderRadius: 12,
  background: "#fff",
  padding: 16,
  display: "grid",
  gap: 10,
}

const input: CSSProperties = { ...theme.formInput, fontSize: 14 }

const primaryBtn: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "none",
  background: theme.primary,
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
  width: "fit-content",
}

const secondaryBtn: CSSProperties = {
  padding: "6px 10px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: theme.text,
  fontWeight: 700,
  cursor: "pointer",
}

const label: CSSProperties = { display: "grid", gap: 4, fontSize: 13, fontWeight: 700, color: theme.text }

type Props = {
  supabase: SupabaseClient | null
  userId: string | null
}

export default function FieldOpsPanel({ supabase, userId }: Props) {
  const [doc, setDoc] = useState<FieldOpsDoc>(emptyFieldOpsDoc)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState("")
  const [notice, setNotice] = useState("")
  const [equipment, setEquipment] = useState({ name: "", notes: "", interval: "monthly" as MaintenanceInterval, nextDate: "", estimatedCost: "" })
  const [expense, setExpense] = useState({
    vendor: "",
    amount: "",
    date: "",
    category: "maintenance" as ExpenseCategory,
    note: "",
    equipmentId: "",
  })
  const [file, setFile] = useState<File | null>(null)

  const reload = useCallback(async () => {
    if (!supabase || !userId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setErr("")
    try {
      setDoc(await loadFieldOps(supabase, userId))
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load maintenance and expenses.")
    } finally {
      setLoading(false)
    }
  }, [supabase, userId])

  useEffect(() => {
    void reload()
  }, [reload])

  async function persist(next: FieldOpsDoc, message: string) {
    if (!supabase || !userId) return
    setErr("")
    setNotice("")
    await saveFieldOps(supabase, userId, next)
    setDoc(next)
    setNotice(message)
  }

  async function addEquipment(e: FormEvent) {
    e.preventDefault()
    if (!equipment.name.trim() || !equipment.nextDate) {
      setErr("Name the equipment and the next service date.")
      return
    }
    const item: MaintenanceItem = {
      id: crypto.randomUUID(),
      name: equipment.name.trim(),
      notes: equipment.notes.trim(),
      interval: equipment.interval,
      nextDate: equipment.nextDate,
      estimatedCost: equipment.estimatedCost.trim(),
    }
    try {
      await persist({ ...doc, equipment: [item, ...doc.equipment] }, "Maintenance schedule saved.")
      setEquipment({ name: "", notes: "", interval: "monthly", nextDate: "", estimatedCost: "" })
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not save the schedule.")
    }
  }

  async function remind(item: MaintenanceItem) {
    if (!supabase || !userId) return
    setErr("")
    try {
      const calendarEventId = item.calendarEventId || (await addMaintenanceCalendarReminder(supabase, userId, item))
      const equipment = doc.equipment.map((row) => (row.id === item.id ? { ...row, calendarEventId } : row))
      await persist({ ...doc, equipment }, "Calendar reminder added for 8:00 AM on the next service date.")
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not add the calendar reminder.")
    }
  }

  async function addExpense(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !userId) return
    if (!expense.vendor.trim() || !expense.amount.trim()) {
      setErr("Enter the vendor and the amount.")
      return
    }
    setErr("")
    try {
      let fileName: string | undefined
      let fileUrl: string | undefined
      if (file) {
        const uploaded = await uploadFieldOpsFile(supabase, userId, file)
        fileName = uploaded.fileName
        fileUrl = uploaded.fileUrl
      }
      const item: ExpenseItem = {
        id: crypto.randomUUID(),
        vendor: expense.vendor.trim(),
        amount: expense.amount.trim(),
        date: expense.date,
        category: expense.category,
        note: expense.note.trim(),
        equipmentId: expense.equipmentId || undefined,
        fileName,
        fileUrl,
      }
      await persist({ ...doc, expenses: [item, ...doc.expenses] }, "Expense saved.")
      setExpense({ vendor: "", amount: "", date: "", category: "maintenance", note: "", equipmentId: "" })
      setFile(null)
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not save the expense.")
    }
  }

  const expenseTotal = sumExpenseAmounts(doc.expenses)
  const maintenanceTotal = sumMaintenanceEstimates(doc.equipment)

  return (
    <section style={{ display: "grid", gap: 14 }}>
      <div>
        <h2 style={{ margin: "0 0 6px", fontSize: 18, color: theme.text }}>Maintenance and expenses</h2>
        <p style={{ margin: 0, fontSize: 14, color: "#64748b", lineHeight: 1.5 }}>
          Equipment schedules, estimated service cost, a calendar reminder, and expense reports with an invoice photo or file.
          Totals: ${expenseTotal.toFixed(2)} in recorded expenses, ${maintenanceTotal.toFixed(2)} in estimated upcoming maintenance.
        </p>
      </div>
      {loading ? <p style={{ margin: 0, color: "#64748b" }}>Loading…</p> : null}
      {err ? <p style={{ margin: 0, color: "#b91c1c" }}>{err}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#15803d" }}>{notice}</p> : null}

      <form style={card} onSubmit={(e) => void addEquipment(e)}>
        <div style={{ fontWeight: 800 }}>Equipment maintenance</div>
        <label style={label}>
          Equipment
          <input style={input} value={equipment.name} onChange={(e) => setEquipment((p) => ({ ...p, name: e.target.value }))} placeholder="Compressor, truck, mower…" />
        </label>
        <label style={label}>
          Custom maintenance
          <textarea style={input} value={equipment.notes} onChange={(e) => setEquipment((p) => ({ ...p, notes: e.target.value }))} placeholder="What has to be done, and how often the shop wants it checked." />
        </label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <label style={label}>
            Repeats
            <select style={input} value={equipment.interval} onChange={(e) => setEquipment((p) => ({ ...p, interval: e.target.value as MaintenanceInterval }))}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>
          <label style={label}>
            Next service date
            <input type="date" style={input} value={equipment.nextDate} onChange={(e) => setEquipment((p) => ({ ...p, nextDate: e.target.value }))} />
          </label>
          <label style={label}>
            Estimated cost
            <input style={input} inputMode="decimal" value={equipment.estimatedCost} onChange={(e) => setEquipment((p) => ({ ...p, estimatedCost: e.target.value }))} placeholder="0.00" />
          </label>
        </div>
        <button type="submit" style={primaryBtn}>
          Save schedule
        </button>
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
          {doc.equipment.map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong> · {item.interval} · next {item.nextDate || "—"}
              {item.estimatedCost ? ` · est. $${item.estimatedCost}` : ""}
              <div style={{ color: "#64748b" }}>{item.notes}</div>
              <button type="button" onClick={() => void remind(item)} style={{ marginTop: 4, ...secondaryBtn }}>
                {item.calendarEventId ? "Reminder is on the calendar" : "Add calendar reminder"}
              </button>
            </li>
          ))}
        </ul>
      </form>

      <form style={card} onSubmit={(e) => void addExpense(e)}>
        <div style={{ fontWeight: 800 }}>Expense report</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <label style={label}>
            Vendor
            <input style={input} value={expense.vendor} onChange={(e) => setExpense((p) => ({ ...p, vendor: e.target.value }))} />
          </label>
          <label style={label}>
            Amount
            <input style={input} inputMode="decimal" value={expense.amount} onChange={(e) => setExpense((p) => ({ ...p, amount: e.target.value }))} placeholder="0.00" />
          </label>
          <label style={label}>
            Date
            <input type="date" style={input} value={expense.date} onChange={(e) => setExpense((p) => ({ ...p, date: e.target.value }))} />
          </label>
          <label style={label}>
            Category
            <select style={input} value={expense.category} onChange={(e) => setExpense((p) => ({ ...p, category: e.target.value as ExpenseCategory }))}>
              <option value="maintenance">Maintenance</option>
              <option value="fuel">Fuel</option>
              <option value="materials">Materials</option>
              <option value="other">Other</option>
            </select>
          </label>
        </div>
        <label style={label}>
          Related equipment
          <select style={input} value={expense.equipmentId} onChange={(e) => setExpense((p) => ({ ...p, equipmentId: e.target.value }))}>
            <option value="">None</option>
            {doc.equipment.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label style={label}>
          Note
          <input style={input} value={expense.note} onChange={(e) => setExpense((p) => ({ ...p, note: e.target.value }))} />
        </label>
        <label style={label}>
          Take a picture
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <label style={label}>
          Or upload an invoice
          <input
            type="file"
            accept="image/*,.pdf,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {file ? <div style={{ fontSize: 13, color: "#64748b" }}>{file.name}</div> : null}
        <button type="submit" style={primaryBtn}>
          Save expense
        </button>
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
          {doc.expenses.map((item) => (
            <li key={item.id}>
              <strong>{item.vendor}</strong> · ${item.amount || "0"} · {item.category}
              {item.date ? ` · ${item.date}` : ""}
              {item.fileUrl ? (
                <>
                  {" "}
                  · <a href={item.fileUrl} target="_blank" rel="noreferrer">{item.fileName || "Invoice"}</a>
                </>
              ) : null}
              {item.note ? <div style={{ color: "#64748b" }}>{item.note}</div> : null}
            </li>
          ))}
        </ul>
      </form>
    </section>
  )
}
