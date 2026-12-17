import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["embeddings"]["backfill"].$post;
export type RequestEmbeddingBackfillRequest = InferRequestType<typeof endpoint>;
export type RequestEmbeddingBackfillResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const requestEmbeddingBackfillKey = (
  input: RequestEmbeddingBackfillRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "requestEmbeddingBackfill",
    input,
  );
export async function requestEmbeddingBackfill(
  input: RequestEmbeddingBackfillRequest,
): Promise<RequestEmbeddingBackfillResponse> {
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
