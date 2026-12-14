import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["components"]["order"].$put;
export type ReorderStatusComponentsRequest = InferRequestType<typeof endpoint>;
export type ReorderStatusComponentsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const reorderStatusComponentsKey = (
  input: ReorderStatusComponentsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "reorderStatusComponents",
    input,
  );
export async function reorderStatusComponents(
  input: ReorderStatusComponentsRequest,
): Promise<ReorderStatusComponentsResponse> {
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
