import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"]["bulk"].$post;
export type BulkUpdateConversationsRequest = InferRequestType<typeof endpoint>;
export type BulkUpdateConversationsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const bulkUpdateConversationsKey = (
  input: BulkUpdateConversationsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "bulkUpdateConversations",
    input,
  );
export async function bulkUpdateConversations(
  input: BulkUpdateConversationsRequest,
): Promise<BulkUpdateConversationsResponse> {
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
