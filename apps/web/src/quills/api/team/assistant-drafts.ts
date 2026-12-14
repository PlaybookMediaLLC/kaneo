import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const listEndpoint =
  client.quills[":workspaceId"].conversations[":conversationId"][
    "assistant-drafts"
  ].$get;
const approveEndpoint =
  client.quills[":workspaceId"]["assistant-drafts"][":draftId"].approve.$post;
const dismissEndpoint =
  client.quills[":workspaceId"]["assistant-drafts"][":draftId"].dismiss.$post;

export type ListAssistantDraftsRequest = InferRequestType<typeof listEndpoint>;
export type ListAssistantDraftsResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type AssistantDraftItem = ListAssistantDraftsResponse["items"][number];
export type ApproveAssistantDraftRequest = InferRequestType<
  typeof approveEndpoint
>;
export type ApproveAssistantDraftResponse = InferResponseType<
  typeof approveEndpoint,
  200
>;
export type DismissAssistantDraftRequest = InferRequestType<
  typeof dismissEndpoint
>;
export type DismissAssistantDraftResponse = InferResponseType<
  typeof dismissEndpoint,
  200
>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}

export const listAssistantDraftsKey = (
  input: ListAssistantDraftsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantDrafts",
    input,
  );

export const listAssistantDrafts = (input: ListAssistantDraftsRequest) =>
  runRequest<ListAssistantDraftsResponse>(() => listEndpoint(input));

export const approveAssistantDraft = (input: ApproveAssistantDraftRequest) =>
  runRequest<ApproveAssistantDraftResponse>(() => approveEndpoint(input));

export const dismissAssistantDraft = (input: DismissAssistantDraftRequest) =>
  runRequest<DismissAssistantDraftResponse>(() => dismissEndpoint(input));

export const listAssistantDraftsQuery = (
  input: ListAssistantDraftsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantDraftsResponse, PortalProblem>({
    queryKey: listAssistantDraftsKey(input, viewer),
    queryFn: () => listAssistantDrafts(input),
  });
