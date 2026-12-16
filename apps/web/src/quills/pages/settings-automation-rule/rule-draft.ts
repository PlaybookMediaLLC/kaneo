import type { PortalProblem } from "../../core/types";
import type {
  AutomationWorkflow,
  WorkflowGraphInput,
  WorkflowTriggerType,
} from "../settings-conversations-workflows/workflow-api-types";
import {
  LIST_CONDITION_OPS,
  NO_VALUE_CONDITION_OPS,
  WORKFLOW_TRIGGERS,
} from "../settings-conversations-workflows/workflow-labels";
import {
  createDefaultAction,
  nextLocalId,
  type EditableAction,
} from "../settings-conversations-workflows/workflow-types";
import {
  graphToBlocks,
  type RuleGraph,
  type Block,
  type Condition,
} from "./graph-builder";
import { defaultComparison, type RuleOptions } from "./rule-options";

export interface RuleDraft {
  name: string;
  triggerType: WorkflowTriggerType;
  graph: RuleGraph;
}

export function readDraft(workflow?: AutomationWorkflow): RuleDraft | null {
  if (!workflow)
    return {
      name: "",
      triggerType: "message.created",
      graph: { triggerId: "trigger", blocks: [] },
    };
  const triggerType = WORKFLOW_TRIGGERS.find(
    (type) => type === workflow.triggerType,
  );
  const graph = graphToBlocks(workflow.graph);
  return triggerType && graph
    ? { name: workflow.name, triggerType, graph }
    : null;
}

export function createBlock(
  type: Block["type"],
  graph: WorkflowGraphInput,
): Block {
  let id = nextLocalId(type);
  while (graph.nodes.some((node) => node.id === id)) id = nextLocalId(type);
  switch (type) {
    case "condition":
      return { id, type, condition: { all: [defaultComparison()] } };
    case "action":
      return { id, type, action: createDefaultAction("add_tag") };
    case "branch":
      return {
        id,
        type,
        paths: [
          { key: "if", condition: { all: [defaultComparison()] }, blocks: [] },
          { key: "else", condition: { all: [] }, blocks: [] },
        ],
      };
  }
}

function incomplete(condition: Condition): boolean {
  if (!("field" in condition))
    return [...(condition.all ?? []), ...(condition.any ?? [])].some(
      incomplete,
    );
  if (NO_VALUE_CONDITION_OPS.has(condition.op)) return false;
  if (LIST_CONDITION_OPS.has(condition.op)) {
    const list = condition.values;
    return (
      !list?.length ||
      list.length > 50 ||
      list.some((item) => !item.trim() || item.length > 200)
    );
  }
  return (
    condition.value == null ||
    (typeof condition.value === "string" && !condition.value.trim())
  );
}

function validSnooze(seconds: number) {
  return Number.isInteger(seconds) && seconds >= 60 && seconds <= 7776000;
}

function actionProblem(
  action: EditableAction,
  options: RuleOptions,
  missing: boolean,
) {
  switch (action.type) {
    case "add_tag":
      return !options.tags.some((tag) => tag.id === action.tagId)
        ? "automation.checkTag"
        : null;
    case "assign_team":
      return !options.teams.some((team) => team.id === action.teamId)
        ? "automation.checkTeam"
        : null;
    case "assign_agent": {
      const found = options.teammates.some(
        (member) => member.id === action.principalId,
      );
      return !action.principalId ||
        (!found && (!options.moreTeammates || missing))
        ? "automation.checkAgent"
        : null;
    }
    case "snooze":
      return !validSnooze(action.seconds)
        ? "support-ops.workflows.actions.snoozeHint"
        : null;
    default:
      return null;
  }
}

export function stepProblems(
  graph: WorkflowGraphInput,
  options: RuleOptions,
  problem?: PortalProblem | null,
) {
  const errors = new Map<string, string>();
  for (const step of graph.nodes) {
    if (step.type === "action") {
      const key = actionProblem(
        step.action,
        options,
        problem?.kind === "notFound",
      );
      if (key) errors.set(step.id, key);
    }
    if (
      (step.type === "condition" && incomplete(step.condition)) ||
      (step.type === "branch" &&
        step.branches.some((path) => incomplete(path.condition)))
    ) {
      errors.set(step.id, "automation.checkValue");
    }
  }
  for (const issue of problem?.issues ?? []) {
    const match = issue.path.match(/(?:^|\.)nodes\.(\d+)(?:\.|$)/);
    const node = match && graph.nodes[Number(match[1])];
    if (node) errors.set(node.id, "automation.checkStep");
  }
  return errors;
}
