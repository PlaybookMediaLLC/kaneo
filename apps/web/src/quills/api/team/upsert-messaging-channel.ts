import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["messaging"][":channel"].$put;
export type UpsertMessagingChannelRequest = InferRequestType<typeof endpoint>;
export type UpsertMessagingChannelResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const upsertMessagingChannelKey = (
  input: UpsertMessagingChannelRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "upsertMessagingChannel",
    input,
  );
export async function upsertMessagingChannel(
  input: UpsertMessagingChannelRequest,
): Promise<UpsertMessagingChannelResponse> {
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
