import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"][":categoryId"]
    .$delete;
export type DeleteHelpCenterCategoryRequest = InferRequestType<typeof endpoint>;
export type DeleteHelpCenterCategoryResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteHelpCenterCategoryKey = (
  input: DeleteHelpCenterCategoryRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteHelpCenterCategory",
    input,
  );
export async function deleteHelpCenterCategory(
  input: DeleteHelpCenterCategoryRequest,
): Promise<DeleteHelpCenterCategoryResponse> {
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
