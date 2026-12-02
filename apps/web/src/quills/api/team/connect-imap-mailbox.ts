import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["mailboxes"]["imap"].$post;
export type ConnectImapMailboxRequest = InferRequestType<typeof endpoint>;
export type ConnectImapMailboxResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const connectImapMailboxKey = (
  input: ConnectImapMailboxRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "connectImapMailbox",
    input,
  );
export async function connectImapMailbox(
  input: ConnectImapMailboxRequest,
): Promise<ConnectImapMailboxResponse> {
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
