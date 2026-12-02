import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["projects"][":projectId"]["status-map"].$put;
export type PutProjectStatusMapRequest = InferRequestType<typeof endpoint>;
export type PutProjectStatusMapResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const putProjectStatusMapKey = (
  input: PutProjectStatusMapRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "putProjectStatusMap",
    input,
  );
export async function putProjectStatusMap(
  input: PutProjectStatusMapRequest,
): Promise<PutProjectStatusMapResponse> {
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
