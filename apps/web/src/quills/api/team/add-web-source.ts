import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["web-sources"].$post;
export type AddWebSourceRequest = InferRequestType<typeof endpoint>;
export type AddWebSourceResponse = InferResponseType<typeof endpoint, 200>;
export const addWebSourceKey = (input: AddWebSourceRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "addWebSource", input);
export async function addWebSource(
  input: AddWebSourceRequest,
): Promise<AddWebSourceResponse> {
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
