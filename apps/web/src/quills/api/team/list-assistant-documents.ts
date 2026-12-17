import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["documents"].$get;
export type ListAssistantDocumentsRequest = InferRequestType<typeof endpoint>;
export type ListAssistantDocumentsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listAssistantDocumentsKey = (
  input: ListAssistantDocumentsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantDocuments",
    input,
  );
export async function listAssistantDocuments(
  input: ListAssistantDocumentsRequest,
): Promise<ListAssistantDocumentsResponse> {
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
export const listAssistantDocumentsQuery = (
  input: ListAssistantDocumentsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantDocumentsResponse, PortalProblem>({
    queryKey: listAssistantDocumentsKey(input, viewer),
    queryFn: () => listAssistantDocuments(input),
  });
