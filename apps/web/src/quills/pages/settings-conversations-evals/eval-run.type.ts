import type { ListAssistantEvalRunsResponse } from "../../api/team/list-assistant-eval-runs";

export type EvalRunItem = ListAssistantEvalRunsResponse["items"][number];
export type EvalCaseDetailItem = EvalRunItem["details"][number];
export type EvalChannel =
  | "all"
  | "messenger"
  | "email"
  | "widget"
  | "voice"
  | "whatsapp"
  | "instagram"
  | "facebook_messenger"
  | "discord"
  | "sms";
