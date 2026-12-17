import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["web-sources"][":webSourceId"]
    .$delete;
export type DeleteWebSourceRequest = InferRequestType<typeof endpoint>;
export type DeleteWebSourceResponse = InferResponseType<typeof endpoint, 200>;
export const deleteWebSourceKey = (
  input: DeleteWebSourceRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "deleteWebSource", input);
export async function deleteWebSource(
  input: DeleteWebSourceRequest,
): Promise<DeleteWebSourceResponse> {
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
