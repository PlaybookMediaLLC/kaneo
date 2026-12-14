import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["groups"].$post;
export type CreateStatusGroupRequest = InferRequestType<typeof endpoint>;
export type CreateStatusGroupResponse = InferResponseType<typeof endpoint, 200>;
export const createStatusGroupKey = (
  input: CreateStatusGroupRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createStatusGroup",
    input,
  );
export async function createStatusGroup(
  input: CreateStatusGroupRequest,
): Promise<CreateStatusGroupResponse> {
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
