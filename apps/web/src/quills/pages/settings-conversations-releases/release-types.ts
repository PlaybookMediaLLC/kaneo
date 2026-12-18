import type { DiffAssistantReleaseResponse } from "../../api/team/diff-assistant-release";
import type { GetAssistantReleaseResponse } from "../../api/team/get-assistant-release";
import type { ListAssistantReleasesResponse } from "../../api/team/list-assistant-releases";
import type { RunAssistantReleaseEvalResponse } from "../../api/team/run-assistant-release-eval";

export type AssistantReleaseSummary =
  ListAssistantReleasesResponse["items"][number];
export type AssistantReleaseStatus = AssistantReleaseSummary["status"];
export type {
  DiffAssistantReleaseResponse,
  GetAssistantReleaseResponse,
  ListAssistantReleasesResponse,
  RunAssistantReleaseEvalResponse,
};

export interface CreateReleaseValues {
  name: string;
  notes: string | null;
}
