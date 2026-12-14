import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["sla-policies"][":slaPolicyId"].$patch;
export type UpdateSlaPolicyRequest = InferRequestType<typeof endpoint>;
export type UpdateSlaPolicyResponse = InferResponseType<typeof endpoint, 200>;
export const updateSlaPolicyKey = (
  input: UpdateSlaPolicyRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateSlaPolicy", input);
export async function updateSlaPolicy(
  input: UpdateSlaPolicyRequest,
): Promise<UpdateSlaPolicyResponse> {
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
