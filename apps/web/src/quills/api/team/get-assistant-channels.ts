import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["channels"].$get;
export type GetAssistantChannelsRequest = InferRequestType<typeof endpoint>;
export type GetAssistantChannelsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getAssistantChannelsKey = (
  input: GetAssistantChannelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getAssistantChannels",
    input,
  );
export async function getAssistantChannels(
  input: GetAssistantChannelsRequest,
): Promise<GetAssistantChannelsResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const getAssistantChannelsQuery = (
  input: GetAssistantChannelsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetAssistantChannelsResponse, PortalProblem>({
    queryKey: getAssistantChannelsKey(input, viewer),
    queryFn: () => getAssistantChannels(input),
  });
