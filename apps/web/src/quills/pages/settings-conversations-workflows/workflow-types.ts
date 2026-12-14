import type {
  AutomationWorkflow,
  WorkflowGraphInput,
  WorkflowTriggerType,
} from "../../api/team/automation-workflows";

export const WORKFLOW_TRIGGERS: readonly WorkflowTriggerType[] = [
  "conversation.status_changed",
  "conversation.assigned",
  "conversation.priority_changed",
  "conversation.attribute_changed",
  "conversation.tags_changed",
  "message.created",
  "message.note_created",
  "link.created",
  "link.deleted",
  "link.state_changed",
];

export const STANDARD_CONDITION_FIELDS = [
  "conversation.status",
  "conversation.channel",
  "conversation.priority",
  "conversation.tags",
  "conversation.team",
  "message.body",
  "message.sender",
  "link.relation",
  "link.sourceType",
  "link.targetType",
  "link.externalState",
  "link.syncMode",
] as const;

export const CUSTOM_ATTR_PREFIX = "conversation.attr.";

export const CONDITION_OPS = [
  "eq",
  "neq",
  "contains",
  "not_contains",
  "contains_any",
  "contains_all",
  "gt",
  "gte",
  "lt",
  "lte",
  "includes_any",
  "excludes_all",
  "is_set",
  "is_empty",
] as const;

export type ConditionOp = (typeof CONDITION_OPS)[number];

export const LIST_CONDITION_OPS: ReadonlySet<ConditionOp> = new Set([
  "contains_any",
  "contains_all",
  "includes_any",
  "excludes_all",
]);

export const NO_VALUE_CONDITION_OPS: ReadonlySet<ConditionOp> = new Set([
  "is_set",
  "is_empty",
]);

export const WORKFLOW_ACTION_TYPES = [
  "assign_agent",
  "assign_team",
  "add_tag",
  "set_priority",
  "snooze",
  "close",
  "reopen",
] as const;

export type WorkflowActionType = (typeof WORKFLOW_ACTION_TYPES)[number];

export const WORKFLOW_PRIORITIES = [
  "none",
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export type WorkflowPriority = (typeof WORKFLOW_PRIORITIES)[number];

export interface EditableLeafCondition {
  id: string;
  field: string;
  op: ConditionOp;
  value?: string;
  values?: string[];
}

export interface EditableCondition {
  mode: "single" | "all" | "any";
  rules: EditableLeafCondition[];
}

export type EditableAction =
  | { type: "assign_agent"; principalId: string }
  | { type: "assign_team"; teamId: string }
  | { type: "add_tag"; tagId: string }
  | { type: "set_priority"; priority: WorkflowPriority }
  | { type: "snooze"; seconds: number }
  | { type: "close" }
  | { type: "reopen" };

export interface EditableBranch {
  id: string;
  key: string;
  condition: EditableCondition;
}

export type EditableNode =
  | { id: string; type: "trigger" }
  | { id: string; type: "condition"; condition: EditableCondition }
  | { id: string; type: "branch"; branches: EditableBranch[] }
  | { id: string; type: "action"; action: EditableAction };

export interface EditableEdge {
  from: string;
  to: string;
  branch?: string;
}

export interface EditableGraph {
  nodes: EditableNode[];
  edges: EditableEdge[];
}

let uidCounter = 0;
export function nextLocalId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

export function createDefaultLeaf(): EditableLeafCondition {
  return {
    id: nextLocalId("rule"),
    field: "conversation.status",
    op: "eq",
    value: "open",
  };
}

export function createDefaultCondition(): EditableCondition {
  return { mode: "single", rules: [createDefaultLeaf()] };
}

export function createDefaultAction(type: WorkflowActionType): EditableAction {
  if (type === "assign_agent") return { type, principalId: "" };
  if (type === "assign_team") return { type, teamId: "" };
  if (type === "add_tag") return { type, tagId: "" };
  if (type === "set_priority") return { type, priority: "high" };
  if (type === "snooze") return { type, seconds: 3600 };
  if (type === "close") return { type };
  return { type: "reopen" };
}

export function createInitialGraph(): EditableGraph {
  return { nodes: [{ id: "trigger", type: "trigger" }], edges: [] };
}

export function createNextNodeId(
  type: EditableNode["type"],
  existing: readonly EditableNode[],
): string {
  const used = new Set(existing.map((node) => node.id));
  if (type === "trigger" && !used.has("trigger")) return "trigger";
  let index = 1;
  while (used.has(`${type}-${index}`)) index += 1;
  return `${type}-${index}`;
}

export function createNodeOfType(
  type: EditableNode["type"],
  existing: readonly EditableNode[],
): EditableNode {
  const id = createNextNodeId(type, existing);
  if (type === "trigger") return { id, type: "trigger" };
  if (type === "condition") {
    return { id, type: "condition", condition: createDefaultCondition() };
  }
  if (type === "branch") {
    return {
      id,
      type: "branch",
      branches: [
        {
          id: nextLocalId("branch"),
          key: "path-1",
          condition: createDefaultCondition(),
        },
      ],
    };
  }
  return { id, type: "action", action: createDefaultAction("add_tag") };
}

type ApiCondition = NonNullable<
  AutomationWorkflow["graph"]["nodes"][number]["condition"]
>;

function parseLeafFromApi(raw?: {
  field?: string;
  op?: string;
  value?: string | number | boolean | null;
  values?: string[];
}): EditableLeafCondition {
  const op = CONDITION_OPS.includes(raw?.op as ConditionOp)
    ? (raw?.op as ConditionOp)
    : "eq";
  return {
    id: nextLocalId("rule"),
    field: raw?.field || "conversation.status",
    op,
    value: raw?.value != null ? String(raw.value) : "",
    values: raw?.values ?? [],
  };
}

function fromApiCondition(raw?: ApiCondition): EditableCondition {
  if (!raw) return createDefaultCondition();
  if (raw.all && raw.all.length > 0) {
    return { mode: "all", rules: raw.all.map(parseLeafFromApi) };
  }
  if (raw.any && raw.any.length > 0) {
    return { mode: "any", rules: raw.any.map(parseLeafFromApi) };
  }
  return { mode: "single", rules: [parseLeafFromApi(raw)] };
}

type ApiAction = NonNullable<
  AutomationWorkflow["graph"]["nodes"][number]["action"]
>;

const ACTION_PARSERS: Record<string, (raw: ApiAction) => EditableAction> = {
  assign_agent: (raw) => ({
    type: "assign_agent",
    principalId: raw.principalId ?? "",
  }),
  assign_team: (raw) => ({ type: "assign_team", teamId: raw.teamId ?? "" }),
  add_tag: (raw) => ({ type: "add_tag", tagId: raw.tagId ?? "" }),
  set_priority: (raw) => ({
    type: "set_priority",
    priority: WORKFLOW_PRIORITIES.includes(raw.priority as WorkflowPriority)
      ? (raw.priority as WorkflowPriority)
      : "medium",
  }),
  snooze: (raw) => ({ type: "snooze", seconds: raw.seconds ?? 3600 }),
  close: () => ({ type: "close" }),
  reopen: () => ({ type: "reopen" }),
};

function fromApiAction(raw?: ApiAction): EditableAction {
  const parser = raw?.type ? ACTION_PARSERS[raw.type] : undefined;
  return parser && raw ? parser(raw) : createDefaultAction("add_tag");
}

export function fromApiGraph(
  graph: AutomationWorkflow["graph"],
): EditableGraph {
  const nodes: EditableNode[] = graph.nodes.map((node) => {
    if (node.type === "trigger") return { id: node.id, type: "trigger" };
    if (node.type === "condition") {
      return {
        id: node.id,
        type: "condition",
        condition: fromApiCondition(node.condition),
      };
    }
    if (node.type === "branch") {
      return {
        id: node.id,
        type: "branch",
        branches: (node.branches ?? []).map((b) => ({
          id: nextLocalId("branch"),
          key: b.key,
          condition: fromApiCondition(b.condition),
        })),
      };
    }
    return { id: node.id, type: "action", action: fromApiAction(node.action) };
  });
  const edges: EditableEdge[] = graph.edges.map((e) => ({
    from: e.from,
    to: e.to,
    ...(e.branch ? { branch: e.branch } : {}),
  }));
  return { nodes, edges };
}

type ApiLeafInput = {
  field: string;
  op: ConditionOp;
  value?: string | number | boolean | null;
  values?: string[];
};

function toApiLeaf(leaf: EditableLeafCondition): ApiLeafInput {
  const base: ApiLeafInput = { field: leaf.field.trim(), op: leaf.op };
  if (NO_VALUE_CONDITION_OPS.has(leaf.op)) return base;
  if (LIST_CONDITION_OPS.has(leaf.op)) {
    return { ...base, values: (leaf.values ?? []).filter(Boolean) };
  }
  return { ...base, value: leaf.value ?? "" };
}

function toApiCondition(condition: EditableCondition) {
  const rules = condition.rules.length
    ? condition.rules.map(toApiLeaf)
    : [toApiLeaf(createDefaultLeaf())];
  if (condition.mode === "all") return { all: rules };
  if (condition.mode === "any") return { any: rules };
  return rules[0]!;
}

export function toApiGraph(graph: EditableGraph): WorkflowGraphInput {
  const nodes: WorkflowGraphInput["nodes"] = graph.nodes.map((node) => {
    if (node.type === "trigger") return { id: node.id, type: "trigger" };
    if (node.type === "condition") {
      return {
        id: node.id,
        type: "condition",
        condition: toApiCondition(node.condition),
      };
    }
    if (node.type === "branch") {
      return {
        id: node.id,
        type: "branch",
        branches: node.branches.map((b) => ({
          key: b.key.trim(),
          condition: toApiCondition(b.condition),
        })),
      };
    }
    return { id: node.id, type: "action", action: node.action };
  });
  const edges: WorkflowGraphInput["edges"] = graph.edges.map((e) => ({
    from: e.from,
    to: e.to,
    ...(e.branch ? { branch: e.branch } : {}),
  }));
  return { nodes, edges };
}

function computeNodeDepths(graph: EditableGraph): Map<string, number> {
  const depth = new Map<string, number>();
  const adj = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  const incoming = new Set(graph.edges.map((e) => e.to));
  for (const edge of graph.edges) adj.get(edge.from)?.push(edge.to);

  const roots = graph.nodes.filter(
    (node) => node.type === "trigger" || !incoming.has(node.id),
  );
  const queue = (roots.length ? roots : [graph.nodes[0]!]).map((node) => ({
    id: node.id,
    level: 0,
  }));

  while (queue.length > 0) {
    const current = queue.shift()!;
    const prev = depth.get(current.id);
    if (prev !== undefined && prev >= current.level) continue;
    depth.set(current.id, Math.min(current.level, graph.nodes.length));
    for (const next of adj.get(current.id) ?? []) {
      if (current.level < graph.nodes.length) {
        queue.push({ id: next, level: current.level + 1 });
      }
    }
  }
  return depth;
}

/** Topological layer assignment for clean visual DAG layout. */
export function computeDagLayers(graph: EditableGraph): EditableNode[][] {
  if (graph.nodes.length === 0) return [];
  const depth = computeNodeDepths(graph);
  const layers = new Map<number, EditableNode[]>();
  for (const node of graph.nodes) {
    const lvl = depth.get(node.id) ?? 0;
    const bucket = layers.get(lvl) ?? [];
    bucket.push(node);
    layers.set(lvl, bucket);
  }
  return [...layers.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, items]) => items);
}
