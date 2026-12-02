import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"]["shares"]
    .$get;
export type ListConversationSharesRequest = InferRequestType<typeof endpoint>;
export type ListConversationSharesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listConversationSharesKey = (
  input: ListConversationSharesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listConversationShares",
    input,
  );
export async function listConversationShares(
  input: ListConversationSharesRequest,
): Promise<ListConversationSharesResponse> {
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
export const listConversationSharesQuery = (
  input: ListConversationSharesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListConversationSharesResponse, PortalProblem>({
    queryKey: listConversationSharesKey(input, viewer),
    queryFn: () => listConversationShares(input),
  });
