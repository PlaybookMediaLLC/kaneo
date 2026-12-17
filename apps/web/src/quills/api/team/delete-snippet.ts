import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["snippets"][":snippetId"]
    .$delete;
export type DeleteSnippetRequest = InferRequestType<typeof endpoint>;
export type DeleteSnippetResponse = InferResponseType<typeof endpoint, 200>;
export const deleteSnippetKey = (input: DeleteSnippetRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "deleteSnippet", input);
export async function deleteSnippet(
  input: DeleteSnippetRequest,
): Promise<DeleteSnippetResponse> {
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
