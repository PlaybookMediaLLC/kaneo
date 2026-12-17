import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["snippets"].$post;
export type CreateSnippetRequest = InferRequestType<typeof endpoint>;
export type CreateSnippetResponse = InferResponseType<typeof endpoint, 200>;
export const createSnippetKey = (input: CreateSnippetRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "createSnippet", input);
export async function createSnippet(
  input: CreateSnippetRequest,
): Promise<CreateSnippetResponse> {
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
