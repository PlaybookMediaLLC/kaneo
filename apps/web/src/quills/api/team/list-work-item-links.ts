import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["work-item-links"].$get;
export type ListWorkItemLinksRequest = InferRequestType<typeof endpoint>;
export type ListWorkItemLinksResponse = InferResponseType<typeof endpoint, 200>;
export const listWorkItemLinksKey = (
  input: ListWorkItemLinksRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listWorkItemLinks",
    input,
  );
export async function listWorkItemLinks(
  input: ListWorkItemLinksRequest,
): Promise<ListWorkItemLinksResponse> {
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
export const listWorkItemLinksQuery = (
  input: ListWorkItemLinksRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkItemLinksResponse, PortalProblem>({
    queryKey: listWorkItemLinksKey(input, viewer),
    queryFn: () => listWorkItemLinks(input),
  });
