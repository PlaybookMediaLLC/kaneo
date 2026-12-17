import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["snippets"].$get;
export type ListSnippetsRequest = InferRequestType<typeof endpoint>;
export type ListSnippetsResponse = InferResponseType<typeof endpoint, 200>;
export const listSnippetsKey = (input: ListSnippetsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listSnippets", input);
export async function listSnippets(
  input: ListSnippetsRequest,
): Promise<ListSnippetsResponse> {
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
export const listSnippetsQuery = (input: ListSnippetsRequest, viewer: Viewer) =>
  queryOptions<ListSnippetsResponse, PortalProblem>({
    queryKey: listSnippetsKey(input, viewer),
    queryFn: () => listSnippets(input),
  });
