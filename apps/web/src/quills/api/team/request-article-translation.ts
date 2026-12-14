import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "auto-translate"
  ].$post;
export type RequestArticleTranslationRequest = InferRequestType<
  typeof endpoint
>;
export type RequestArticleTranslationResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const requestArticleTranslationKey = (
  input: RequestArticleTranslationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "requestArticleTranslation",
    input,
  );
export async function requestArticleTranslation(
  input: RequestArticleTranslationRequest,
): Promise<RequestArticleTranslationResponse> {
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
