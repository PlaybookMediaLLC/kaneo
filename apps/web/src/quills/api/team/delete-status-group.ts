import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["groups"][":groupId"].$delete;
export type DeleteStatusGroupRequest = InferRequestType<typeof endpoint>;
export type DeleteStatusGroupResponse = InferResponseType<typeof endpoint, 200>;
export const deleteStatusGroupKey = (
  input: DeleteStatusGroupRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteStatusGroup",
    input,
  );
export async function deleteStatusGroup(
  input: DeleteStatusGroupRequest,
): Promise<DeleteStatusGroupResponse> {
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
