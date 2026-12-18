import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["documents"][":documentId"]
    .$delete;
export type DeleteAssistantDocumentRequest = InferRequestType<typeof endpoint>;
export type DeleteAssistantDocumentResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteAssistantDocumentKey = (
  input: DeleteAssistantDocumentRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteAssistantDocument",
    input,
  );
export async function deleteAssistantDocument(
  input: DeleteAssistantDocumentRequest,
): Promise<DeleteAssistantDocumentResponse> {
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
