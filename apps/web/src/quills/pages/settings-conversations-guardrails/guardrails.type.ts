import type { GetAssistantChannelsResponse } from "../../api/team/get-assistant-channels";
import type { ListAssistantDeclineTopicsResponse } from "../../api/team/list-assistant-decline-topics";
import type { ListGuidanceRulesResponse } from "../../api/team/list-guidance-rules";

export type AssistantChannelConfig =
  GetAssistantChannelsResponse["channels"][number];
export type AssistantChannel = AssistantChannelConfig["channel"];
export type AssistantChannelMode = AssistantChannelConfig["mode"];

export type DeclineTopicItem =
  ListAssistantDeclineTopicsResponse["items"][number];
export type DeclineTopicPolicy = DeclineTopicItem["policy"];

export interface DeclineTopicDraft {
  slug: string;
  label: string;
  policy: DeclineTopicPolicy;
  examplesText: string;
  enabled: boolean;
}

export interface DeclineTopicFormValues {
  slug: string;
  label: string;
  policy: DeclineTopicPolicy;
  examples: string[];
  enabled: boolean;
}

export type GuidanceRuleItem = ListGuidanceRulesResponse["items"][number];
export type GuidanceRuleAgent = GuidanceRuleItem["agent"];
export type GuidanceAgentFilter = "all" | GuidanceRuleAgent;

export interface GuidanceRuleDraft {
  name: string;
  agent: GuidanceRuleAgent;
  appliesWhen: string;
  instruction: string;
  enabled: boolean;
}

export interface GuidanceRuleFormValues {
  name: string;
  agent: GuidanceRuleAgent;
  appliesWhen: string | null;
  instruction: string;
  enabled: boolean;
}
