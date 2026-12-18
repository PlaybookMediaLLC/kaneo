import type {
  AutomationWorkflow,
  WorkflowTriggerType,
} from "./workflow-api-types";

const CONV = "conversation" as const;
const CSAT_TRIGGER_PREFIX = "csat" as const;
const TRIGGER_CREATED = `${CONV}.created` as const;
export const FIELD_PRODUCT = `${CONV}.product` as const;
const TRIGGER_STATUS_CHANGED = `${CONV}.status_changed` as const;
const TRIGGER_ASSIGNED = `${CONV}.assigned` as const;
const TRIGGER_PRIORITY_CHANGED = `${CONV}.priority_changed` as const;
const TRIGGER_ATTRIBUTE_CHANGED = `${CONV}.attribute_changed` as const;
const TRIGGER_TAGS_CHANGED = `${CONV}.tags_changed` as const;
const TRIGGER_CSAT_LOW = `${CSAT_TRIGGER_PREFIX}.low` as const;

export const WORKFLOW_TRIGGERS: readonly WorkflowTriggerType[] = [
  TRIGGER_STATUS_CHANGED,
  TRIGGER_CREATED,
  TRIGGER_ASSIGNED,
  TRIGGER_PRIORITY_CHANGED,
  TRIGGER_ATTRIBUTE_CHANGED,
  TRIGGER_TAGS_CHANGED,
  "message.created",
  "message.note_created",
  "link.created",
  "link.deleted",
  "link.state_changed",
  TRIGGER_CSAT_LOW,
  "webhook.failing",
];

export const WORKFLOW_TRIGGER_KEYS: Record<WorkflowTriggerType, string> = {
  [TRIGGER_STATUS_CHANGED]:
    "support-ops.workflows.triggers.conversation.status_changed",
  [TRIGGER_CREATED]: "support-ops.workflows.triggers.conversation.created",
  [TRIGGER_ASSIGNED]: "support-ops.workflows.triggers.conversation.assigned",
  [TRIGGER_PRIORITY_CHANGED]:
    "support-ops.workflows.triggers.conversation.priority_changed",
  [TRIGGER_ATTRIBUTE_CHANGED]:
    "support-ops.workflows.triggers.conversation.attribute_changed",
  [TRIGGER_TAGS_CHANGED]:
    "support-ops.workflows.triggers.conversation.tags_changed",
  "message.created": "support-ops.workflows.triggers.message.created",
  "message.note_created": "support-ops.workflows.triggers.message.note_created",
  "link.created": "support-ops.workflows.triggers.link.created",
  "link.deleted": "support-ops.workflows.triggers.link.deleted",
  "link.state_changed": "support-ops.workflows.triggers.link.state_changed",
  [TRIGGER_CSAT_LOW]: "support-ops.workflows.triggers.csat.low",
  "webhook.failing": "support-ops.workflows.triggers.webhook.failing",
};

export const FIELD_STATUS = `${CONV}.status` as const;
export const FIELD_CHANNEL = `${CONV}.channel` as const;
export const FIELD_PRIORITY = `${CONV}.priority` as const;
export const FIELD_TAGS = `${CONV}.tags` as const;
export const FIELD_TEAM = `${CONV}.team` as const;

export const STANDARD_CONDITION_FIELDS = [
  FIELD_STATUS,
  FIELD_CHANNEL,
  FIELD_PRIORITY,
  FIELD_TAGS,
  FIELD_PRODUCT,
  FIELD_TEAM,
  "message.body",
  "message.sender",
  "link.relation",
  "link.sourceType",
  "link.targetType",
  "link.externalState",
  "link.syncMode",
] as const;

export type StandardConditionField = (typeof STANDARD_CONDITION_FIELDS)[number];

export const STANDARD_CONDITION_FIELD_KEYS: Record<
  StandardConditionField,
  string
> = {
  [FIELD_STATUS]: "support-ops.workflows.conditions.fields.conversation.status",
  [FIELD_CHANNEL]:
    "support-ops.workflows.conditions.fields.conversation.channel",
  [FIELD_PRIORITY]:
    "support-ops.workflows.conditions.fields.conversation.priority",
  [FIELD_TAGS]: "support-ops.workflows.conditions.fields.conversation.tags",
  [FIELD_PRODUCT]:
    "support-ops.workflows.conditions.fields.conversation.product",
  [FIELD_TEAM]: "support-ops.workflows.conditions.fields.conversation.team",
  "message.body": "support-ops.workflows.conditions.fields.message.body",
  "message.sender": "support-ops.workflows.conditions.fields.message.sender",
  "link.relation": "support-ops.workflows.conditions.fields.link.relation",
  "link.sourceType": "support-ops.workflows.conditions.fields.link.sourceType",
  "link.targetType": "support-ops.workflows.conditions.fields.link.targetType",
  "link.externalState":
    "support-ops.workflows.conditions.fields.link.externalState",
  "link.syncMode": "support-ops.workflows.conditions.fields.link.syncMode",
};

export const CUSTOM_ATTR_PREFIX = `${CONV}.attr.`;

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

export const CONDITION_OP_KEYS: Record<ConditionOp, string> = {
  eq: "support-ops.workflows.conditions.ops.eq",
  neq: "support-ops.workflows.conditions.ops.neq",
  contains: "support-ops.workflows.conditions.ops.contains",
  not_contains: "support-ops.workflows.conditions.ops.not_contains",
  contains_any: "support-ops.workflows.conditions.ops.contains_any",
  contains_all: "support-ops.workflows.conditions.ops.contains_all",
  gt: "support-ops.workflows.conditions.ops.gt",
  gte: "support-ops.workflows.conditions.ops.gte",
  lt: "support-ops.workflows.conditions.ops.lt",
  lte: "support-ops.workflows.conditions.ops.lte",
  includes_any: "support-ops.workflows.conditions.ops.includes_any",
  excludes_all: "support-ops.workflows.conditions.ops.excludes_all",
  is_set: "support-ops.workflows.conditions.ops.is_set",
  is_empty: "support-ops.workflows.conditions.ops.is_empty",
};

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

export const WORKFLOW_ACTION_TYPE_KEYS: Record<WorkflowActionType, string> = {
  assign_agent: "support-ops.workflows.actions.assign_agent",
  assign_team: "support-ops.workflows.actions.assign_team",
  add_tag: "support-ops.workflows.actions.add_tag",
  set_priority: "support-ops.workflows.actions.set_priority",
  snooze: "support-ops.workflows.actions.snooze",
  close: "support-ops.workflows.actions.close",
  reopen: "support-ops.workflows.actions.reopen",
};

export type WorkflowNodeType = "trigger" | "condition" | "branch" | "action";

export const WORKFLOW_NODE_TYPE_KEYS: Record<WorkflowNodeType, string> = {
  trigger: "support-ops.workflows.nodeTypes.trigger",
  condition: "support-ops.workflows.nodeTypes.condition",
  branch: "support-ops.workflows.nodeTypes.branch",
  action: "support-ops.workflows.nodeTypes.action",
};

export const WORKFLOW_STATUS_KEYS: Record<
  AutomationWorkflow["status"],
  string
> = {
  draft: "support-ops.workflows.status.draft",
  live: "support-ops.workflows.status.live",
  paused: "support-ops.workflows.status.paused",
};

export const WORKFLOW_RUN_STATE_KEYS = {
  done: "support-ops.workflows.inspector.runStates.done",
  interrupted: "support-ops.workflows.inspector.runStates.interrupted",
  running: "support-ops.workflows.inspector.runStates.running",
  waiting: "support-ops.workflows.inspector.runStates.waiting",
} as const;

export const WORKFLOW_PRIORITIES = [
  "none",
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export type WorkflowPriority = (typeof WORKFLOW_PRIORITIES)[number];
