import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"][":categoryId"]
    .$patch;
export type UpdateHelpCenterCategoryRequest = InferRequestType<typeof endpoint>;
export type UpdateHelpCenterCategoryResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateHelpCenterCategoryKey = (
  input: UpdateHelpCenterCategoryRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateHelpCenterCategory",
    input,
  );
export async function updateHelpCenterCategory(
  input: UpdateHelpCenterCategoryRequest,
): Promise<UpdateHelpCenterCategoryResponse> {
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
