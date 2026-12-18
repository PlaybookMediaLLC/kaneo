import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"].$post;
export type CreateHelpCenterCategoryRequest = InferRequestType<typeof endpoint>;
export type CreateHelpCenterCategoryResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createHelpCenterCategoryKey = (
  input: CreateHelpCenterCategoryRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createHelpCenterCategory",
    input,
  );
export async function createHelpCenterCategory(
  input: CreateHelpCenterCategoryRequest,
): Promise<CreateHelpCenterCategoryResponse> {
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
