import type { InferRequestType, InferResponseType } from "hono/client";
import {
  infiniteQueryOptions,
  queryOptions,
  type InfiniteData,
} from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["support"]["reporting"]["csat"]["responses"]
    .$get;
export type ListCsatResponsesRequest = InferRequestType<typeof endpoint>;
export type ListCsatResponsesResponse = InferResponseType<typeof endpoint, 200>;
export const listCsatResponsesKey = (
  input: ListCsatResponsesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listCsatResponses",
    input,
  );
export async function listCsatResponses(
  input: ListCsatResponsesRequest,
): Promise<ListCsatResponsesResponse> {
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
export const listCsatResponsesQuery = (
  input: ListCsatResponsesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListCsatResponsesResponse, PortalProblem>({
    queryKey: listCsatResponsesKey(input, viewer),
    queryFn: () => listCsatResponses(input),
  });
export const listCsatResponsesInfiniteQuery = (
  input: ListCsatResponsesRequest,
  viewer: Viewer,
) =>
  infiniteQueryOptions<
    ListCsatResponsesResponse,
    PortalProblem,
    InfiniteData<ListCsatResponsesResponse>,
    ReturnType<typeof listCsatResponsesKey>,
    string | undefined
  >({
    queryKey: listCsatResponsesKey(input, viewer),
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      listCsatResponses({
        ...input,
        query: { ...input.query, cursor: pageParam },
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
