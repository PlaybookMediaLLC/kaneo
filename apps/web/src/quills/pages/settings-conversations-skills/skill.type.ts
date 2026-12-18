import type { ListSkillsResponse } from "../../api/team/list-skills";

export type SkillItem = ListSkillsResponse["items"][number];

export interface SkillFormValues {
  name: string;
  whenToUse: string;
  instructions: string;
  assignments: { agent: boolean; copilot: boolean };
  allowedTools: string[];
  enabled: boolean;
}

export interface SelectableToolOption {
  name: string;
  label: string;
  description: string;
  group: "builtin" | "connector";
  connectorName?: string;
}
