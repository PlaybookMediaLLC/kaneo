import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["messaging"][":channel"].$delete;
export type DeleteMessagingChannelRequest = InferRequestType<typeof endpoint>;
export type DeleteMessagingChannelResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteMessagingChannelKey = (
  input: DeleteMessagingChannelRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteMessagingChannel",
    input,
  );
export async function deleteMessagingChannel(
  input: DeleteMessagingChannelRequest,
): Promise<DeleteMessagingChannelResponse> {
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
