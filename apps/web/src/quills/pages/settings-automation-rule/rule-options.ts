import type { ListConversationAttributesResponse } from "../../api/team/list-conversation-attributes";
import type { ListConversationTagsResponse } from "../../api/team/list-conversation-tags";
import type { ListPrincipalsResponse } from "../../api/team/list-principals";
import type { ListTeamsResponse } from "../../api/team/list-teams";
import type {
  MacroActionOptions,
  NamedOption,
} from "../settings-conversations-macros/macro-action-row";
import {
  FIELD_TAGS,
  FIELD_PRODUCT,
  FIELD_TEAM,
  FIELD_PRIORITY,
  FIELD_CHANNEL,
  FIELD_STATUS,
  CUSTOM_ATTR_PREFIX,
  STANDARD_CONDITION_FIELDS,
  STANDARD_CONDITION_FIELD_KEYS,
  type ConditionOp,
} from "../settings-conversations-workflows/workflow-labels";
import {
  CHANNEL_FILTER_KEYS,
  channelFilters,
} from "../team-conversations/channel-options";
import {
  conversationStatuses,
  priorities,
  priorityKeys,
} from "../team-conversations/conversation-list";
import type { Comparison } from "./graph-builder";

export type Attribute = ListConversationAttributesResponse["items"][number];
export interface RuleOptions extends MacroActionOptions {
  attributes: Attribute[];
  moreTeammates: boolean;
}
export function ruleOptions(
  tags?: ListConversationTagsResponse,
  teams?: ListTeamsResponse,
  people?: ListPrincipalsResponse,
  attributes?: ListConversationAttributesResponse,
): RuleOptions {
  return {
    tags: tags?.items.map(({ id, name }) => ({ id, label: name })) ?? [],
    teams: teams?.teams.map(({ id, name }) => ({ id, label: name })) ?? [],
    teammates:
      people?.items.map(({ id, name }) => ({ id, label: name ?? id })) ?? [],
    moreTeammates: people?.nextOffset != null,
    attributes: attributes?.items ?? [],
  };
}

const statusKeys = {
  open: "team-conversations.history.open",
  closed: "team-conversations.history.closed",
  snoozed: "team-conversations.history.snoozed",
};
const senderKeys = {
  visitor: "automation.visitor",
  agent: "automation.agent",
  system: "automation.system",
};
type T = (key: string, options?: { label: string }) => string;
export function fields(attributes: Attribute[], t: T, links: boolean) {
  const defaults = STANDARD_CONDITION_FIELDS.filter(
    (f) => links || !f.startsWith("link."),
  ).map((value) => ({ value, label: t(STANDARD_CONDITION_FIELD_KEYS[value]) }));
  return [
    ...defaults,
    ...attributes.map(({ key, label }) => ({
      value: CUSTOM_ATTR_PREFIX + key,
      label: t("automation.attribute", { label }),
    })),
  ];
}

const presence = ["is_set", "is_empty"] as const;
const exact = ["eq", "neq", ...presence] as const;
const text = [
  "contains",
  "not_contains",
  "contains_any",
  "contains_all",
  ...exact,
] as const;
const numeric = ["eq", "neq", "gt", "gte", "lt", "lte", ...presence] as const;
const multiple = ["includes_any", "excludes_all", ...presence] as const;

export function fieldOptions(
  field: string,
  options: RuleOptions,
  t: T,
): {
  ops: readonly ConditionOp[];
  choices?: readonly NamedOption[];
  type?: "number" | "text" | "date" | "checkbox";
} {
  switch (field) {
    case FIELD_TAGS:
      return { ops: multiple, choices: options.tags };
    case FIELD_PRODUCT:
      return { ops: exact, type: "text" };
    case FIELD_TEAM:
      return { ops: exact, choices: options.teams };
    case FIELD_PRIORITY:
      return {
        ops: exact,
        choices: priorities.map((id) => ({ id, label: t(priorityKeys[id]) })),
      };
    case FIELD_CHANNEL:
      return {
        ops: exact,
        choices: channelFilters.map((id) => ({
          id,
          label: t(CHANNEL_FILTER_KEYS[id]),
        })),
      };
    case FIELD_STATUS:
      return {
        ops: exact,
        choices: conversationStatuses.map((id) => ({
          id,
          label: t(statusKeys[id]),
        })),
      };
    case "message.sender":
      return {
        ops: exact,
        choices: Object.entries(senderKeys).map(([id, key]) => ({
          id,
          label: t(key),
        })),
      };
    default:
      return attributeOptions(
        options.attributes.find((a) => CUSTOM_ATTR_PREFIX + a.key === field),
        t,
      );
  }
}

function attributeOptions(attribute: Attribute | undefined, t: T) {
  switch (attribute?.fieldType) {
    case "multi_select":
      return { ops: multiple, choices: attribute.options ?? [] };
    case "select":
      return { ops: exact, choices: attribute.options ?? [] };
    case "checkbox":
      return {
        ops: exact,
        type: "checkbox" as const,
        choices: [
          { id: "true", label: t("team-conversations.yes") },
          { id: "false", label: t("team-conversations.no") },
        ],
      };
    case "number":
      return { ops: numeric, type: "number" as const };
    case "date":
      return { ops: exact, type: "date" as const };
    default:
      return { ops: text, type: "text" as const };
  }
}

export function defaultComparison(field = "message.body"): Comparison {
  return field === "message.body"
    ? { field, op: "contains", value: "" }
    : { field, op: "eq" };
}
