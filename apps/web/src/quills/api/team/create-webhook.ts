import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["webhooks"].$post;
export type CreateWebhookRequest = InferRequestType<typeof endpoint>;
export type CreateWebhookResponse = InferResponseType<typeof endpoint, 200>;
export const createWebhookKey = (input: CreateWebhookRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "createWebhook", input);
export async function createWebhook(
  input: CreateWebhookRequest,
): Promise<CreateWebhookResponse> {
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
