import { z } from "zod";
import type {
  AutomationWorkflow,
  WorkflowGraphInput,
} from "../settings-conversations-workflows/workflow-api-types";
import {
  CONDITION_OPS,
  WORKFLOW_PRIORITIES,
} from "../settings-conversations-workflows/workflow-labels";
import type { EditableAction } from "../settings-conversations-workflows/workflow-types";

// The read contract has optional fields and open strings, including imported
// graphs. Decode only shapes we can safely write back. Never coerce a boolean,
// discard one half of a mixed group or replace an unknown action.
const leaf = z.strictObject({
  field: z.string(),
  op: z.enum(CONDITION_OPS),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
  values: z.array(z.string()).optional(),
});
const group = <T extends z.ZodType>(child: T) =>
  z.strictObject({
    all: z.array(child).optional(),
    any: z.array(child).optional(),
  });
const filter = z.union([leaf, group(z.union([leaf, group(leaf)]))]);
const action = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("add_tag"), tagId: z.string() }),
  z.strictObject({ type: z.literal("assign_agent"), principalId: z.string() }),
  z.strictObject({ type: z.literal("assign_team"), teamId: z.string() }),
  z.strictObject({
    type: z.literal("set_priority"),
    priority: z.enum(WORKFLOW_PRIORITIES),
  }),
  z.strictObject({ type: z.literal("snooze"), seconds: z.number() }),
  z.strictObject({ type: z.literal("close") }),
  z.strictObject({ type: z.literal("reopen") }),
]);
const id = z.string().min(1);
const step = z.discriminatedUnion("type", [
  z.strictObject({ id, type: z.literal("trigger") }),
  z.strictObject({ id, type: z.literal("condition"), condition: filter }),
  z.strictObject({ id, type: z.literal("action"), action }),
  z.strictObject({
    id,
    type: z.literal("branch"),
    branches: z.array(z.strictObject({ key: id, condition: filter })).min(1),
  }),
]);

export type Comparison = z.infer<typeof leaf>;
export type Condition = z.infer<typeof filter>;
export type ConditionGroup = Exclude<Condition, Comparison>;
export type Path = { key: string; condition: Condition; blocks: Block[] };
export type Block =
  | { id: string; type: "condition"; condition: Condition }
  | { id: string; type: "action"; action: EditableAction }
  | { id: string; type: "branch"; paths: Path[] };
export type RuleGraph = { triggerId: string; blocks: Block[] };

type Edge = WorkflowGraphInput["edges"][number];

function outgoingEdges(edges: Edge[]) {
  const next = new Map<string, Map<string | undefined, string>>();
  for (const { from, to, branch } of edges) {
    const paths = next.get(from) ?? new Map<string | undefined, string>();
    if (paths.has(branch)) return null;
    paths.set(branch, to);
    next.set(from, paths);
  }
  return next;
}

/** A branch owns the rest of each path. Shared targets, disconnected
 * nodes and loops can't be edited as a tree without changing their meaning. */
export function graphToBlocks(
  graph: AutomationWorkflow["graph"],
): RuleGraph | null {
  const parsed = z.array(step).max(100).safeParse(graph.nodes);
  const next = outgoingEdges(graph.edges);
  if (!parsed.success || !next) return null;
  const nodes = new Map(parsed.data.map((node) => [node.id, node]));
  const trigger = parsed.data.find((node) => node.type === "trigger");
  if (!trigger || nodes.size !== graph.nodes.length) return null;
  const seen = new Set([trigger.id]);
  let used = 0;

  function read(from: string, branch?: string): Block[] | null {
    const id = next?.get(from)?.get(branch);
    if (id === undefined) return [];
    const node = nodes.get(id);
    if (!node || node.type === "trigger" || seen.has(id)) return null;
    seen.add(id);
    used++;
    if (node.type === "branch") {
      const paths: Path[] = [];
      for (const path of node.branches) {
        const blocks = read(id, path.key);
        if (!blocks || paths.some((p) => p.key === path.key)) return null;
        paths.push({ ...path, blocks });
      }
      return [{ id, type: "branch", paths }];
    }
    const tail = read(id);
    return tail && [node, ...tail];
  }

  const blocks = read(trigger.id);
  if (!blocks || seen.size !== nodes.size || used !== graph.edges.length)
    return null;
  return { triggerId: trigger.id, blocks };
}

/** Generate forward edges only. An empty path intentionally has no edge. */
export function blocksToGraph({
  triggerId,
  blocks,
}: RuleGraph): WorkflowGraphInput {
  const graph: WorkflowGraphInput = {
    nodes: [{ id: triggerId, type: "trigger" }],
    edges: [],
  };
  const ids = new Set([triggerId]);
  function write(steps: Block[], parent: string, branch?: string) {
    let from = parent;
    for (const [index, block] of steps.entries()) {
      if (ids.has(block.id)) throw new Error("Duplicate workflow step");
      ids.add(block.id);
      graph.edges.push({
        from,
        to: block.id,
        ...(index === 0 && branch !== undefined ? { branch } : {}),
      });
      if (block.type === "branch") {
        if (index !== steps.length - 1)
          throw new Error("Unreachable step after branch");
        graph.nodes.push({
          id: block.id,
          type: block.type,
          branches: block.paths.map(({ key, condition }) => ({
            key,
            condition,
          })),
        });
        for (const path of block.paths) write(path.blocks, block.id, path.key);
      } else {
        graph.nodes.push(block);
      }
      from = block.id;
    }
  }
  write(blocks, triggerId);
  return graph;
}
