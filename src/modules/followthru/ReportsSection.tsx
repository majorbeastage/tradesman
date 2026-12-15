import { useMemo, useState } from "react"
import { nodesInTreeOrder, uid, type ChartKind, type ReportChart, type ReportQuery, type ReportSource, type ScheduleFrequency } from "../../lib/followthru/model"
import { chartBuckets, columnCatalog, reportRows, scheduleLabel, type ReportRow } from "../../lib/followthru/reports"
import { followThru, useFollowThru } from "../../lib/followthru/store"
import { Banner, Btn, Check, controlStyle, Field, Panel, stackStyle, useTone } from "./tone"

const SOURCES: { id: ReportSource; label: string }[] = [
  { id: "items", label: "Projects and items" },
  { id: "contacts", label: "Directory" },
  { id: "calls", label: "Call log" },
  { id: "tickets", label: "Email tickets" },
  { id: "steps", label: "Workflow steps" },
]

function freshReport(nodeId: string): ReportQuery {
  return {
    id: uid("rpt"),
    name: "New report",
    source: "calls",
    nodeId,
    includeChildren: true,
    columns: ["call.when", "call.item", "call.from", "call.to", "call.result"],
    charts: [],
    schedule: null,
  }
}

export function ReportsSection({ focusId }: { focusId: string }) {
  const state = useFollowThru()
  const tone = useTone()
  const input = controlStyle(tone)
  const reports = state.reports ?? []
  const [draft, setDraft] = useState<ReportQuery>(() => reports[0] ? structuredClone(reports[0]) : freshReport(focusId || "node_root"))
  const [chartTitle, setChartTitle] = useState("New graphic")
  const [chartKind, setChartKind] = useState<ChartKind>("bar")
  const [groupBy, setGroupBy] = useState("")
  const [compareBy, setCompareBy] = useState("")
  const [metric, setMetric] = useState<"count" | "duration">("count")
  const catalog = columnCatalog(state, draft.source)
  const rows = useMemo(() => reportRows(state, draft), [state, draft])
  const tree = nodesInTreeOrder(state)
  const labelOf = (id: string) => catalog.find((column) => column.id === id)?.label ?? id

  function load(report: ReportQuery) {
    setDraft(structuredClone(report))
  }

  function toggleColumn(id: string, on: boolean) {
    setDraft((current) => ({
      ...current,
      columns: on ? [...current.columns, id] : current.columns.filter((column) => column !== id),
    }))
  }

  function move(id: string, dir: -1 | 1) {
    setDraft((current) => {
      const columns = [...current.columns]
      const index = columns.indexOf(id)
      const next = index + dir
      if (index < 0 || next < 0 || next >= columns.length) return current
      const [item] = columns.splice(index, 1)
      columns.splice(next, 0, item)
      return { ...current, columns }
    })
  }

  function setSource(source: ReportSource) {
    const nextCatalog = columnCatalog(state, source)
    setDraft((current) => ({ ...current, source, columns: nextCatalog.slice(0, 5).map((column) => column.id), charts: [] }))
  }

  function addChart() {
    const chart: ReportChart = {
      id: uid("cht"),
      title: chartTitle.trim() || "Graphic",
      kind: chartKind,
      groupBy: groupBy || draft.columns[0] || "",
      compareBy: chartKind === "compare" ? compareBy : "",
      metric,
    }
    if (!chart.groupBy) return
    setDraft((current) => ({ ...current, charts: [...current.charts, chart] }))
  }

  return (
    <div style={stackStyle()}>
      <Panel title="Automatic reports">
        <p style={{ margin: "0 0 10px", color: tone.muted, fontSize: 13, lineHeight: 1.45 }}>
          Saved queries pull on a schedule. Open one to change the columns or the graphic, or stop it. This is the same report shape the Tradesman reporting dialogue will use: pick a record, pick the fields, set the order, then choose a graphic.
        </p>
        <div style={{ display: "grid", gap: 8 }}>
          {reports.filter((report) => report.schedule).map((report) => (
            <div key={report.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center", border: `1px solid ${tone.line}`, borderRadius: 10, padding: 10 }}>
              <div>
                <strong>{report.name}</strong>
                <div style={{ color: tone.muted, fontSize: 12 }}>{scheduleLabel(report)}{report.schedule?.lastRun ? ` · Last pull ${new Date(report.schedule.lastRun).toLocaleString()}` : ""}</div>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Btn kind="ghost" onClick={() => load(report)}>Edit</Btn>
                <Btn kind="ghost" onClick={() => followThru.runReport(report.id)}>Run now</Btn>
                <Btn kind="danger" disabled={!report.schedule?.enabled} onClick={() => { followThru.stopReport(report.id); if (draft.id === report.id && draft.schedule) setDraft({ ...draft, schedule: { ...draft.schedule, enabled: false } }) }}>Stop</Btn>
              </div>
            </div>
          ))}
          {reports.every((report) => !report.schedule) ? <Banner>No report is pulling on a schedule.</Banner> : null}
        </div>
      </Panel>

      <Panel
        title="Report builder"
        action={<Btn kind="ghost" onClick={() => setDraft(freshReport(focusId || state.nodes.find((node) => !node.parentId)?.id || ""))}>New report</Btn>}
      >
        <div style={stackStyle()}>
          <Field label="Open a saved query">
            <select style={input} value={reports.some((report) => report.id === draft.id) ? draft.id : ""} onChange={(event) => {
              const report = reports.find((item) => item.id === event.target.value)
              if (report) load(report)
            }}>
              <option value="">Unsaved draft</option>
              {reports.map((report) => <option key={report.id} value={report.id}>{report.name}</option>)}
            </select>
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            <Field label="Name"><input style={input} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
            <Field label="Record">
              <select style={input} value={draft.source} onChange={(event) => setSource(event.target.value as ReportSource)}>
                {SOURCES.map((source) => <option key={source.id} value={source.id}>{source.label}</option>)}
              </select>
            </Field>
            <Field label="Project or item">
              <select style={input} value={draft.nodeId} onChange={(event) => setDraft({ ...draft, nodeId: event.target.value })}>
                <option value="">Whole network</option>
                {tree.map(({ node, depth }) => <option key={node.id} value={node.id}>{`${"— ".repeat(depth)}${node.name}`}</option>)}
              </select>
            </Field>
          </div>
          <Check checked={draft.includeChildren} onChange={(includeChildren) => setDraft({ ...draft, includeChildren })} label="Include items under the one you picked" />
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: tone.muted, marginBottom: 6 }}>Fields</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {catalog.map((column) => (
                <Check key={column.id} checked={draft.columns.includes(column.id)} onChange={(on) => toggleColumn(column.id, on)} label={column.label} />
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {draft.columns.map((id, index) => (
              <div key={id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span style={{ flex: 1 }}>{index + 1}. {labelOf(id)}</span>
                <Btn kind="quiet" onClick={() => move(id, -1)}>Up</Btn>
                <Btn kind="quiet" onClick={() => move(id, 1)}>Down</Btn>
                <Btn kind="danger" onClick={() => toggleColumn(id, false)}>Remove</Btn>
              </div>
            ))}
          </div>
          <div style={{ overflow: "auto", border: `1px solid ${tone.line}`, borderRadius: 10 }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  {draft.columns.map((id) => <th key={id} style={{ textAlign: "left", padding: 8, borderBottom: `1px solid ${tone.line}`, color: tone.muted }}>{labelOf(id)}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 40).map((row, index) => (
                  <tr key={index}>
                    {draft.columns.map((id) => <td key={id} style={{ padding: 8, borderBottom: `1px solid ${tone.line}`, verticalAlign: "top" }}>{row.cells[id] || "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ color: tone.muted, fontSize: 12 }}>{rows.length} row{rows.length === 1 ? "" : "s"}{rows.length > 40 ? " · showing the first 40" : ""}</div>
          <Btn kind="ghost" onClick={() => downloadCsv(`${draft.name || "report"}.csv`, draft.columns.map(labelOf), rows, draft.columns)}>Download this sheet</Btn>
        </div>
      </Panel>

      <Panel title="Graphics">
        <p style={{ marginTop: 0, color: tone.muted, fontSize: 13 }}>Add a graphic from the fields in this report. A comparison puts a second field beside the first, so you can see results by person, or steps by item.</p>
        <div style={{ display: "grid", gap: 14 }}>
          {draft.charts.map((chart) => (
            <div key={chart.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                <strong>{chart.title}</strong>
                <Btn kind="danger" onClick={() => setDraft({ ...draft, charts: draft.charts.filter((item) => item.id !== chart.id) })}>Remove</Btn>
              </div>
              <ChartView rows={rows} chart={chart} metric={chart.metric} />
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginTop: 12 }}>
          <Field label="Title"><input style={input} value={chartTitle} onChange={(event) => setChartTitle(event.target.value)} /></Field>
          <Field label="Kind">
            <select style={input} value={chartKind} onChange={(event) => setChartKind(event.target.value as ChartKind)}>
              <option value="bar">One field</option>
              <option value="compare">Compare two fields</option>
            </select>
          </Field>
          <Field label="Group by">
            <select style={input} value={groupBy || draft.columns[0] || ""} onChange={(event) => setGroupBy(event.target.value)}>
              {draft.columns.map((id) => <option key={id} value={id}>{labelOf(id)}</option>)}
            </select>
          </Field>
          {chartKind === "compare" ? (
            <Field label="Compare with">
              <select style={input} value={compareBy} onChange={(event) => setCompareBy(event.target.value)}>
                {draft.columns.map((id) => <option key={id} value={id}>{labelOf(id)}</option>)}
              </select>
            </Field>
          ) : null}
          <Field label="Measure">
            <select style={input} value={metric} onChange={(event) => setMetric(event.target.value === "duration" ? "duration" : "count")}>
              <option value="count">How many</option>
              <option value="duration">Call minutes</option>
            </select>
          </Field>
          <Btn onClick={addChart}>Add graphic</Btn>
        </div>
      </Panel>

      <Panel title="Schedule">
        <Check
          checked={Boolean(draft.schedule?.enabled)}
          onChange={(enabled) => setDraft({
            ...draft,
            schedule: {
              frequency: draft.schedule?.frequency ?? "weekly",
              time: draft.schedule?.time ?? "07:00",
              weekday: draft.schedule?.weekday ?? 1,
              dayOfMonth: draft.schedule?.dayOfMonth ?? 1,
              lastRun: draft.schedule?.lastRun ?? "",
              enabled,
            },
          })}
          label="Pull this report on a schedule"
        />
        {draft.schedule ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginTop: 10 }}>
            <Field label="How often">
              <select style={input} value={draft.schedule.frequency} onChange={(event) => setDraft({ ...draft, schedule: { ...draft.schedule!, frequency: event.target.value as ScheduleFrequency } })}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
            <Field label="Time"><input style={input} value={draft.schedule.time} onChange={(event) => setDraft({ ...draft, schedule: { ...draft.schedule!, time: event.target.value } })} /></Field>
            {draft.schedule.frequency === "weekly" ? (
              <Field label="Day">
                <select style={input} value={draft.schedule.weekday} onChange={(event) => setDraft({ ...draft, schedule: { ...draft.schedule!, weekday: Number(event.target.value) } })}>
                  {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, index) => <option key={day} value={index}>{day}</option>)}
                </select>
              </Field>
            ) : null}
            {draft.schedule.frequency === "monthly" ? (
              <Field label="Day of month"><input style={input} value={String(draft.schedule.dayOfMonth)} onChange={(event) => setDraft({ ...draft, schedule: { ...draft.schedule!, dayOfMonth: Number(event.target.value) || 1 } })} /></Field>
            ) : null}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <Btn onClick={() => followThru.saveReport(draft)}>Save query</Btn>
          <Btn kind="danger" onClick={() => { followThru.removeReport(draft.id); setDraft(freshReport(focusId || "")) }}>Delete query</Btn>
        </div>
      </Panel>
    </div>
  )
}

function ChartView({ rows, chart, metric }: { rows: ReportRow[]; chart: ReportChart; metric: "count" | "duration" }) {
  const tone = useTone()
  const buckets = chartBuckets(rows, chart)
  const max = Math.max(1, ...buckets.map((bucket) => bucket.value))
  const groups = [...new Set(buckets.map((bucket) => bucket.group))].slice(0, 12)
  const series = [...new Set(buckets.map((bucket) => bucket.series))]
  const colors = [tone.accent, tone.warn, "#7eb6ff", tone.ok]
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
      {groups.map((group) => (
        <div key={group}>
          <div style={{ fontSize: 12, marginBottom: 4 }}>{group}</div>
          {series.map((name, index) => {
            const value = buckets.find((bucket) => bucket.group === group && bucket.series === name)?.value ?? 0
            if (value === 0 && series.length > 1) return null
            const width = `${Math.max(4, (value / max) * 100)}%`
            const text = metric === "duration" ? `${Math.round(value / 60)} min` : String(value)
            return (
              <div key={name} style={{ display: "grid", gridTemplateColumns: "88px 1fr 48px", gap: 6, alignItems: "center", marginBottom: 3 }}>
                <span style={{ fontSize: 11, color: tone.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{series.length > 1 ? name : ""}</span>
                <div style={{ height: 8, background: tone.panel2, borderRadius: 99 }}>
                  <div style={{ width, height: "100%", borderRadius: 99, background: colors[index % colors.length] }} />
                </div>
                <span style={{ fontSize: 11 }}>{text}</span>
              </div>
            )
          })}
        </div>
      ))}
      {groups.length === 0 ? <div style={{ color: tone.muted, fontSize: 13 }}>Nothing to chart for these fields yet.</div> : null}
    </div>
  )
}

function downloadCsv(filename: string, headers: string[], rows: ReportRow[], ids: string[]) {
  const escape = (value: string) => /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
  const text = [headers.map(escape).join(","), ...rows.map((row) => ids.map((id) => escape(row.cells[id] ?? "")).join(","))].join("\n")
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
