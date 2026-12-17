import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["snippets"][":snippetId"]
    .$patch;
export type UpdateSnippetRequest = InferRequestType<typeof endpoint>;
export type UpdateSnippetResponse = InferResponseType<typeof endpoint, 200>;
export const updateSnippetKey = (input: UpdateSnippetRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateSnippet", input);
export async function updateSnippet(
  input: UpdateSnippetRequest,
): Promise<UpdateSnippetResponse> {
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
