import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { theme } from "../../styles/theme"
import { supabase } from "../../lib/supabase"
import { loadCustomersForCustomReceipt } from "../../lib/customReceipt"
import CustomerSearchPicker from "../CustomerSearchPicker"
import {
  businessWorkflowToEntry,
  cloneWorkflowDoc,
  entryToBusinessWorkflowDoc,
  mergeEntryIntoSavedWorkflow,
  mergeWorkflowDocs,
  removeSavedWorkflowEntry,
  type SavedWorkflowEntry,
  type SavedWorkflowScopeKind,
  type SavedWorkflowsLibrary,
  upsertSavedWorkflowEntry,
} from "../../lib/savedWorkflows"
import {
  WORKFLOW_TEMPLATE_CATALOG,
  customerTemplateOptions,
  departmentTemplateOptions,
  generalTemplateOptions,
  workflowTemplateById,
} from "../../lib/workflowTemplates"
import {
  businessWorkflowToProjectEntry,
  removeProjectWorkflowEntry,
  upsertProjectWorkflowEntry,
  type ProjectWorkflowsLibrary,
} from "../../lib/projectWorkflows"
import { PROJECT_WORKFLOW_TEMPLATE_CATALOG, projectWorkflowTemplateById } from "../../lib/projectWorkflowTemplates"
import { type ProjectHubPrefsV1 } from "../../lib/projectHubPrefs"
import {
  DOCUMENT_NUMBER_DIGIT_OPTIONS,
  buildDocumentNumberFormat,
  clampDocumentNumberDigits,
  formatDocumentNumber,
  type DocumentNumberFormatSettings,
} from "../../lib/documentNumberFormat"
import { PLATFORM_DEPARTMENT_KEYS } from "../../lib/platformEmailDepartments"
import { businessWorkflowFromVoiceResult, fetchWorkflowFromVoice } from "../../lib/workflowFromVoiceApi"
import { getPlatformToolsAccessToken } from "../../lib/specialtyReportAssistantApi"
import { useSpeechRecognitionInput } from "../../lib/useSpeechRecognitionInput"
import type { BusinessWorkflowDoc } from "../../lib/businessWorkflow"
import type { OrgChartNode } from "../../lib/organizationChart"

type HubPanel = "saved" | "dept-customer" | "projects" | "settings" | null

type CustomerOption = { id: string; display_name: string; phone?: string; email?: string; service_address?: string }

type Props = {
  userId: string | null
  liveDoc: BusinessWorkflowDoc
  savedLibrary: SavedWorkflowsLibrary
  projectLibrary: ProjectWorkflowsLibrary
  orgChartRoles: OrgChartNode[]
  hubPanel: HubPanel
  onHubPanelChange: (panel: HubPanel) => void
  onApplyLiveDoc: (doc: BusinessWorkflowDoc) => void
  onPersistSavedLibrary: (library: SavedWorkflowsLibrary) => Promise<void>
  onPersistProjectLibrary: (library: ProjectWorkflowsLibrary) => Promise<void>
  onEditProjectWorkflow?: (entryId: string) => void
  showDepartmentPanel: boolean
  showProjectsPanel: boolean
  prefs: ProjectHubPrefsV1
  onPersistPrefs: (prefs: ProjectHubPrefsV1) => Promise<void>
  projectNumber?: DocumentNumberFormatSettings
  onPersistProjectNumber?: (input: { prefix: string; sequenceDigits: 3 | 4 | 5 | 6; enabled: boolean }) => Promise<void>
  canEdit: boolean
}

const secondaryBtn: CSSProperties = {
  padding: "8px 14px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
  color: theme.text,
}

const primaryBtn: CSSProperties = {
  ...secondaryBtn,
  background: theme.primary,
  borderColor: theme.primary,
  color: "#fff",
}

export function WorkflowHubNavButtons({
  hubPanel,
  onHubPanelChange,
  showDepartmentPanel,
  showProjectsPanel,
}: {
  hubPanel: HubPanel
  onHubPanelChange: (panel: HubPanel) => void
  showDepartmentPanel: boolean
  showProjectsPanel: boolean
}) {
  return (
    <>
      {showDepartmentPanel ? (
        <button
          type="button"
          onClick={() => onHubPanelChange(hubPanel === "dept-customer" ? null : "dept-customer")}
          style={{
            ...secondaryBtn,
            borderColor: hubPanel === "dept-customer" ? theme.primary : theme.border,
            color: hubPanel === "dept-customer" ? theme.primary : theme.text,
          }}
        >
          Department &amp; customer workflow
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onHubPanelChange(hubPanel === "saved" ? null : "saved")}
        style={{
          ...secondaryBtn,
          borderColor: hubPanel === "saved" ? theme.primary : theme.border,
          color: hubPanel === "saved" ? theme.primary : theme.text,
        }}
      >
        Saved workflows
      </button>
      {showProjectsPanel ? (
        <button
          type="button"
          onClick={() => onHubPanelChange(hubPanel === "projects" ? null : "projects")}
          style={{
            ...secondaryBtn,
            borderColor: hubPanel === "projects" ? theme.primary : theme.border,
            color: hubPanel === "projects" ? theme.primary : theme.text,
          }}
        >
          Project Workflows
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onHubPanelChange(hubPanel === "settings" ? null : "settings")}
        style={{
          ...secondaryBtn,
          borderColor: hubPanel === "settings" ? theme.primary : theme.border,
          color: hubPanel === "settings" ? theme.primary : theme.text,
        }}
      >
        Settings
      </button>
    </>
  )
}

export function WorkflowVoiceAttendant({
  onApply,
}: {
  onApply: (doc: BusinessWorkflowDoc, mode: "replace" | "merge") => void
}) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")
  const [importMode, setImportMode] = useState<"replace" | "merge">("replace")

  const onSpeechDisplay = useCallback((t: string) => setText(t), [])

  const { speechSupported, listening, startListening, stopListening } = useSpeechRecognitionInput(onSpeechDisplay, {
    preferLiveTranscript: true,
    onSessionEnd: (finalText: string) => {
      if (finalText.trim()) setText(finalText.trim())
    },
  })

  async function buildFromVoice() {
    const utterance = text.trim()
    if (!utterance) {
      setNote("Describe your process first — type or tap the microphone.")
      return
    }
    setBusy(true)
    setNote("")
    try {
      const token = await getPlatformToolsAccessToken()
      const result = await fetchWorkflowFromVoice(token, utterance)
      const doc = businessWorkflowFromVoiceResult(result)
      onApply(doc, importMode)
      setNote(result.note ?? (result.fallback ? "Workflow created (basic layout)." : "Workflow created from your description."))
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not build workflow.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <details
      style={{
        marginBottom: 14,
        borderRadius: 10,
        border: `1px solid ${theme.border}`,
        background: "#fff",
        padding: "10px 14px",
      }}
    >
      <summary style={{ cursor: "pointer", fontWeight: 700, color: "#334155" }}>AI workflow attendant (voice or text)</summary>
      <p style={{ margin: "10px 0 8px", fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>
        Describe your process out loud — e.g. &quot;Customer calls in, reception builds an estimate, parts approves, then
        accounting bills.&quot; Works in live and sandbox.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
        <label style={{ display: "grid", gap: 4, flex: "1 1 240px", fontSize: 12, fontWeight: 600 }}>
          Your description
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Describe steps and who approves what…"
            style={{ ...theme.formInput, resize: "vertical", minHeight: 72 }}
          />
        </label>
        {speechSupported ? (
          <button
            type="button"
            onClick={() => (listening ? stopListening() : startListening())}
            style={{
              ...secondaryBtn,
              borderColor: listening ? "#fecaca" : theme.border,
              color: listening ? "#b91c1c" : theme.text,
            }}
          >
            {listening ? "Stop listening" : "🎤 Listen"}
          </button>
        ) : null}
        <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
          Apply as
          <select value={importMode} onChange={(e) => setImportMode(e.target.value as "replace" | "merge")} style={theme.formInput}>
            <option value="replace">Create / replace live workflow</option>
            <option value="merge">Merge into live workflow</option>
          </select>
        </label>
        <button type="button" onClick={() => void buildFromVoice()} disabled={busy} style={primaryBtn}>
          {busy ? "Building…" : "Build workflow"}
        </button>
      </div>
      {note ? <p style={{ margin: "8px 0 0", fontSize: 12, color: "#059669" }}>{note}</p> : null}
    </details>
  )
}

export default function WorkflowHubPanels({
  userId,
  liveDoc,
  savedLibrary,
  projectLibrary,
  orgChartRoles,
  hubPanel,
  onHubPanelChange,
  onApplyLiveDoc,
  onPersistSavedLibrary,
  onPersistProjectLibrary,
  onEditProjectWorkflow,
  showDepartmentPanel,
  showProjectsPanel,
  prefs,
  onPersistPrefs,
  projectNumber,
  onPersistProjectNumber,
  canEdit,
}: Props) {
  const [customers, setCustomers] = useState<CustomerOption[]>([])
  const [scopeKind, setScopeKind] = useState<"department" | "customer" | "template">("department")
  const [departmentKey, setDepartmentKey] = useState("")
  const [customerId, setCustomerId] = useState("")
  const [templateId, setTemplateId] = useState(WORKFLOW_TEMPLATE_CATALOG[0]?.id ?? "")
  const [importTarget, setImportTarget] = useState<"new-live" | "merge-live" | "new-saved" | "merge-saved">("new-saved")
  const [projectTemplateId, setProjectTemplateId] = useState(PROJECT_WORKFLOW_TEMPLATE_CATALOG[0]?.id ?? "")
  const [projectTitle, setProjectTitle] = useState("")
  const [prefsDraft, setPrefsDraft] = useState(prefs)
  const [prjPrefix, setPrjPrefix] = useState(projectNumber?.prefix ?? "PRJ")
  const [prjDigits, setPrjDigits] = useState(String(projectNumber?.sequenceDigits ?? 4))
  const [prjEnabled, setPrjEnabled] = useState(projectNumber?.enabled === true)

  useEffect(() => {
    setPrefsDraft(prefs)
  }, [prefs])

  useEffect(() => {
    if (!projectNumber) return
    setPrjPrefix(projectNumber.prefix)
    setPrjDigits(String(projectNumber.sequenceDigits))
    setPrjEnabled(projectNumber.enabled === true)
  }, [projectNumber])

  useEffect(() => {
    if (scopeKind === "department") setImportTarget("new-saved")
  }, [scopeKind])
  const [mergeSavedId, setMergeSavedId] = useState("")
  const [savedTitle, setSavedTitle] = useState("")
  const [flash, setFlash] = useState("")

  useEffect(() => {
    if (!supabase || !userId) return
    let cancelled = false
    void loadCustomersForCustomReceipt(supabase, userId).then((rows) => {
      if (cancelled) return
      setCustomers(rows)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  const departmentOptions = useMemo(() => {
    const platform = PLATFORM_DEPARTMENT_KEYS.map((d: { key: string; label: string }) => ({
      key: `platform:${d.key}`,
      label: d.label,
      templateId: `dept-${d.key}`,
    }))
    const roles = orgChartRoles.map((r) => ({
      key: `org:${r.id}`,
      label: r.label,
      templateId: "",
    }))
    return [...platform, ...roles]
  }, [orgChartRoles])

  useEffect(() => {
    if (!departmentKey && departmentOptions.length) {
      setDepartmentKey(departmentOptions[0].key)
      if (departmentOptions[0].templateId) setTemplateId(departmentOptions[0].templateId)
    }
  }, [departmentKey, departmentOptions])

  const templateOptions = useMemo(() => {
    if (scopeKind === "department") return departmentTemplateOptions()
    if (scopeKind === "customer") return customerTemplateOptions()
    return generalTemplateOptions()
  }, [scopeKind])

  useEffect(() => {
    if (templateOptions.length && !templateOptions.some((t) => t.id === templateId)) {
      setTemplateId(templateOptions[0].id)
    }
  }, [templateOptions, templateId])

  function resolveSourceDoc(): BusinessWorkflowDoc | null {
    const tpl = workflowTemplateById(templateId)
    if (!tpl) return null
    let doc = tpl.build()
    const customer = customers.find((c) => c.id === customerId)
    if (scopeKind === "customer" && customer) {
      doc = { ...doc, title: `${customer.display_name} — ${doc.title}` }
    }
    if (scopeKind === "department") {
      const deptLabel =
        departmentKey.startsWith("platform:")
          ? PLATFORM_DEPARTMENT_KEYS.find((d) => `platform:${d.key}` === departmentKey)?.label
          : orgChartRoles.find((r) => `org:${r.id}` === departmentKey)?.label
      if (deptLabel) doc = { ...doc, title: `${deptLabel} — ${doc.title}` }
    }
    return doc
  }

  function scopeMeta(): {
    scopeKind: SavedWorkflowScopeKind
    departmentKey?: string | null
    departmentLabel?: string | null
    customerId?: string | null
    customerName?: string | null
    templateId?: string | null
  } {
    const customer = customers.find((c) => c.id === customerId)
    const deptLabel =
      departmentKey.startsWith("platform:")
        ? PLATFORM_DEPARTMENT_KEYS.find((d) => `platform:${d.key}` === departmentKey)?.label ?? null
        : orgChartRoles.find((r) => `org:${r.id}` === departmentKey)?.label ?? null
    return {
      scopeKind: scopeKind === "template" ? "template" : scopeKind,
      departmentKey: departmentKey.startsWith("platform:") ? departmentKey.replace("platform:", "") : null,
      departmentLabel: deptLabel,
      customerId: scopeKind === "customer" ? customerId || null : null,
      customerName: customer?.display_name ?? null,
      templateId,
    }
  }

  async function applySource() {
    const source = resolveSourceDoc()
    if (!source) {
      setFlash("Pick a template first.")
      return
    }
    const meta = scopeMeta()
    if (importTarget === "new-live") {
      onApplyLiveDoc(cloneWorkflowDoc(source))
      setFlash("Loaded as your live workflow.")
    } else if (importTarget === "merge-live") {
      onApplyLiveDoc(mergeWorkflowDocs(liveDoc, source))
      setFlash("Merged into your live workflow.")
    } else if (importTarget === "new-saved") {
      const entry = businessWorkflowToEntry(source, {
        title: savedTitle.trim() || source.title,
        ...meta,
        subsidiaryOfMain: scopeKind === "department",
      })
      await onPersistSavedLibrary(upsertSavedWorkflowEntry(savedLibrary, entry))
      setFlash(
        scopeKind === "department"
          ? "Saved as a department sub-workflow (your live chart was not replaced)."
          : "Saved to your workflow library.",
      )
    } else if (importTarget === "merge-saved") {
      if (!mergeSavedId) {
        setFlash("Pick a saved workflow to merge into.")
        return
      }
      const next = mergeEntryIntoSavedWorkflow(savedLibrary, mergeSavedId, source)
      await onPersistSavedLibrary(next)
      setFlash("Merged into saved workflow.")
    }
    window.setTimeout(() => setFlash(""), 3500)
  }

  async function importSavedToLive(entry: SavedWorkflowEntry, mode: "replace" | "merge") {
    const incoming = entryToBusinessWorkflowDoc(entry)
    if (mode === "replace") onApplyLiveDoc(cloneWorkflowDoc(incoming))
    else onApplyLiveDoc(mergeWorkflowDocs(liveDoc, incoming))
    setFlash(mode === "replace" ? "Imported to live workflow." : "Merged into live workflow.")
    window.setTimeout(() => setFlash(""), 3500)
  }

  async function saveLiveToLibrary() {
    const entry = businessWorkflowToEntry(liveDoc, {
      title: savedTitle.trim() || liveDoc.title,
      scopeKind: "general",
    })
    await onPersistSavedLibrary(upsertSavedWorkflowEntry(savedLibrary, entry))
    setFlash("Current live workflow saved.")
    window.setTimeout(() => setFlash(""), 3500)
  }

  async function deleteSaved(id: string) {
    if (!window.confirm("Remove this saved workflow?")) return
    await onPersistSavedLibrary(removeSavedWorkflowEntry(savedLibrary, id))
  }

  async function createProjectWorkflow() {
    const tpl = projectWorkflowTemplateById(projectTemplateId)
    if (!tpl) {
      setFlash("Pick a project template first.")
      return
    }
    const source = cloneWorkflowDoc(tpl.build())
    const entry = businessWorkflowToProjectEntry(source, {
      title: projectTitle.trim() || source.title,
      templateId: projectTemplateId,
    })
    await onPersistProjectLibrary(upsertProjectWorkflowEntry(projectLibrary, entry))
    setFlash("Project workflow saved. Your live business workflow was not changed.")
    window.setTimeout(() => setFlash(""), 3500)
  }

  async function deleteProjectWorkflow(id: string) {
    if (!window.confirm("Remove this project workflow?")) return
    await onPersistProjectLibrary(removeProjectWorkflowEntry(projectLibrary, id))
  }

  async function savePrefs() {
    await onPersistPrefs({ ...prefsDraft, v: 1, updated_at: new Date().toISOString() })
    setFlash("Workflow settings saved for this user.")
    window.setTimeout(() => setFlash(""), 3500)
  }

  if (!hubPanel) return flash ? <p style={{ fontSize: 12, color: "#059669", marginBottom: 8 }}>{flash}</p> : null

  return (
    <div
      style={{
        marginBottom: 16,
        padding: 16,
        borderRadius: 12,
        border: `1px solid ${theme.border}`,
        background: "#fff",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, flex: 1 }}>
          {hubPanel === "saved"
            ? "Saved workflows"
            : hubPanel === "projects"
              ? "Project Workflows"
              : hubPanel === "settings"
                ? "Workflow settings"
                : "Department & customer workflow"}
        </h2>
        <button type="button" onClick={() => onHubPanelChange(null)} style={secondaryBtn}>
          Close
        </button>
      </div>

      {flash ? <p style={{ margin: "0 0 10px", fontSize: 12, color: "#059669", fontWeight: 600 }}>{flash}</p> : null}

      {hubPanel === "dept-customer" && !showDepartmentPanel ? (
        <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
          Departmental sub-workflows are hidden for this user. Enable them in Settings or Team Management.
        </p>
      ) : hubPanel === "settings" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>
            These flags apply to you. Share the same options with team members in Team Management.
          </p>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={prefsDraft.include_project_workflows}
              disabled={!canEdit}
              onChange={(e) => setPrefsDraft((p) => ({ ...p, include_project_workflows: e.target.checked }))}
            />
            <span>
              Include advanced Project Workflows and views
              <span style={{ display: "block", fontWeight: 500, color: "#64748b", marginTop: 2 }}>
                Shows Project Workflows here and Project View under Customers, plus Create Project on customer events.
              </span>
            </span>
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={prefsDraft.include_department_sub_workflows}
              disabled={!canEdit}
              onChange={(e) => setPrefsDraft((p) => ({ ...p, include_department_sub_workflows: e.target.checked }))}
            />
            <span>
              Include Departmental Sub-Workflows
              <span style={{ display: "block", fontWeight: 500, color: "#64748b", marginTop: 2 }}>
                Department workflows save under your main live chart. They do not replace workflows already in use.
              </span>
            </span>
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={prefsDraft.assign_worksteps_after_create}
              disabled={!canEdit}
              onChange={(e) => setPrefsDraft((p) => ({ ...p, assign_worksteps_after_create: e.target.checked }))}
            />
            <span>
              Assign worksteps after project creation
              <span style={{ display: "block", fontWeight: 500, color: "#64748b", marginTop: 2 }}>
                Default when a project uses the main workflow, or when a project template has no users filled in yet.
              </span>
            </span>
          </label>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Project IDs</div>
            <p style={{ margin: "0 0 8px", fontSize: 12, color: "#64748b" }}>
              Same style as document IDs (prefix + digits). Applied when a project is created.
            </p>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
              <input type="checkbox" disabled={!canEdit} checked={prjEnabled} onChange={(e) => setPrjEnabled(e.target.checked)} />
              Apply custom Project IDs
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Prefix
                <input value={prjPrefix} disabled={!canEdit} onChange={(e) => setPrjPrefix(e.target.value.slice(0, 24))} style={theme.formInput} />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Digits
                <select value={prjDigits} disabled={!canEdit} onChange={(e) => setPrjDigits(e.target.value)} style={theme.formInput}>
                  {DOCUMENT_NUMBER_DIGIT_OPTIONS.map((d) => (
                    <option key={d} value={String(d)}>
                      {d} digits
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p style={{ margin: "8px 0 0", fontSize: 12, color: "#475569" }}>
              Preview:{" "}
              <strong>
                {formatDocumentNumber({
                  format: buildDocumentNumberFormat(prjPrefix.trim() || "PRJ", clampDocumentNumberDigits(prjDigits, 4)),
                  prefix: prjPrefix.trim() || "PRJ",
                  sequenceDigits: clampDocumentNumberDigits(prjDigits, 4),
                  nextSequence: projectNumber?.nextSequence ?? 1,
                  enabled: true,
                })}
              </strong>
            </p>
          </div>
          {canEdit ? (
            <button
              type="button"
              onClick={() => {
                void savePrefs()
                void onPersistProjectNumber?.({
                  prefix: prjPrefix.trim() || "PRJ",
                  sequenceDigits: clampDocumentNumberDigits(prjDigits, 4),
                  enabled: prjEnabled,
                })
              }}
              style={primaryBtn}
            >
              Save settings
            </button>
          ) : (
            <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>View only — settings are saved on your own profile when you can edit workflow.</p>
          )}
        </div>
      ) : hubPanel === "projects" ? (
        <div style={{ display: "grid", gap: 12 }}>
          {!showProjectsPanel ? (
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Turn on Project Workflows in Settings to use this panel.</p>
          ) : (
            <>
              <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>
                Create custom project workflows (property management, development, buy/flip/sell, listings). These live in a
                separate library — they never overwrite your main business workflow or existing saved workflows.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                  Template
                  <select value={projectTemplateId} onChange={(e) => setProjectTemplateId(e.target.value)} style={theme.formInput}>
                    {PROJECT_WORKFLOW_TEMPLATE_CATALOG.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                  Project workflow name
                  <input
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    style={theme.formInput}
                    placeholder={projectWorkflowTemplateById(projectTemplateId)?.label ?? "Name"}
                  />
                </label>
              </div>
              {projectWorkflowTemplateById(projectTemplateId)?.description ? (
                <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>{projectWorkflowTemplateById(projectTemplateId)?.description}</p>
              ) : null}
              {canEdit ? (
                <button type="button" onClick={() => void createProjectWorkflow()} style={primaryBtn}>
                  Create project workflow
                </button>
              ) : null}
              {projectLibrary.entries.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>No project workflows yet.</p>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {projectLibrary.entries.map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        alignItems: "center",
                        padding: "10px 12px",
                        borderRadius: 8,
                        border: `1px solid ${theme.border}`,
                        background: "#f8fafc",
                      }}
                    >
                      <div style={{ flex: "1 1 180px" }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{entry.title}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>{entry.nodes.length} steps</div>
                      </div>
                      {onEditProjectWorkflow ? (
                        <button type="button" onClick={() => onEditProjectWorkflow(entry.id)} style={primaryBtn}>
                          Edit on chart
                        </button>
                      ) : null}
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => void deleteProjectWorkflow(entry.id)}
                          style={{ ...secondaryBtn, color: "#b91c1c", borderColor: "#fecaca" }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : hubPanel === "dept-customer" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>
            Department workflows are subsidiaries of your main live chart. Saving one stores it in the library and does not
            replace workflows already in use. Merge into live only if you explicitly choose that action.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Workflow type
              <select value={scopeKind} onChange={(e) => setScopeKind(e.target.value as typeof scopeKind)} style={theme.formInput}>
                <option value="department">Department</option>
                <option value="customer">Customer</option>
                <option value="template">Template</option>
              </select>
            </label>
            {scopeKind === "department" ? (
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Department
                <select
                  value={departmentKey || departmentOptions[0]?.key || ""}
                  onChange={(e) => {
                    setDepartmentKey(e.target.value)
                    const opt = departmentOptions.find((o) => o.key === e.target.value)
                    if (opt?.templateId) setTemplateId(opt.templateId)
                  }}
                  style={theme.formInput}
                >
                  {departmentOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {scopeKind === "customer" ? (
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Customer
                <CustomerSearchPicker
                  label=""
                  customers={customers}
                  value={customerId}
                  onChange={(id) => setCustomerId(id)}
                />
              </label>
            ) : null}
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Template
              <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} style={theme.formInput}>
                {templateOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {workflowTemplateById(templateId)?.description ? (
            <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>{workflowTemplateById(templateId)?.description}</p>
          ) : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Import action
              <select
                value={importTarget}
                onChange={(e) => setImportTarget(e.target.value as typeof importTarget)}
                style={theme.formInput}
              >
                <option value="new-saved">Save as new sub-workflow (recommended)</option>
                <option value="merge-saved">Merge into saved workflow</option>
                <option value="merge-live">Merge into live workflow (explicit)</option>
                <option value="new-live">Replace live workflow (not recommended)</option>
              </select>
            </label>
            {(importTarget === "new-saved" || importTarget === "merge-saved") && importTarget === "new-saved" ? (
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Saved workflow title
                <input value={savedTitle} onChange={(e) => setSavedTitle(e.target.value)} style={theme.formInput} placeholder="Name this workflow" />
              </label>
            ) : null}
            {importTarget === "merge-saved" ? (
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Target saved workflow
                <select value={mergeSavedId} onChange={(e) => setMergeSavedId(e.target.value)} style={theme.formInput}>
                  <option value="">Select saved workflow…</option>
                  {savedLibrary.entries.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          <button type="button" onClick={() => void applySource()} style={primaryBtn}>
            Apply workflow
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>
            Import a saved workflow into the live editor, or save what you have on the chart now.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, flex: "1 1 200px" }}>
              Save current live workflow as
              <input value={savedTitle} onChange={(e) => setSavedTitle(e.target.value)} style={theme.formInput} placeholder={liveDoc.title} />
            </label>
            <button type="button" onClick={() => void saveLiveToLibrary()} style={secondaryBtn}>
              Save current to library
            </button>
          </div>
          {savedLibrary.entries.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>No saved workflows yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {savedLibrary.entries.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    alignItems: "center",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: `1px solid ${theme.border}`,
                    background: "#f8fafc",
                  }}
                >
                  <div style={{ flex: "1 1 180px" }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{entry.title}</div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>
                      {entry.scopeKind}
                      {entry.subsidiaryOfMain ? " · sub-workflow of main" : ""}
                      {entry.customerName ? ` · ${entry.customerName}` : ""}
                      {entry.departmentLabel ? ` · ${entry.departmentLabel}` : ""}
                      {" · "}
                      {entry.nodes.length} steps
                    </div>
                  </div>
                  <button type="button" onClick={() => void importSavedToLive(entry, "replace")} style={primaryBtn}>
                    Load to live
                  </button>
                  <button type="button" onClick={() => void importSavedToLive(entry, "merge")} style={secondaryBtn}>
                    Merge into live
                  </button>
                  <button type="button" onClick={() => void deleteSaved(entry.id)} style={{ ...secondaryBtn, color: "#b91c1c", borderColor: "#fecaca" }}>
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
