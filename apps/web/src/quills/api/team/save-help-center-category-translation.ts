import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"][":categoryId"][
    "translations"
  ].$put;
export type SaveHelpCenterCategoryTranslationRequest = InferRequestType<
  typeof endpoint
>;
export type SaveHelpCenterCategoryTranslationResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const saveHelpCenterCategoryTranslationKey = (
  input: SaveHelpCenterCategoryTranslationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "saveHelpCenterCategoryTranslation",
    input,
  );
export async function saveHelpCenterCategoryTranslation(
  input: SaveHelpCenterCategoryTranslationRequest,
): Promise<SaveHelpCenterCategoryTranslationResponse> {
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
