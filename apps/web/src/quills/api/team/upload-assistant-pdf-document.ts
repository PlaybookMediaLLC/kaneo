import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["documents"]["pdf"].$post;
export type UploadAssistantPdfDocumentRequest = InferRequestType<
  typeof endpoint
>;
export type UploadAssistantPdfDocumentResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const uploadAssistantPdfDocumentKey = (
  input: UploadAssistantPdfDocumentRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "uploadAssistantPdfDocument",
    input,
  );
export async function uploadAssistantPdfDocument(
  input: UploadAssistantPdfDocumentRequest,
): Promise<UploadAssistantPdfDocumentResponse> {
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
