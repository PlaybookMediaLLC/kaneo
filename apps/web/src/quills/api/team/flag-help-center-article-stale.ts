import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "flag-stale"
  ].$post;
export type FlagHelpCenterArticleStaleRequest = InferRequestType<
  typeof endpoint
>;
export type FlagHelpCenterArticleStaleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const flagHelpCenterArticleStaleKey = (
  input: FlagHelpCenterArticleStaleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "flagHelpCenterArticleStale",
    input,
  );
export async function flagHelpCenterArticleStale(
  input: FlagHelpCenterArticleStaleRequest,
): Promise<FlagHelpCenterArticleStaleResponse> {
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
