import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["subscribers"].$get;
export type ListStatusSubscribersRequest = InferRequestType<typeof endpoint>;
export type ListStatusSubscribersResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listStatusSubscribersKey = (
  input: ListStatusSubscribersRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listStatusSubscribers",
    input,
  );
export async function listStatusSubscribers(
  input: ListStatusSubscribersRequest,
): Promise<ListStatusSubscribersResponse> {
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
export const listStatusSubscribersQuery = (
  input: ListStatusSubscribersRequest,
  viewer: Viewer,
) =>
  queryOptions<ListStatusSubscribersResponse, PortalProblem>({
    queryKey: listStatusSubscribersKey(input, viewer),
    queryFn: () => listStatusSubscribers(input),
  });
