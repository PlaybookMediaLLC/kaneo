import type { WorkflowPreviewResult } from "../settings-conversations-workflows/workflow-api-types";
import type { Block, Condition } from "./graph-builder";

type Visit = { id: string; path?: string };
export interface PreviewPath {
  visited: Map<string, string | undefined>;
  stoppedAt?: string;
  ambiguous: boolean;
}

export function unconditional(condition: Condition) {
  return (
    !("field" in condition) && !condition.all?.length && !condition.any?.length
  );
}

// Actions are flat records. PostgreSQL jsonb may return the keys in a different order.
function matches(expected: object, actual: object | undefined) {
  return (
    actual &&
    Object.entries(expected).every(
      ([key, value]) => Reflect.get(actual, key) === value,
    )
  );
}

/** Preview returns the actions and stop status, not the evaluated conditions.
 * Highlight only steps shared by every path consistent with that response. */
export function previewPath(
  blocks: Block[],
  result: WorkflowPreviewResult,
): PreviewPath {
  const candidates: Visit[][] = [];
  const halted = result.status === "halted";
  const finished = (count: number) => halted && count === result.actions.length;
  function visit(steps: Block[], prefix: Visit[], offset: number) {
    let count = offset;
    const path = [...prefix];
    for (const step of steps) {
      path.push({ id: step.id });
      if (step.type === "action") {
        if (!matches(step.action, result.actions[count])) return;
        count++;
      } else if (step.type === "condition") {
        if (finished(count) && !unconditional(step.condition))
          candidates.push([...path]);
      } else {
        for (const route of step.paths) {
          visit(
            route.blocks,
            [...path.slice(0, -1), { id: step.id, path: route.key }],
            count,
          );
          if (unconditional(route.condition)) return;
        }
        if (finished(count)) candidates.push(path);
        return;
      }
    }
    if (!halted && count === result.actions.length) candidates.push(path);
  }
  visit(blocks, [], 0);
  const visited = new Map<string, string | undefined>();
  const [first] = candidates;
  for (const [index, step] of (first ?? []).entries()) {
    if (!candidates.every((path) => path[index]?.id === step.id)) break;
    const samePath = candidates.every((path) => path[index].path === step.path);
    visited.set(step.id, samePath ? step.path : undefined);
    if (!samePath) break;
  }
  return {
    visited,
    ambiguous: candidates.length !== 1,
    stoppedAt: halted && candidates.length === 1 ? first.at(-1)?.id : undefined,
  };
}
