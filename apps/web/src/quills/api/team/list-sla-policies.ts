import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["sla-policies"].$get;
export type ListSlaPoliciesRequest = InferRequestType<typeof endpoint>;
export type ListSlaPoliciesResponse = InferResponseType<typeof endpoint, 200>;
export const listSlaPoliciesKey = (
  input: ListSlaPoliciesRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listSlaPolicies", input);
export async function listSlaPolicies(
  input: ListSlaPoliciesRequest,
): Promise<ListSlaPoliciesResponse> {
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
export const listSlaPoliciesQuery = (
  input: ListSlaPoliciesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListSlaPoliciesResponse, PortalProblem>({
    queryKey: listSlaPoliciesKey(input, viewer),
    queryFn: () => listSlaPolicies(input),
  });
