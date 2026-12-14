import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["channels"]["messaging"].$get;
export type ListMessagingChannelsRequest = InferRequestType<typeof endpoint>;
export type ListMessagingChannelsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listMessagingChannelsKey = (
  input: ListMessagingChannelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listMessagingChannels",
    input,
  );
export async function listMessagingChannels(
  input: ListMessagingChannelsRequest,
): Promise<ListMessagingChannelsResponse> {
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
export const listMessagingChannelsQuery = (
  input: ListMessagingChannelsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListMessagingChannelsResponse, PortalProblem>({
    queryKey: listMessagingChannelsKey(input, viewer),
    queryFn: () => listMessagingChannels(input),
  });
