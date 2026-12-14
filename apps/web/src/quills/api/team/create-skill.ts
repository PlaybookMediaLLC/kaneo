import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["skills"].$post;
export type CreateSkillRequest = InferRequestType<typeof endpoint>;
export type CreateSkillResponse = InferResponseType<typeof endpoint, 200>;
export const createSkillKey = (input: CreateSkillRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "createSkill", input);
export async function createSkill(
  input: CreateSkillRequest,
): Promise<CreateSkillResponse> {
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
