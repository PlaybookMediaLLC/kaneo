import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["webhooks"][":webhookId"].$get;
export type GetWebhookRequest = InferRequestType<typeof endpoint>;
export type GetWebhookResponse = InferResponseType<typeof endpoint, 200>;
export const getWebhookKey = (input: GetWebhookRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getWebhook", input);
export async function getWebhook(
  input: GetWebhookRequest,
): Promise<GetWebhookResponse> {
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
export const getWebhookQuery = (input: GetWebhookRequest, viewer: Viewer) =>
  queryOptions<GetWebhookResponse, PortalProblem>({
    queryKey: getWebhookKey(input, viewer),
    queryFn: () => getWebhook(input),
  });
