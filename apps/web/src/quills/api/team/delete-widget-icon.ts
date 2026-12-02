import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["settings"]["widget"]["icon"].$delete;
export type DeleteWidgetIconRequest = InferRequestType<typeof endpoint>;
export type DeleteWidgetIconResponse = InferResponseType<typeof endpoint, 200>;
export const deleteWidgetIconKey = (
  input: DeleteWidgetIconRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "deleteWidgetIcon", input);
export async function deleteWidgetIcon(
  input: DeleteWidgetIconRequest,
): Promise<DeleteWidgetIconResponse> {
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
