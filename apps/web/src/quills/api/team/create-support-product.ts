import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["settings"]["products"].$post;
export type CreateSupportProductRequest = InferRequestType<typeof endpoint>;
export type CreateSupportProductResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createSupportProductKey = (
  input: CreateSupportProductRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createSupportProduct",
    input,
  );
export async function createSupportProduct(
  input: CreateSupportProductRequest,
): Promise<CreateSupportProductResponse> {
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
