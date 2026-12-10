/** Project workflow templates — profiles.metadata.project_workflows_v1 (does not touch saved_workflows_v1). */

import {
  type BusinessWorkflowDoc,
  type WorkflowEdge,
  type WorkflowNode,
} from "./businessWorkflow"

export const PROJECT_WORKFLOWS_META_KEY = "project_workflows_v1"

export type ProjectWorkflowEntry = {
  id: string
  title: string
  templateId?: string | null
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  created_at: string
  updated_at: string
}

export type ProjectWorkflowsLibrary = {
  v: 1
  entries: ProjectWorkflowEntry[]
  updated_at: string
}

function emptyLibrary(): ProjectWorkflowsLibrary {
  return { v: 1, entries: [], updated_at: new Date().toISOString() }
}

export function parseProjectWorkflowsLibrary(raw: unknown): ProjectWorkflowsLibrary {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyLibrary()
  const o = raw as Record<string, unknown>
  if (o.v !== 1 || !Array.isArray(o.entries)) return emptyLibrary()
  const entries: ProjectWorkflowEntry[] = []
  for (const row of o.entries) {
    if (!row || typeof row !== "object") continue
    const e = row as Record<string, unknown>
    if (typeof e.id !== "string" || typeof e.title !== "string") continue
    if (!Array.isArray(e.nodes) || !Array.isArray(e.edges)) continue
    entries.push({
      id: e.id,
      title: e.title.trim() || "Project workflow",
      templateId: typeof e.templateId === "string" ? e.templateId : null,
      nodes: e.nodes as WorkflowNode[],
      edges: e.edges as WorkflowEdge[],
      created_at: typeof e.created_at === "string" ? e.created_at : new Date().toISOString(),
      updated_at: typeof e.updated_at === "string" ? e.updated_at : new Date().toISOString(),
    })
  }
  return { v: 1, entries, updated_at: typeof o.updated_at === "string" ? o.updated_at : new Date().toISOString() }
}

export function loadProjectWorkflowsFromMetadata(metadata: unknown): ProjectWorkflowsLibrary {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return emptyLibrary()
  return parseProjectWorkflowsLibrary((metadata as Record<string, unknown>)[PROJECT_WORKFLOWS_META_KEY])
}

export function mergeProjectWorkflowsMetadata(
  prevMeta: Record<string, unknown>,
  library: ProjectWorkflowsLibrary,
): Record<string, unknown> {
  return {
    ...prevMeta,
    [PROJECT_WORKFLOWS_META_KEY]: { ...library, v: 1, updated_at: new Date().toISOString() },
  }
}

export function projectWorkflowEntryToDoc(entry: ProjectWorkflowEntry): BusinessWorkflowDoc {
  return {
    v: 1,
    title: entry.title,
    nodes: entry.nodes.map((n) => ({ ...n })),
    edges: entry.edges.map((e) => ({ ...e })),
    updated_at: entry.updated_at,
  }
}

export function businessWorkflowToProjectEntry(
  doc: BusinessWorkflowDoc,
  meta: { title: string; templateId?: string | null },
  existingId?: string,
): ProjectWorkflowEntry {
  const now = new Date().toISOString()
  return {
    id: existingId ?? `pwf-${crypto.randomUUID().slice(0, 8)}`,
    title: meta.title.trim() || doc.title,
    templateId: meta.templateId ?? null,
    nodes: doc.nodes.map((n) => ({ ...n })),
    edges: doc.edges.map((e) => ({ ...e })),
    created_at: now,
    updated_at: now,
  }
}

export function upsertProjectWorkflowEntry(
  library: ProjectWorkflowsLibrary,
  entry: ProjectWorkflowEntry,
): ProjectWorkflowsLibrary {
  const idx = library.entries.findIndex((e) => e.id === entry.id)
  const entries =
    idx >= 0
      ? library.entries.map((e, i) =>
          i === idx ? { ...entry, created_at: e.created_at, updated_at: new Date().toISOString() } : e,
        )
      : [...library.entries, entry]
  return { v: 1, entries, updated_at: new Date().toISOString() }
}

export function removeProjectWorkflowEntry(library: ProjectWorkflowsLibrary, id: string): ProjectWorkflowsLibrary {
  return {
    v: 1,
    entries: library.entries.filter((e) => e.id !== id),
    updated_at: new Date().toISOString(),
  }
}
