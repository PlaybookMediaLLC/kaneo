import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["groups"][":groupId"].$patch;
export type UpdateStatusGroupRequest = InferRequestType<typeof endpoint>;
export type UpdateStatusGroupResponse = InferResponseType<typeof endpoint, 200>;
export const updateStatusGroupKey = (
  input: UpdateStatusGroupRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateStatusGroup",
    input,
  );
export async function updateStatusGroup(
  input: UpdateStatusGroupRequest,
): Promise<UpdateStatusGroupResponse> {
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
