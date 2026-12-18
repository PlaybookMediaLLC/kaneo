import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["components"][":componentId"]
    .$patch;
export type UpdateStatusComponentRequest = InferRequestType<typeof endpoint>;
export type UpdateStatusComponentResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateStatusComponentKey = (
  input: UpdateStatusComponentRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateStatusComponent",
    input,
  );
export async function updateStatusComponent(
  input: UpdateStatusComponentRequest,
): Promise<UpdateStatusComponentResponse> {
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
