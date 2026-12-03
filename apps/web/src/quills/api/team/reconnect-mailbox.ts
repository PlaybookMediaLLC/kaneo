import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["mailboxes"][":mailboxId"]["reconnect"]
    .$post;
export type ReconnectMailboxRequest = InferRequestType<typeof endpoint>;
export type ReconnectMailboxResponse = InferResponseType<typeof endpoint, 200>;
export const reconnectMailboxKey = (
  input: ReconnectMailboxRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "reconnectMailbox", input);
export async function reconnectMailbox(
  input: ReconnectMailboxRequest,
): Promise<ReconnectMailboxResponse> {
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
