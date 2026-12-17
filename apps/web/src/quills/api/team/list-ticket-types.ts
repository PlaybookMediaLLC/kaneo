import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["ticket-types"].$get;
export type ListTicketTypesRequest = InferRequestType<typeof endpoint>;
export type ListTicketTypesResponse = InferResponseType<typeof endpoint, 200>;
export const listTicketTypesKey = (
  input: ListTicketTypesRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listTicketTypes", input);
export async function listTicketTypes(
  input: ListTicketTypesRequest,
): Promise<ListTicketTypesResponse> {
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
export const listTicketTypesQuery = (
  input: ListTicketTypesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListTicketTypesResponse, PortalProblem>({
    queryKey: listTicketTypesKey(input, viewer),
    queryFn: () => listTicketTypes(input),
  });
