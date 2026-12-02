import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["mailboxes"][":mailboxId"]["disconnect"]
    .$post;
export type DisconnectMailboxRequest = InferRequestType<typeof endpoint>;
export type DisconnectMailboxResponse = InferResponseType<typeof endpoint, 200>;
export const disconnectMailboxKey = (
  input: DisconnectMailboxRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "disconnectMailbox",
    input,
  );
export async function disconnectMailbox(
  input: DisconnectMailboxRequest,
): Promise<DisconnectMailboxResponse> {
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
