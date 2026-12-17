import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"]["bulk-delete"].$post;
export type BulkDeleteConversationsRequest = InferRequestType<typeof endpoint>;
export type BulkDeleteConversationsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const bulkDeleteConversationsKey = (
  input: BulkDeleteConversationsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "bulkDeleteConversations",
    input,
  );
export async function bulkDeleteConversations(
  input: BulkDeleteConversationsRequest,
): Promise<BulkDeleteConversationsResponse> {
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
