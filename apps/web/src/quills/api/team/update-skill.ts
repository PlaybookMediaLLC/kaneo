import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["skills"][":skillId"].$patch;
export type UpdateSkillRequest = InferRequestType<typeof endpoint>;
export type UpdateSkillResponse = InferResponseType<typeof endpoint, 200>;
export const updateSkillKey = (input: UpdateSkillRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateSkill", input);
export async function updateSkill(
  input: UpdateSkillRequest,
): Promise<UpdateSkillResponse> {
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
