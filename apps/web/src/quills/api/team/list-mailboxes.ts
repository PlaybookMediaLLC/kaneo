import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["mailboxes"].$get;
export type ListMailboxesRequest = InferRequestType<typeof endpoint>;
export type ListMailboxesResponse = InferResponseType<typeof endpoint, 200>;
export const listMailboxesKey = (input: ListMailboxesRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listMailboxes", input);
export async function listMailboxes(
  input: ListMailboxesRequest,
): Promise<ListMailboxesResponse> {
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
export const listMailboxesQuery = (
  input: ListMailboxesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListMailboxesResponse, PortalProblem>({
    queryKey: listMailboxesKey(input, viewer),
    queryFn: () => listMailboxes(input),
  });
