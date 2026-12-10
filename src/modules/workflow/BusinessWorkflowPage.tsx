import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useAuth } from "../../contexts/AuthContext"
import { notifyProfileMetadataApplied } from "../../lib/profileMetadataEvents"
import { useScopedUserId } from "../../contexts/OfficeManagerScopeContext"
import { supabase } from "../../lib/supabase"
import { theme } from "../../styles/theme"
import { loadLinkableOrgUsers, type LinkableOrgUser } from "../../lib/orgChartMembers"
import { DiagramContextMenu, type DiagramMenuAction } from "../../components/diagram/DiagramContextMenu"
import { DiagramEditorDock } from "../../components/diagram/DiagramEditorDock"
import WireEndpointHandle from "../../components/diagram/WireEndpointHandle"
import DiagramWireDragBanner from "../../components/diagram/DiagramWireDragBanner"
import { canEditAccountStructure, resolveAccountStructureOwnerId } from "../../lib/accountStructureOwner"
import {
  WORKFLOW_EDGE_META,
  WORKFLOW_NODE_COLOR_META,
  WORKFLOW_NODE_COLORS,
  WORKFLOW_REQUIREMENT_SUGGESTIONS,
  createDefaultBusinessWorkflow,
  downloadWorkflowSvg,
  loadBusinessWorkflowFromMetadata,
  mergeBusinessWorkflowMetadata,
  syncWorkflowNodeOrdersFromChart,
  newWorkflowEdge,
  newWorkflowNode,
  sortedWorkflowNodes,
  workflowEdgeGeometry,
  workflowEdgeStroke,
  workflowEdgesWithLanes,
  workflowNodePresentation,
  workflowToSvg,
  type BusinessWorkflowDoc,
  type WorkflowEdge,
  type WorkflowEdgeApproval,
  type WorkflowNode,
  type WorkflowNodeColor,
} from "../../lib/businessWorkflow"
import {
  externalContactById,
  loadExternalContactsFromMetadata,
  createExampleExternalContacts,
  type ExternalContactsDoc,
} from "../../lib/externalContacts"
import {
  loadOrganizationChartFromMetadata,
  type OrganizationChartDoc,
  type OrgChartNode,
} from "../../lib/organizationChart"
import { formatAppError } from "../../lib/formatAppError"
import {
  cloneWorkflowDoc,
  loadSavedWorkflowsFromMetadata,
  mergeSavedWorkflowsMetadata,
  mergeWorkflowDocs,
  type SavedWorkflowsLibrary,
} from "../../lib/savedWorkflows"
import WorkflowHubPanels, { WorkflowHubNavButtons, WorkflowVoiceAttendant } from "../../components/workflow/WorkflowHubPanels"
import {
  businessWorkflowToProjectEntry,
  loadProjectWorkflowsFromMetadata,
  mergeProjectWorkflowsMetadata,
  projectWorkflowEntryToDoc,
  upsertProjectWorkflowEntry,
  type ProjectWorkflowsLibrary,
} from "../../lib/projectWorkflows"
import { loadProjectHubPrefsFromMetadata, mergeProjectHubPrefsMetadata, type ProjectHubPrefsV1 } from "../../lib/projectHubPrefs"
import {
  applyDocumentNumberSettingsToMeta,
  parseDocumentNumberSettings,
  type DocumentNumberFormatSettings,
} from "../../lib/documentNumberFormat"
import { useProjectHubAccess } from "../../hooks/useProjectHubAccess"
import {
  canvasPointFromEvent,
  connectorIn,
  connectorOut,
  resolveWireDropTarget,
  type WireDragState,
} from "../../lib/diagramWire"

type Props = {
  setPage: (page: string) => void
}

const NODE_W = 190
const NODE_H = 56

const TILE_LABEL_STYLE: CSSProperties = {
  width: "100%",
  border: "none",
  background: "transparent",
  outline: "none",
  resize: "none",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
  overflowWrap: "anywhere",
  lineHeight: 1.35,
  minHeight: 26,
  maxHeight: 52,
  overflow: "auto",
}

const APPROVAL_OPTIONS: WorkflowEdgeApproval[] = ["approved", "needs_approval", "needs_multiple_approvals"]

export default function BusinessWorkflowPage({ setPage }: Props) {
  const { user, role } = useAuth()
  const userId = useScopedUserId() ?? user?.id ?? null
  const [structureOwnerId, setStructureOwnerId] = useState<string | null>(null)
  const [canEditStructure, setCanEditStructure] = useState(false)
  const [doc, setDoc] = useState<BusinessWorkflowDoc>(() => createDefaultBusinessWorkflow())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveFlash, setSaveFlash] = useState("")
  const [err, setErr] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [linkFromId, setLinkFromId] = useState<string | null>(null)
  const [newArrowApproval, setNewArrowApproval] = useState<WorkflowEdgeApproval>("needs_approval")
  const [newArrowRequirement, setNewArrowRequirement] = useState("")
  const [drag, setDrag] = useState<{ id: string; offsetX: number; offsetY: number } | null>(null)
  const [wireDrag, setWireDrag] = useState<WireDragState | null>(null)
  const [wireDropTargetId, setWireDropTargetId] = useState<string | null>(null)
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null)
  const [members, setMembers] = useState<LinkableOrgUser[]>([])
  const [orgChart, setOrgChart] = useState<OrganizationChartDoc | null>(null)
  const [externalContacts, setExternalContacts] = useState<ExternalContactsDoc>(() => createExampleExternalContacts())
  const [savedLibrary, setSavedLibrary] = useState<SavedWorkflowsLibrary>(() => ({ v: 1, entries: [], updated_at: new Date().toISOString() }))
  const [projectLibrary, setProjectLibrary] = useState<ProjectWorkflowsLibrary>(() => ({ v: 1, entries: [], updated_at: new Date().toISOString() }))
  const [hubPrefs, setHubPrefs] = useState<ProjectHubPrefsV1>(() => loadProjectHubPrefsFromMetadata(null))
  const [projectNumber, setProjectNumber] = useState<DocumentNumberFormatSettings>(() => parseDocumentNumberSettings({}, "project"))
  const projectHubAccess = useProjectHubAccess()
  const [hubPanel, setHubPanel] = useState<"saved" | "dept-customer" | "projects" | "settings" | null>(null)
  const [editingProjectWorkflowId, setEditingProjectWorkflowId] = useState<string | null>(null)
  const liveDocHoldRef = useRef<BusinessWorkflowDoc | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; target: "node" | "edge" | "canvas"; id?: string } | null>(null)
  const clipboardRef = useRef<{ kind: "node"; node: WorkflowNode } | null>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const saveTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!supabase || !userId) {
      setLoading(false)
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const ownerId = await resolveAccountStructureOwnerId(supabase, userId)
        if (cancelled) return
        setStructureOwnerId(ownerId)
        const editable = await canEditAccountStructure(supabase, {
          actorUserId: userId,
          actorRole: role,
          actorEmail: user?.email ?? null,
          kind: "business_workflow",
        })
        if (cancelled) return
        setCanEditStructure(editable)
        const { data, error } = await supabase
          .from("profiles")
          .select("metadata, display_name")
          .eq("id", ownerId)
          .maybeSingle()
        if (cancelled) return
        if (error) setErr(error.message)
        else {
          setDoc(loadBusinessWorkflowFromMetadata(data?.metadata))
          setOrgChart(loadOrganizationChartFromMetadata(data?.metadata))
          setExternalContacts(loadExternalContactsFromMetadata(data?.metadata))
          setSavedLibrary(loadSavedWorkflowsFromMetadata(data?.metadata))
          setProjectLibrary(loadProjectWorkflowsFromMetadata(data?.metadata))
          const ownerMeta =
            data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
              ? (data.metadata as Record<string, unknown>)
              : {}
          setProjectNumber(parseDocumentNumberSettings(ownerMeta, "project"))
        }
        const team = await loadLinkableOrgUsers(supabase, ownerId)
        if (!cancelled) setMembers(team)
        if (userId) {
          const { data: selfRow } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
          if (!cancelled) setHubPrefs(loadProjectHubPrefsFromMetadata(selfRow?.metadata))
        }
      } catch (e: unknown) {
        if (!cancelled) setErr(formatAppError(e))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, role, user?.email])

  const persist = useCallback(
    (next: BusinessWorkflowDoc): Promise<void> => {
      if (!supabase || !structureOwnerId || !canEditStructure) return Promise.resolve()
      setSaving(true)
      return (async () => {
        try {
          const synced = syncWorkflowNodeOrdersFromChart(next)
          const { data } = await supabase.from("profiles").select("metadata").eq("id", structureOwnerId).maybeSingle()
          const prevMeta =
            data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
              ? { ...(data.metadata as Record<string, unknown>) }
              : {}
          if (editingProjectWorkflowId) {
            const existing = projectLibrary.entries.find((e) => e.id === editingProjectWorkflowId)
            const entry = businessWorkflowToProjectEntry(
              synced,
              { title: synced.title, templateId: existing?.templateId ?? null },
              editingProjectWorkflowId,
            )
            if (existing) entry.created_at = existing.created_at
            const library = upsertProjectWorkflowEntry(projectLibrary, entry)
            const merged = mergeProjectWorkflowsMetadata(prevMeta, library)
            const { error } = await supabase.from("profiles").update({ metadata: merged }).eq("id", structureOwnerId)
            if (error) throw error
            setProjectLibrary(library)
            notifyProfileMetadataApplied(structureOwnerId, merged)
            return
          }
          const merged = mergeBusinessWorkflowMetadata(prevMeta, synced)
          const { error } = await supabase
            .from("profiles")
            .update({ metadata: merged })
            .eq("id", structureOwnerId)
          if (error) throw error
          notifyProfileMetadataApplied(structureOwnerId, merged)
        } catch (e: unknown) {
          setErr(formatAppError(e))
        } finally {
          setSaving(false)
        }
      })()
    },
    [structureOwnerId, canEditStructure, editingProjectWorkflowId, projectLibrary],
  )

  const persistSavedLibrary = useCallback(
    (library: SavedWorkflowsLibrary): Promise<void> => {
      if (!supabase || !structureOwnerId || !canEditStructure) return Promise.resolve()
      setSaving(true)
      return (async () => {
        try {
          const { data } = await supabase.from("profiles").select("metadata").eq("id", structureOwnerId).maybeSingle()
          const prevMeta =
            data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
              ? { ...(data.metadata as Record<string, unknown>) }
              : {}
          const { error } = await supabase
            .from("profiles")
            .update({ metadata: mergeSavedWorkflowsMetadata(prevMeta, library) })
            .eq("id", structureOwnerId)
          if (error) throw error
          setSavedLibrary(library)
        } catch (e: unknown) {
          setErr(formatAppError(e))
        } finally {
          setSaving(false)
        }
      })()
    },
    [structureOwnerId, canEditStructure],
  )

  const persistProjectLibrary = useCallback(
    (library: ProjectWorkflowsLibrary): Promise<void> => {
      if (!supabase || !structureOwnerId || !canEditStructure) return Promise.resolve()
      setSaving(true)
      return (async () => {
        try {
          const { data } = await supabase.from("profiles").select("metadata").eq("id", structureOwnerId).maybeSingle()
          const prevMeta =
            data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
              ? { ...(data.metadata as Record<string, unknown>) }
              : {}
          const merged = mergeProjectWorkflowsMetadata(prevMeta, library)
          const { error } = await supabase.from("profiles").update({ metadata: merged }).eq("id", structureOwnerId)
          if (error) throw error
          setProjectLibrary(library)
          notifyProfileMetadataApplied(structureOwnerId, merged)
        } catch (e: unknown) {
          setErr(formatAppError(e))
        } finally {
          setSaving(false)
        }
      })()
    },
    [structureOwnerId, canEditStructure],
  )

  const persistHubPrefs = useCallback(
    (prefs: ProjectHubPrefsV1): Promise<void> => {
      if (!supabase || !userId) return Promise.resolve()
      setSaving(true)
      return (async () => {
        try {
          const { data } = await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle()
          const prevMeta =
            data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
              ? { ...(data.metadata as Record<string, unknown>) }
              : {}
          const merged = mergeProjectHubPrefsMetadata(prevMeta, prefs)
          const { error } = await supabase.from("profiles").update({ metadata: merged }).eq("id", userId)
          if (error) throw error
          setHubPrefs(prefs)
          notifyProfileMetadataApplied(userId, merged)
          projectHubAccess.reload()
        } catch (e: unknown) {
          setErr(formatAppError(e))
        } finally {
          setSaving(false)
        }
      })()
    },
    [userId, projectHubAccess],
  )

  const persistProjectNumber = useCallback(
    (input: { prefix: string; sequenceDigits: 3 | 4 | 5 | 6; enabled: boolean }): Promise<void> => {
      if (!supabase || !structureOwnerId || !canEditStructure) return Promise.resolve()
      setSaving(true)
      return (async () => {
        try {
          const { data } = await supabase.from("profiles").select("metadata").eq("id", structureOwnerId).maybeSingle()
          const prevMeta =
            data?.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
              ? { ...(data.metadata as Record<string, unknown>) }
              : {}
          const merged = applyDocumentNumberSettingsToMeta(prevMeta, "project", input)
          const { error } = await supabase.from("profiles").update({ metadata: merged }).eq("id", structureOwnerId)
          if (error) throw error
          setProjectNumber(parseDocumentNumberSettings(merged, "project"))
          notifyProfileMetadataApplied(structureOwnerId, merged)
        } catch (e: unknown) {
          setErr(formatAppError(e))
        } finally {
          setSaving(false)
        }
      })()
    },
    [structureOwnerId, canEditStructure],
  )

  const saveNow = useCallback(() => {
    if (!canEditStructure) return
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    void persist(doc).then(() => {
      setSaveFlash("Saved")
      window.setTimeout(() => setSaveFlash(""), 2200)
    })
  }, [doc, persist, canEditStructure])

  const updateDoc = useCallback(
    (patch: Partial<BusinessWorkflowDoc> | ((prev: BusinessWorkflowDoc) => BusinessWorkflowDoc)) => {
      if (!canEditStructure) return
      setDoc((prev) => {
        const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch }
        if (saveTimer.current) window.clearTimeout(saveTimer.current)
        saveTimer.current = window.setTimeout(() => persist(next), 800)
        return next
      })
    },
    [persist, canEditStructure],
  )

  const applyLiveWorkflowDoc = useCallback(
    (incoming: BusinessWorkflowDoc, mode: "replace" | "merge" = "replace") => {
      updateDoc((prev) => (mode === "merge" ? mergeWorkflowDocs(prev, incoming) : cloneWorkflowDoc(incoming)))
      setSelectedId(null)
      setSelectedEdgeId(null)
      setLinkFromId(null)
      setHubPanel(null)
    },
    [updateDoc],
  )

  function beginEditProjectWorkflow(entryId: string) {
    const entry = projectLibrary.entries.find((e) => e.id === entryId)
    if (!entry) return
    if (!editingProjectWorkflowId) liveDocHoldRef.current = doc
    setEditingProjectWorkflowId(entryId)
    setDoc(projectWorkflowEntryToDoc(entry))
    setHubPanel(null)
    setSelectedId(null)
    setSelectedEdgeId(null)
  }

  function exitProjectWorkflowEdit() {
    const held = liveDocHoldRef.current
    liveDocHoldRef.current = null
    setEditingProjectWorkflowId(null)
    if (held) setDoc(held)
  }

  const nodes = sortedWorkflowNodes(doc)
  const nodeById = useMemo(() => new Map(doc.nodes.map((n) => [n.id, n])), [doc.nodes])
  const orgChartNodes = orgChart?.nodes ?? []
  const externalContactList = externalContacts.contacts

  const workflowNodeAssigneeLabel = useCallback(
    (n: WorkflowNode): string | null => {
      if (n.externalContactId) {
        const ext = externalContactById(externalContacts, n.externalContactId)
        return ext ? `External: ${ext.displayName}` : "External contact"
      }
      if (n.assignedUserId) {
        return members.find((m) => m.id === n.assignedUserId)?.displayName ?? null
      }
      if (n.orgChartNodeId) {
        const orgNode = orgChartNodes.find((row) => row.id === n.orgChartNodeId)
        if (orgNode?.externalContactId) {
          const ext = externalContactById(externalContacts, orgNode.externalContactId)
          if (ext) return `External: ${ext.displayName}`
        }
        if (orgNode?.linkedUserId) {
          return members.find((m) => m.id === orgNode.linkedUserId)?.displayName ?? orgNode.label
        }
        if (orgNode) return orgNode.label
      }
      return null
    },
    [externalContacts, members, orgChartNodes],
  )

  const assigneeByNodeId = useMemo(() => {
    const map = new Map<string, string>()
    for (const n of doc.nodes) {
      const label = workflowNodeAssigneeLabel(n)
      if (label) map.set(n.id, label)
    }
    return map
  }, [doc.nodes, workflowNodeAssigneeLabel])

  const workflowSvgOptions = useMemo(() => ({ assigneeByNodeId }), [assigneeByNodeId])
  const edgesWithLanes = useMemo(() => workflowEdgesWithLanes(doc.edges), [doc.edges])

  const activeWireEdge = useMemo(
    () => (wireDrag?.kind === "reconnect" ? doc.edges.find((e) => e.id === wireDrag.edgeId) ?? null : null),
    [wireDrag, doc.edges],
  )

  const isWireDropAllowed = useCallback(
    (nodeId: string) => {
      if (!wireDrag) return false
      if (wireDrag.kind === "new") return nodeId !== wireDrag.fromId
      if (!activeWireEdge) return true
      if (wireDrag.end === "from") return nodeId !== activeWireEdge.toId
      return nodeId !== activeWireEdge.fromId
    },
    [wireDrag, activeWireEdge],
  )

  const resolveDropAt = useCallback(
    (x: number, y: number) => resolveWireDropTarget(nodes, x, y, NODE_W, NODE_H, isWireDropAllowed),
    [nodes, isWireDropAllowed],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (wireDrag && canvasRef.current) {
        const pt = canvasPointFromEvent(e, canvasRef.current)
        setWireDrag((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : prev))
        setWireDropTargetId(resolveDropAt(pt.x, pt.y))
        return
      }
      if (!drag || !canvasRef.current) return
      const rect = canvasRef.current.getBoundingClientRect()
      const x = Math.max(8, Math.min(rect.width - NODE_W - 8, e.clientX - rect.left - drag.offsetX))
      const y = Math.max(8, e.clientY - rect.top - drag.offsetY)
      updateDoc((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === drag.id ? { ...n, x, y } : n)),
      }))
    },
    [drag, wireDrag, updateDoc, resolveDropAt],
  )

  const completeWireDrag = useCallback(
    (targetNodeId: string | null) => {
      if (!wireDrag) return
      if (!targetNodeId) {
        setWireDrag(null)
        setWireDropTargetId(null)
        return
      }
      if (wireDrag.kind === "new") {
        if (wireDrag.fromId === targetNodeId) {
          setWireDrag(null)
          setWireDropTargetId(null)
          return
        }
        const req = newArrowRequirement.trim()
        const duplicate = doc.edges.some(
          (edge) =>
            edge.fromId === wireDrag.fromId &&
            edge.toId === targetNodeId &&
            edge.approval === newArrowApproval &&
            (edge.requirement ?? "") === req,
        )
        if (!duplicate) {
          const edge = newWorkflowEdge(wireDrag.fromId, targetNodeId, newArrowApproval, req)
          updateDoc((prev) => ({ ...prev, edges: [...prev.edges, edge] }))
          setSelectedEdgeId(edge.id)
          setSelectedId(targetNodeId)
        }
        setLinkFromId(null)
        setNewArrowRequirement("")
      } else {
        const edge = doc.edges.find((row) => row.id === wireDrag.edgeId)
        if (edge) {
          updateDoc((prev) => ({
            ...prev,
            edges: prev.edges.map((row) => {
              if (row.id !== wireDrag.edgeId) return row
              if (wireDrag.end === "from") {
                return targetNodeId !== row.toId ? { ...row, fromId: targetNodeId } : row
              }
              return targetNodeId !== row.fromId ? { ...row, toId: targetNodeId } : row
            }),
          }))
          setSelectedEdgeId(wireDrag.edgeId)
          setSelectedId(null)
        }
      }
      setWireDrag(null)
      setWireDropTargetId(null)
    },
    [wireDrag, doc.edges, newArrowApproval, newArrowRequirement, updateDoc],
  )

  const endDrag = useCallback(
    (e?: React.PointerEvent) => {
      if (wireDrag && canvasRef.current && e) {
        const pt = canvasPointFromEvent(e, canvasRef.current)
        completeWireDrag(resolveDropAt(pt.x, pt.y))
        return
      }
      if (wireDrag) {
        setWireDrag(null)
        setWireDropTargetId(null)
      }
      setDrag(null)
    },
    [wireDrag, completeWireDrag, resolveDropAt],
  )

  function handleNodeClick(nodeId: string) {
    if (linkFromId) {
      if (linkFromId === nodeId) {
        setLinkFromId(null)
        return
      }
      const req = newArrowRequirement.trim()
      const duplicate = doc.edges.some(
        (e) =>
          e.fromId === linkFromId &&
          e.toId === nodeId &&
          e.approval === newArrowApproval &&
          (e.requirement ?? "") === req,
      )
      if (!duplicate) {
        const edge = newWorkflowEdge(linkFromId, nodeId, newArrowApproval, req)
        updateDoc((prev) => ({ ...prev, edges: [...prev.edges, edge] }))
        setSelectedEdgeId(edge.id)
      }
      setLinkFromId(null)
      setNewArrowRequirement("")
      setSelectedId(nodeId)
      return
    }
    setSelectedId(nodeId)
    setSelectedEdgeId(null)
  }

  function addStep() {
    const last = nodes[nodes.length - 1]
    const order = nodes.length
    const node = newWorkflowNode(`New step ${order + 1}`, order, last?.x ?? 40, (last?.y ?? 0) + 88)
    updateDoc((prev) => ({ ...prev, nodes: [...prev.nodes, node] }))
    setSelectedId(node.id)
    setSelectedEdgeId(null)
  }

  function removeSelected() {
    if (!selectedId) return
    updateDoc((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== selectedId).map((n, i) => ({ ...n, order: i })),
      edges: prev.edges.filter((e) => e.fromId !== selectedId && e.toId !== selectedId),
    }))
    setSelectedId(null)
    setSelectedEdgeId(null)
  }

  function removeEdge(edgeId: string) {
    updateDoc((prev) => ({ ...prev, edges: prev.edges.filter((e) => e.id !== edgeId) }))
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null)
  }

  function patchEdge(edgeId: string, patch: Partial<WorkflowEdge>) {
    updateDoc((prev) => ({
      ...prev,
      edges: prev.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
    }))
  }

  function patchNode(nodeId: string, patch: Partial<WorkflowNode>) {
    updateDoc((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    }))
  }

  function startLinkFromSelected() {
    if (!selectedId) return
    setLinkFromId(selectedId)
    setSelectedEdgeId(null)
  }

  function startWireFromNode(nodeId: string, e: React.PointerEvent) {
    if (!canvasRef.current) return
    const node = nodeById.get(nodeId)
    if (!node) return
    const out = connectorOut(node, NODE_W, NODE_H)
    const pt = canvasPointFromEvent(e, canvasRef.current)
    setWireDrag({ kind: "new", fromId: nodeId, anchorX: out.x, anchorY: out.y, x: pt.x, y: pt.y })
    setLinkFromId(null)
    setSelectedEdgeId(null)
    setSelectedId(nodeId)
  }

  function startReconnectWire(
    edge: WorkflowEdge,
    end: "from" | "to",
    grabX: number,
    grabY: number,
  ) {
    if (!canvasRef.current) return
    const from = nodeById.get(edge.fromId)
    const to = nodeById.get(edge.toId)
    if (!from || !to) return
    const anchor = end === "from" ? connectorIn(to, NODE_W) : connectorOut(from, NODE_W, NODE_H)
    setWireDrag({
      kind: "reconnect",
      edgeId: edge.id,
      end,
      anchorX: anchor.x,
      anchorY: anchor.y,
      x: grabX,
      y: grabY,
    })
    setSelectedEdgeId(edge.id)
    setSelectedId(null)
    setLinkFromId(null)
  }

  function resetExample() {
    if (!window.confirm("Replace your workflow with the default 7-step customer job lifecycle?")) return
    updateDoc(createDefaultBusinessWorkflow())
    setLinkFromId(null)
    setSelectedEdgeId(null)
  }

  function duplicateNode(source: WorkflowNode) {
    const node = newWorkflowNode(`${source.label} (copy)`, nodes.length, source.x + 28, source.y + 28)
    node.boxColor = source.boxColor
    node.assignedUserId = source.assignedUserId ?? null
    updateDoc((prev) => ({ ...prev, nodes: [...prev.nodes, node] }))
    setSelectedId(node.id)
    setSelectedEdgeId(null)
  }

  function pasteNode() {
    const clip = clipboardRef.current
    if (!clip || clip.kind !== "node") return
    duplicateNode(clip.node)
  }

  function openContextMenu(e: React.MouseEvent, target: "node" | "edge" | "canvas", id?: string) {
    e.preventDefault()
    e.stopPropagation()
    if (target === "node" && id) {
      setSelectedId(id)
      setSelectedEdgeId(null)
    } else if (target === "edge" && id) {
      setSelectedEdgeId(id)
      setSelectedId(null)
    }
    setContextMenu({ x: e.clientX, y: e.clientY, target, id })
  }

  const contextMenuActions = useMemo((): DiagramMenuAction[] => {
    if (!contextMenu) return []
    if (contextMenu.target === "node" && contextMenu.id) {
      return [
        { id: "rename", label: "Rename (edit in box)" },
        { id: "copy", label: "Copy step" },
        { id: "paste", label: "Paste step", disabled: !clipboardRef.current },
        { id: "add_arrow", label: "Add arrow from here" },
        { id: "remove", label: "Remove step", danger: true },
      ]
    }
    if (contextMenu.target === "edge" && contextMenu.id) {
      return [
        { id: "copy", label: "Copy arrow label" },
        { id: "remove", label: "Remove arrow", danger: true },
      ]
    }
    return [{ id: "paste", label: "Paste step", disabled: !clipboardRef.current }]
  }, [contextMenu])

  function handleContextAction(actionId: string) {
    if (!contextMenu) return
    if (contextMenu.target === "node" && contextMenu.id) {
      const node = nodeById.get(contextMenu.id)
      if (!node) return
      if (actionId === "copy") clipboardRef.current = { kind: "node", node }
      if (actionId === "paste") pasteNode()
      if (actionId === "add_arrow") {
        setSelectedId(contextMenu.id)
        startLinkFromSelected()
      }
      if (actionId === "remove") {
        const id = contextMenu.id
        updateDoc((prev) => ({
          ...prev,
          nodes: prev.nodes.filter((n) => n.id !== id).map((n, i) => ({ ...n, order: i })),
          edges: prev.edges.filter((e) => e.fromId !== id && e.toId !== id),
        }))
        setSelectedId(null)
        setSelectedEdgeId(null)
      }
    } else if (contextMenu.target === "edge" && contextMenu.id) {
      const edge = doc.edges.find((e) => e.id === contextMenu.id)
      if (actionId === "copy" && edge?.requirement) {
        void navigator.clipboard?.writeText(edge.requirement)
      }
      if (actionId === "remove") removeEdge(contextMenu.id)
    } else if (actionId === "paste") {
      pasteNode()
    }
  }

  const selectedNode = selectedId ? nodeById.get(selectedId) ?? null : null
  const selectedEdge = selectedEdgeId ? doc.edges.find((e) => e.id === selectedEdgeId) ?? null : null
  const selectedNodeEdges = selectedId
    ? doc.edges.filter((e) => e.fromId === selectedId || e.toId === selectedId)
    : []

  const dockTitle = selectedEdge
    ? "Arrow"
    : selectedNode
      ? "Workflow step"
      : linkFromId
        ? "Adding arrow"
        : "Properties"
  const dockSubtitle = selectedEdge
    ? "Reconnect endpoints, set arrow type, and label on the arrow."
    : selectedNode
      ? "Assign an org user, set box color, and manage arrows for this step."
      : linkFromId
        ? "Click a target step on the chart, or cancel below."
        : undefined

  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", padding: "16px 20px 40px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 16 }}>
        <button type="button" onClick={() => setPage("dashboard")} style={secondaryBtn}>
          ← Dashboard
        </button>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: theme.text, flex: 1 }}>
          {editingProjectWorkflowId ? "Project workflow" : "My Business Workflow"}
        </h1>
        <WorkflowHubNavButtons
          hubPanel={hubPanel}
          onHubPanelChange={setHubPanel}
          showDepartmentPanel={projectHubAccess.includeDepartmentSubWorkflows}
          showProjectsPanel={projectHubAccess.includeProjectWorkflows}
        />
        <button type="button" onClick={() => setPage("organization-chart")} style={navCrossBtn}>
          Organization chart →
        </button>
        {canEditStructure ? (
          <button type="button" onClick={() => void saveNow()} disabled={saving || loading} style={primaryBtn}>
            {saving ? "Saving…" : "Save"}
          </button>
        ) : null}
        {saveFlash ? <span style={{ fontSize: 12, color: "#059669", fontWeight: 600 }}>{saveFlash}</span> : null}
        {saving && !saveFlash ? <span style={{ fontSize: 12, color: "#64748b" }}>Saving…</span> : null}
      </div>

      {!canEditStructure && !loading ? (
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748b", fontWeight: 600 }}>
          View only — ask your account owner to grant Business Workflow edit in Team Management.
        </p>
      ) : null}

      {editingProjectWorkflowId ? (
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "#0f766e", fontWeight: 600 }}>
          Editing a project workflow — your main live chart is unchanged.{" "}
          <button type="button" onClick={exitProjectWorkflowEdit} style={{ ...secondaryBtn, marginLeft: 8 }}>
            Back to main workflow
          </button>
        </p>
      ) : null}

      {canEditStructure && !editingProjectWorkflowId ? <WorkflowVoiceAttendant onApply={applyLiveWorkflowDoc} /> : null}

      <WorkflowHubPanels
        userId={userId}
        liveDoc={editingProjectWorkflowId && liveDocHoldRef.current ? liveDocHoldRef.current : doc}
        savedLibrary={savedLibrary}
        projectLibrary={projectLibrary}
        orgChartRoles={orgChartNodes}
        hubPanel={hubPanel}
        onHubPanelChange={setHubPanel}
        onApplyLiveDoc={(next) => {
          if (editingProjectWorkflowId) exitProjectWorkflowEdit()
          applyLiveWorkflowDoc(next, "replace")
        }}
        onPersistSavedLibrary={persistSavedLibrary}
        onPersistProjectLibrary={persistProjectLibrary}
        onEditProjectWorkflow={beginEditProjectWorkflow}
        showDepartmentPanel={projectHubAccess.includeDepartmentSubWorkflows}
        showProjectsPanel={projectHubAccess.includeProjectWorkflows}
        prefs={hubPrefs}
        onPersistPrefs={persistHubPrefs}
        projectNumber={projectNumber}
        onPersistProjectNumber={persistProjectNumber}
        canEdit={canEditStructure}
      />

      <WorkflowArrowLegend />

      {err ? <p style={{ color: "#b91c1c", fontSize: 13 }}>{err}</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        <input
          value={doc.title}
          onChange={(e) => updateDoc({ title: e.target.value })}
          style={{ ...theme.formInput, flex: "1 1 220px", fontWeight: 700 }}
          placeholder="Workflow title"
        />
        <button type="button" onClick={addStep} style={primaryBtn}>
          + Add step
        </button>
        <button
          type="button"
          onClick={startLinkFromSelected}
          disabled={!selectedId}
          style={{ ...secondaryBtn, opacity: selectedId ? 1 : 0.55 }}
          title={selectedId ? "Add an arrow starting from the selected step" : "Select a step first"}
        >
          + Add arrow
        </button>
        {linkFromId ? (
          <button type="button" onClick={() => setLinkFromId(null)} style={{ ...secondaryBtn, borderColor: "#fecaca", color: "#b91c1c" }}>
            Cancel arrow
          </button>
        ) : null}
        <button type="button" onClick={() => downloadWorkflowSvg(doc, undefined, workflowSvgOptions)} style={secondaryBtn}>
          Download SVG
        </button>
        {canEditStructure ? (
          <button type="button" onClick={resetExample} style={secondaryBtn}>
            Load default
          </button>
        ) : null}
        {selectedId ? (
          <button type="button" onClick={removeSelected} style={{ ...secondaryBtn, borderColor: "#fecaca", color: "#b91c1c" }}>
            Remove step
          </button>
        ) : null}
      </div>

      <div
        style={{
          marginBottom: 14,
          padding: "12px 14px",
          borderRadius: 10,
          border: `1px solid ${theme.border}`,
          background: "#fff",
          display: "grid",
          gap: 8,
          maxWidth: 520,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 800, color: theme.text }}>Process overseer</div>
        <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
          Overseer org users
          <select
            multiple
            value={doc.processOverseerUserIds ?? []}
            onChange={(e) => {
              const ids = Array.from(e.target.selectedOptions).map((o) => o.value).filter(Boolean)
              updateDoc({ processOverseerUserIds: ids })
            }}
            style={{ ...theme.formInput, minHeight: 88 }}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
                {m.jobTitle ? ` — ${m.jobTitle}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        {loading ? (
          <p style={{ color: "#64748b" }}>Loading workflow…</p>
        ) : (
          <div
            ref={canvasRef}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endDrag(e)}
            onPointerLeave={(e) => endDrag(e)}
            onContextMenu={(e) => openContextMenu(e, "canvas")}
            style={{
              position: "relative",
              minHeight: Math.max(520, nodes.length * 70 + 64),
              borderRadius: 12,
              border: `1px solid ${theme.border}`,
              background: "#f8fafc",
              overflow: "auto",
            }}
          >
            {wireDrag ? (
              <DiagramWireDragBanner
                message={
                  wireDrag.kind === "new"
                    ? "Drop on any step box to connect"
                    : wireDrag.end === "from"
                      ? "Drop on the step where this arrow should start"
                      : "Drop on the step this arrow should point to"
                }
              />
            ) : null}
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} aria-hidden={false}>
              <defs>
                {APPROVAL_OPTIONS.map((kind) => (
                  <marker key={kind} id={`wf-arrow-${kind}`} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill={workflowEdgeStroke(kind)} />
                  </marker>
                ))}
              </defs>
              {wireDrag ? (
                <line
                  x1={wireDrag.kind === "reconnect" && wireDrag.end === "from" ? wireDrag.x : wireDrag.anchorX}
                  y1={wireDrag.kind === "reconnect" && wireDrag.end === "from" ? wireDrag.y : wireDrag.anchorY}
                  x2={wireDrag.kind === "reconnect" && wireDrag.end === "from" ? wireDrag.anchorX : wireDrag.x}
                  y2={wireDrag.kind === "reconnect" && wireDrag.end === "from" ? wireDrag.anchorY : wireDrag.y}
                  stroke="#64748b"
                  strokeWidth={2.5}
                  strokeDasharray="7 5"
                  style={{ pointerEvents: "none" }}
                />
              ) : null}
              {edgesWithLanes.map(({ edge, laneIndex, laneCount }) => {
                const from = nodeById.get(edge.fromId)
                const to = nodeById.get(edge.toId)
                if (!from || !to) return null
                const g = workflowEdgeGeometry(from, to, laneIndex, laneCount)
                const stroke = workflowEdgeStroke(edge.approval)
                const selected = selectedEdgeId === edge.id
                const hovered = hoveredEdgeId === edge.id
                const req = edge.requirement?.trim()
                const labelW = req ? Math.min(200, Math.max(72, req.length * 6.2 + 16)) : 0
                const labelH = 18
                return (
                  <g key={edge.id}>
                    <line
                      x1={g.x1}
                      y1={g.y1}
                      x2={g.x2}
                      y2={g.y2}
                      stroke="transparent"
                      strokeWidth={14}
                      style={{ pointerEvents: "auto", cursor: "pointer" }}
                      onMouseEnter={() => setHoveredEdgeId(edge.id)}
                      onMouseLeave={() => setHoveredEdgeId((id) => (id === edge.id ? null : id))}
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedEdgeId(edge.id)
                        setSelectedId(null)
                        setLinkFromId(null)
                      }}
                      onContextMenu={(e) => openContextMenu(e, "edge", edge.id)}
                    />
                    <line
                      x1={g.x1}
                      y1={g.y1}
                      x2={g.x2}
                      y2={g.y2}
                      stroke={stroke}
                      strokeWidth={selected || hovered ? 4 : 2.5}
                      markerEnd={`url(#wf-arrow-${edge.approval})`}
                      style={{ pointerEvents: "none" }}
                    />
                    {req ? (
                      <g style={{ pointerEvents: "none" }}>
                        <rect
                          x={g.cx - labelW / 2}
                          y={g.cy - labelH / 2}
                          width={labelW}
                          height={labelH}
                          rx={4}
                          fill="#ffffff"
                          stroke={stroke}
                          strokeWidth={1}
                        />
                        <text
                          x={g.cx}
                          y={g.cy + 4}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={600}
                          fill="#334155"
                        >
                          {req.length > 28 ? `${req.slice(0, 27)}…` : req}
                        </text>
                      </g>
                    ) : null}
                  </g>
                )
              })}
            </svg>

            {nodes.map((n) => {
              const eligible = Boolean(wireDrag && isWireDropAllowed(n.id))
              return (
              <WorkflowNodeCard
                key={n.id}
                node={n}
                selected={selectedId === n.id}
                linkSource={linkFromId === n.id}
                linkMode={Boolean(linkFromId) || Boolean(wireDrag)}
                wireDragActive={Boolean(wireDrag)}
                wireEligible={eligible}
                wireDropTarget={wireDropTargetId === n.id}
                onWireTargetEnter={() => {
                  if (wireDrag && isWireDropAllowed(n.id)) setWireDropTargetId(n.id)
                }}
                onWireTargetLeave={() => {
                  setWireDropTargetId((id) => (id === n.id ? null : id))
                }}
                onWireTargetDrop={() => {
                  if (wireDrag && isWireDropAllowed(n.id)) completeWireDrag(n.id)
                }}
                onSelect={() => handleNodeClick(n.id)}
                onLabelChange={(label) =>
                  updateDoc((prev) => ({
                    ...prev,
                    nodes: prev.nodes.map((row) => (row.id === n.id ? { ...row, label } : row)),
                  }))
                }
                onDragStart={(offsetX, offsetY) => {
                  if (linkFromId || wireDrag) return
                  setDrag({ id: n.id, offsetX, offsetY })
                }}
                onStartWire={(e) => startWireFromNode(n.id, e)}
                onContextMenu={(e) => openContextMenu(e, "node", n.id)}
                assignedLabel={workflowNodeAssigneeLabel(n)}
              />
            )})}

            {edgesWithLanes.map(({ edge }) => {
              const from = nodeById.get(edge.fromId)
              const to = nodeById.get(edge.toId)
              if (!from || !to) return null
              const stroke = workflowEdgeStroke(edge.approval)
              const selected = selectedEdgeId === edge.id
              const hovered = hoveredEdgeId === edge.id
              const reconnecting = wireDrag?.kind === "reconnect" && wireDrag.edgeId === edge.id
              const showHandles = selected || hovered || reconnecting
              if (!showHandles) return null
              const start = connectorOut(from, NODE_W, NODE_H)
              const end = connectorIn(to, NODE_W)
              return (
                <Fragment key={`wf-handles-${edge.id}`}>
                  <WireEndpointHandle
                    x={start.x}
                    y={start.y}
                    stroke={stroke}
                    selected={selected || reconnecting}
                    emphasized={hovered || reconnecting}
                    label="Start"
                    title="Drag to move where this arrow starts"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      startReconnectWire(edge, "from", start.x, start.y)
                      canvasRef.current?.setPointerCapture(e.pointerId)
                    }}
                  />
                  <WireEndpointHandle
                    x={end.x}
                    y={end.y}
                    stroke={stroke}
                    selected={selected || reconnecting}
                    emphasized={hovered || reconnecting}
                    label="Points to"
                    title="Drag to move where this arrow points"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      startReconnectWire(edge, "to", end.x, end.y)
                      canvasRef.current?.setPointerCapture(e.pointerId)
                    }}
                  />
                </Fragment>
              )
            })}
          </div>
        )}

        <DiagramEditorDock title={dockTitle} subtitle={dockSubtitle}>
          {linkFromId ? (
            <div style={linkBanner}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", width: "100%" }}>
                <span style={{ fontWeight: 700 }}>From:</span> {nodeById.get(linkFromId)?.label ?? "Step"}
                <span style={{ color: "#64748b" }}>→ click target step on the chart</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end", width: "100%", marginTop: 8 }}>
                <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600, flex: "1 1 160px" }}>
                  Arrow label
                  <input
                    list="wf-arrow-label-suggestions"
                    value={newArrowRequirement}
                    onChange={(e) => setNewArrowRequirement(e.target.value)}
                    placeholder="e.g. Estimate approval"
                    style={theme.formInput}
                  />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
                  Arrow type
                  <select
                    value={newArrowApproval}
                    onChange={(e) => setNewArrowApproval(e.target.value as WorkflowEdgeApproval)}
                    style={{ ...theme.formInput, margin: 0, padding: "8px 10px", fontSize: 13 }}
                  >
                    {APPROVAL_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {WORKFLOW_EDGE_META[k].shortLabel}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={() => setLinkFromId(null)} style={{ ...secondaryBtn, borderColor: "#fecaca", color: "#b91c1c" }}>
                  Cancel arrow
                </button>
              </div>
            </div>
          ) : selectedEdge ? (
            <EdgeEditor
              edge={selectedEdge}
              nodeById={nodeById}
              allNodes={nodes}
              onPatch={(patch) => patchEdge(selectedEdge.id, patch)}
              onRemove={() => removeEdge(selectedEdge.id)}
            />
          ) : selectedNode ? (
            <>
              <NodeColorEditor node={selectedNode} onChange={(boxColor) => patchNode(selectedNode.id, { boxColor })} />
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Assigned org user
                <select
                  value={selectedNode.assignedUserId ?? ""}
                  onChange={(e) =>
                    patchNode(selectedNode.id, {
                      assignedUserId: e.target.value || null,
                      externalContactId: e.target.value ? null : selectedNode.externalContactId,
                    })
                  }
                  style={theme.formInput}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName}
                      {m.jobTitle ? ` — ${m.jobTitle}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Linked org chart role
                <select
                  value={selectedNode.orgChartNodeId ?? ""}
                  onChange={(e) => patchNode(selectedNode.id, { orgChartNodeId: e.target.value || null })}
                  style={theme.formInput}
                >
                  <option value="">Auto-match by label</option>
                  {orgChartNodes.map((row: OrgChartNode) => (
                    <option key={row.id} value={row.id}>
                      {row.label}
                      {row.jobTitle ? ` — ${row.jobTitle}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                External contact (outsourced vendor)
                <select
                  value={selectedNode.externalContactId ?? ""}
                  onChange={(e) =>
                    patchNode(selectedNode.id, {
                      externalContactId: e.target.value || null,
                      assignedUserId: e.target.value ? null : selectedNode.assignedUserId,
                    })
                  }
                  style={theme.formInput}
                >
                  <option value="">None — use org user or org chart link</option>
                  {externalContactList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName}
                      {c.role ? ` — ${c.role}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              {externalContactList.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, color: "#64748b", lineHeight: 1.45 }}>
                  Add external contacts on the Organization Chart page for outsourced parts, field techs, or accounting.
                </p>
              ) : null}
              {setPage ? (
                <button type="button" onClick={() => setPage("organization-chart")} style={secondaryBtn}>
                  Manage org chart &amp; external contacts
                </button>
              ) : null}
              {selectedNodeEdges.length > 0 ? (
                <>
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Arrows for this step</h3>
                  <div style={{ display: "grid", gap: 10 }}>
                    {selectedNodeEdges.map((edge) => (
                      <EdgeEditor
                        key={edge.id}
                        edge={edge}
                        nodeById={nodeById}
                        allNodes={nodes}
                        compact
                        onPatch={(patch) => patchEdge(edge.id, patch)}
                        onRemove={() => removeEdge(edge.id)}
                        onFocus={() => setSelectedEdgeId(edge.id)}
                        active={selectedEdgeId === edge.id}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>No arrows yet — use + Add arrow or right-click this step.</p>
              )}
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>
              Select a workflow step or arrow on the chart. The editor stays open until you select something else.
            </p>
          )}
        </DiagramEditorDock>
      </div>

      {contextMenu ? (
        <DiagramContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          actions={contextMenuActions}
          onSelect={handleContextAction}
          onClose={() => setContextMenu(null)}
        />
      ) : null}

      <datalist id="wf-arrow-label-suggestions">
        {WORKFLOW_REQUIREMENT_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <details style={{ marginTop: 16 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700, color: "#475569" }}>Preview export</summary>
        <div
          style={{ marginTop: 10, padding: 12, borderRadius: 10, border: `1px solid ${theme.border}`, background: "#fff" }}
          dangerouslySetInnerHTML={{ __html: workflowToSvg(doc, workflowSvgOptions) }}
        />
      </details>
    </div>
  )
}

function NodeColorEditor({ node, onChange }: { node: WorkflowNode; onChange: (color: WorkflowNodeColor) => void }) {
  const current = node.boxColor ?? "default"
  return (
    <div>
      <h2 style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 800 }}>Step box</h2>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "#64748b", lineHeight: 1.45 }}>{node.label}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {WORKFLOW_NODE_COLORS.map((c) => {
          const meta = WORKFLOW_NODE_COLOR_META[c]
          const active = current === c
          return (
            <button
              key={c}
              type="button"
              title={meta.label}
              onClick={() => onChange(c)}
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                border: active ? `2px solid ${theme.primary}` : `1px solid ${meta.border}`,
                background: meta.fill,
                cursor: "pointer",
                boxShadow: active ? "0 0 0 2px rgba(249,115,22,0.25)" : undefined,
              }}
            />
          )
        })}
      </div>
      <div style={{ marginTop: 8, fontSize: 11, color: "#94a3b8" }}>
        {WORKFLOW_NODE_COLOR_META[current].label} box
      </div>
    </div>
  )
}

function WorkflowArrowLegend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginBottom: 14, fontSize: 12, color: "#475569" }}>
      {APPROVAL_OPTIONS.map((kind) => (
        <span key={kind} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span
            aria-hidden
            style={{ width: 28, height: 4, borderRadius: 2, background: workflowEdgeStroke(kind) }}
          />
          {WORKFLOW_EDGE_META[kind].label}
        </span>
      ))}
    </div>
  )
}

function EdgeEditor({
  edge,
  nodeById,
  allNodes,
  compact,
  active,
  onPatch,
  onRemove,
  onFocus,
}: {
  edge: WorkflowEdge
  nodeById: Map<string, WorkflowNode>
  allNodes?: WorkflowNode[]
  compact?: boolean
  active?: boolean
  onPatch: (patch: Partial<WorkflowEdge>) => void
  onRemove: () => void
  onFocus?: () => void
}) {
  const from = nodeById.get(edge.fromId)?.label ?? "Step"
  const to = nodeById.get(edge.toId)?.label ?? "Step"
  const nodeOptions = allNodes ?? [...nodeById.values()]
  return (
    <div
      style={{
        padding: compact ? "10px 10px" : "12px 12px",
        borderRadius: 8,
        border: active ? `2px solid ${theme.primary}` : `1px solid ${theme.border}`,
        background: "#fff",
      }}
      onClick={onFocus}
    >
      <div style={{ fontSize: 12, fontWeight: 700, color: theme.text, marginBottom: 6, lineHeight: 1.35 }}>
        {from} → {to}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
        <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
          From step
          <select
            value={edge.fromId}
            onChange={(e) => onPatch({ fromId: e.target.value })}
            style={theme.formInput}
            onClick={(e) => e.stopPropagation()}
          >
            {nodeOptions.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
          To step
          <select
            value={edge.toId}
            onChange={(e) => onPatch({ toId: e.target.value })}
            style={theme.formInput}
            onClick={(e) => e.stopPropagation()}
          >
            {nodeOptions.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <datalist id={`wf-req-${edge.id}`}>
        {WORKFLOW_REQUIREMENT_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
        Arrow label
        <input
          list={`wf-req-${edge.id}`}
          value={edge.requirement ?? ""}
          onChange={(e) => onPatch({ requirement: e.target.value || undefined })}
          onBlur={(e) => {
            const trimmed = e.target.value.trim()
            onPatch({ requirement: trimmed || undefined })
          }}
          placeholder="e.g. Purchase order approval"
          style={theme.formInput}
          onClick={(e) => e.stopPropagation()}
        />
      </label>
      <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
        Arrow meaning
        <select
          value={edge.approval}
          onChange={(e) => onPatch({ approval: e.target.value as WorkflowEdgeApproval })}
          style={theme.formInput}
        >
          {APPROVAL_OPTIONS.map((k) => (
            <option key={k} value={k}>
              {WORKFLOW_EDGE_META[k].shortLabel}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={onRemove} style={{ ...secondaryBtn, fontSize: 11, padding: "5px 10px", color: "#b91c1c", borderColor: "#fecaca" }}>
        Remove arrow
      </button>
    </div>
  )
}

function WorkflowNodeCard({
  node,
  selected,
  linkSource,
  linkMode,
  wireDragActive,
  wireEligible,
  wireDropTarget,
  assignedLabel,
  onSelect,
  onLabelChange,
  onDragStart,
  onStartWire,
  onWireTargetEnter,
  onWireTargetLeave,
  onWireTargetDrop,
  onContextMenu,
}: {
  node: WorkflowNode
  selected: boolean
  linkSource: boolean
  linkMode: boolean
  wireDragActive?: boolean
  wireEligible?: boolean
  wireDropTarget?: boolean
  assignedLabel?: string | null
  onSelect: () => void
  onLabelChange: (label: string) => void
  onDragStart: (offsetX: number, offsetY: number) => void
  onStartWire: (e: React.PointerEvent) => void
  onWireTargetEnter?: () => void
  onWireTargetLeave?: () => void
  onWireTargetDrop?: () => void
  onContextMenu: (e: React.MouseEvent) => void
}) {
  const pres = workflowNodePresentation(node)
  return (
    <div
      style={{
        position: "absolute",
        left: node.x,
        top: node.y,
        width: NODE_W,
        minHeight: NODE_H,
        borderRadius: 10,
        border: wireDropTarget
          ? "3px solid #16a34a"
          : linkSource
            ? "2px solid #ca8a04"
            : wireEligible
              ? "2px dashed #86efac"
              : selected
                ? `2px solid ${theme.primary}`
                : `1px solid ${pres.border}`,
        background: wireDropTarget ? "#ecfdf5" : linkSource ? "#fefce8" : wireEligible ? "#f0fdf4" : pres.fill,
        boxShadow:
          wireDropTarget || selected || linkSource
            ? "0 6px 20px rgba(22,163,74,0.22)"
            : "0 2px 8px rgba(15,23,42,0.06)",
        padding: "6px 8px",
        cursor: wireDragActive ? "copy" : linkMode ? "crosshair" : "grab",
        touchAction: "none",
        zIndex: wireDropTarget || selected || linkSource ? 3 : wireEligible ? 2 : 1,
        transform: wireDropTarget ? "scale(1.02)" : undefined,
        transition: "transform 0.12s ease, border-color 0.12s ease, background 0.12s ease",
      }}
      onPointerEnter={() => {
        if (wireDragActive) onWireTargetEnter?.()
      }}
      onPointerLeave={() => {
        if (wireDragActive) onWireTargetLeave?.()
      }}
      onPointerUp={(e) => {
        if (wireDragActive && wireDropTarget) {
          e.stopPropagation()
          onWireTargetDrop?.()
        }
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).dataset.wirePort === "out") return
        e.stopPropagation()
        if (wireDragActive) return
        onSelect()
        if (linkMode) return
        const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
        onDragStart(e.clientX - rect.left, e.clientY - rect.top)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onContextMenu={onContextMenu}
    >
      {wireDropTarget ? (
        <div
          style={{
            position: "absolute",
            top: -26,
            left: "50%",
            transform: "translateX(-50%)",
            fontSize: 11,
            fontWeight: 800,
            color: "#166534",
            background: "#dcfce7",
            border: "1px solid #86efac",
            borderRadius: 999,
            padding: "3px 10px",
            whiteSpace: "nowrap",
            pointerEvents: "none",
            zIndex: 4,
          }}
        >
          Release to connect
        </div>
      ) : null}
      {wireDragActive && wireEligible && !wireDropTarget ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 10,
            border: "2px dashed rgba(22,163,74,0.35)",
            pointerEvents: "none",
          }}
        />
      ) : null}
      <textarea
        value={node.label}
        onChange={(e) => onLabelChange(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        rows={2}
        style={{
          ...TILE_LABEL_STYLE,
          fontSize: 12,
          fontWeight: 600,
          color: pres.text,
        }}
      />
      {assignedLabel ? (
        <div style={{ fontSize: 10, color: "#0ea5e9", marginTop: 2, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {assignedLabel}
        </div>
      ) : linkSource ? (
        <div style={{ fontSize: 10, color: "#ca8a04", marginTop: 2 }}>Now click the step this arrow goes to</div>
      ) : null}
      {wireDragActive ? (
        <div
          aria-hidden
          data-wire-port="in"
          style={{
            position: "absolute",
            left: "50%",
            top: -10,
            transform: "translateX(-50%)",
            width: 20,
            height: 20,
            borderRadius: "50%",
            border: "2px dashed #16a34a",
            background: "#ecfdf5",
            pointerEvents: "none",
          }}
        />
      ) : null}
      <button
        type="button"
        data-wire-port="out"
        title="Drag to another step to connect"
        onPointerDown={(e) => {
          e.stopPropagation()
          onStartWire(e)
          ;(e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId)
        }}
        style={{
          position: "absolute",
          left: "50%",
          bottom: -12,
          transform: "translateX(-50%)",
          width: 24,
          height: 24,
          borderRadius: "50%",
          border: "3px solid #16a34a",
          background: "linear-gradient(180deg, #ecfdf5 0%, #bbf7d0 100%)",
          cursor: "grab",
          padding: 0,
          zIndex: 4,
          boxShadow: "0 2px 10px rgba(22,163,74,0.35)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          fontWeight: 900,
          color: "#166534",
          lineHeight: 1,
        }}
      >
        ↓
      </button>
    </div>
  )
}

const linkBanner: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  marginBottom: 12,
  padding: "10px 14px",
  borderRadius: 10,
  background: "#fefce8",
  border: "1px solid #fde047",
  fontSize: 13,
}

const primaryBtn: CSSProperties = {
  padding: "8px 14px",
  borderRadius: 8,
  border: "none",
  background: theme.primary,
  color: "#fff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
}

const secondaryBtn: CSSProperties = {
  padding: "8px 14px",
  borderRadius: 8,
  border: `1px solid ${theme.border}`,
  background: "#fff",
  color: theme.text,
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
}

const navCrossBtn: CSSProperties = {
  ...secondaryBtn,
  background: "#eff6ff",
  borderColor: "#bae6fd",
  fontWeight: 700,
}
