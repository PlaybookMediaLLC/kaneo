import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["web-sources"][":webSourceId"][
    "refresh"
  ].$post;
export type RefreshWebSourceRequest = InferRequestType<typeof endpoint>;
export type RefreshWebSourceResponse = InferResponseType<typeof endpoint, 200>;
export const refreshWebSourceKey = (
  input: RefreshWebSourceRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "refreshWebSource", input);
export async function refreshWebSource(
  input: RefreshWebSourceRequest,
): Promise<RefreshWebSourceResponse> {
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
