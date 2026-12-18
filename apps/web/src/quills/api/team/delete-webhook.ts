import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["webhooks"][":webhookId"].$delete;
export type DeleteWebhookRequest = InferRequestType<typeof endpoint>;
export type DeleteWebhookResponse = InferResponseType<typeof endpoint, 200>;
export const deleteWebhookKey = (input: DeleteWebhookRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "deleteWebhook", input);
export async function deleteWebhook(
  input: DeleteWebhookRequest,
): Promise<DeleteWebhookResponse> {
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
