import { resolveApiBaseUrl } from "@kaneo/libs";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

export const ASSISTANT_CHANNELS = [
  "messenger",
  "email",
  "widget",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
] as const;

export type AssistantChannelKey = (typeof ASSISTANT_CHANNELS)[number];
export type AssistantChannel = AssistantChannelKey;
export type AssistantChannelMode = "off" | "draft" | "auto";

export interface AssistantChannelConfig {
  channel: AssistantChannelKey;
  mode: AssistantChannelMode;
  confidenceThreshold: number;
}

export interface ListAssistantChannelsRequest {
  param: { workspaceId: string };
}

export interface ListAssistantChannelsResponse {
  channels: AssistantChannelConfig[];
}

export interface UpdateAssistantChannelModeRequest {
  param: { workspaceId: string };
  json: {
    channel: AssistantChannelKey;
    mode: AssistantChannelMode;
    confidenceThreshold?: number;
  };
}

export type UpdateAssistantChannelModeResponse = AssistantChannelConfig;

export const listAssistantChannelsKey = (
  input: ListAssistantChannelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantChannels",
    input,
  );

export async function listAssistantChannels(
  input: ListAssistantChannelsRequest,
): Promise<ListAssistantChannelsResponse> {
  const apiBase = resolveApiBaseUrl(import.meta.env.VITE_API_URL);
  const url = `${apiBase}/quills/${encodeURIComponent(input.param.workspaceId)}/assistant/channels`;
  try {
    const response = await fetch(url, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as ListAssistantChannelsResponse;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export async function updateAssistantChannelMode(
  input: UpdateAssistantChannelModeRequest,
): Promise<UpdateAssistantChannelModeResponse> {
  const apiBase = resolveApiBaseUrl(import.meta.env.VITE_API_URL);
  const url = `${apiBase}/quills/${encodeURIComponent(input.param.workspaceId)}/assistant/channels`;
  try {
    const response = await fetch(url, {
      method: "PATCH",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input.json),
    });
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as UpdateAssistantChannelModeResponse;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export const listAssistantChannelsQuery = (
  input: ListAssistantChannelsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantChannelsResponse, PortalProblem>({
    queryKey: listAssistantChannelsKey(input, viewer),
    queryFn: () => listAssistantChannels(input),
  });
