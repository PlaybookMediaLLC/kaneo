import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"]["drafts"]
    .$get;
export type GetConversationDraftRequest = InferRequestType<typeof endpoint>;
export type GetConversationDraftResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getConversationDraftKey = (
  input: GetConversationDraftRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getConversationDraft",
    input,
  );
export async function getConversationDraft(
  input: GetConversationDraftRequest,
): Promise<GetConversationDraftResponse> {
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
export const getConversationDraftQuery = (
  input: GetConversationDraftRequest,
  viewer: Viewer,
) =>
  queryOptions<GetConversationDraftResponse, PortalProblem>({
    queryKey: getConversationDraftKey(input, viewer),
    queryFn: () => getConversationDraft(input),
  });
