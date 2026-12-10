import { newWorkflowEdge, newWorkflowNode, type BusinessWorkflowDoc } from "./businessWorkflow"

export type ProjectWorkflowTemplateDef = {
  id: string
  label: string
  description: string
  build: () => BusinessWorkflowDoc
}

function projectFlow(title: string, steps: string[]): BusinessWorkflowDoc {
  const nodes = steps.map((label, i) => newWorkflowNode(label, i, 40 + (i % 2) * 190, 24 + i * 72))
  const edges = []
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.push(newWorkflowEdge(nodes[i].id, nodes[i + 1].id, i === 1 ? "needs_approval" : "approved"))
  }
  return { v: 1, title, nodes, edges, updated_at: new Date().toISOString() }
}

export const PROJECT_WORKFLOW_TEMPLATE_CATALOG: ProjectWorkflowTemplateDef[] = [
  {
    id: "project-property-management",
    label: "Property management",
    description: "Intake, vendor/work order, inspection, and close-out for managed properties.",
    build: () =>
      projectFlow("Property management", [
        "Request received",
        "Scope and vendor review",
        "Work scheduled",
        "Field work complete",
        "Owner / tenant update",
        "Close and file",
      ]),
  },
  {
    id: "project-development",
    label: "Development contract",
    description: "Entitlements, contracts, construction milestones, and turnover.",
    build: () =>
      projectFlow("Development contract", [
        "Contract / SOW signed",
        "Permits and entitlements",
        "Procurement",
        "Construction in progress",
        "Inspections",
        "Substantial completion",
        "Punch list and close",
      ]),
  },
  {
    id: "project-buy-flip-sell",
    label: "Buy / flip / sell",
    description: "Acquisition through rehab, listing, and closing.",
    build: () =>
      projectFlow("Buy / flip / sell", [
        "Acquisition under contract",
        "Due diligence",
        "Close purchase",
        "Rehab / punch list",
        "List or wholesale",
        "Under contract to sell",
        "Close sale",
      ]),
  },
  {
    id: "project-brokerage-listing",
    label: "Brokerage listing / sale",
    description: "Listing prep, showings, offer, and closing coordination.",
    build: () =>
      projectFlow("Brokerage listing", [
        "Listing agreement",
        "Prep and photos",
        "Active marketing",
        "Offer review",
        "Under contract",
        "Closing",
      ]),
  },
]

export function projectWorkflowTemplateById(id: string): ProjectWorkflowTemplateDef | null {
  return PROJECT_WORKFLOW_TEMPLATE_CATALOG.find((t) => t.id === id) ?? null
}
