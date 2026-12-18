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
  client["quills"][":workspaceId"]["help-center"]["articles"].$get;
export type ListHelpCenterArticlesRequest = InferRequestType<typeof endpoint>;
export type ListHelpCenterArticlesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterArticlesKey = (
  input: ListHelpCenterArticlesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterArticles",
    input,
  );
export async function listHelpCenterArticles(
  input: ListHelpCenterArticlesRequest,
): Promise<ListHelpCenterArticlesResponse> {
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
export const listHelpCenterArticlesQuery = (
  input: ListHelpCenterArticlesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterArticlesResponse, PortalProblem>({
    queryKey: listHelpCenterArticlesKey(input, viewer),
    queryFn: () => listHelpCenterArticles(input),
  });
export const listHelpCenterArticlesInfiniteQuery = (
  input: ListHelpCenterArticlesRequest,
  viewer: Viewer,
) =>
  infiniteQueryOptions<
    ListHelpCenterArticlesResponse,
    PortalProblem,
    InfiniteData<ListHelpCenterArticlesResponse>,
    ReturnType<typeof listHelpCenterArticlesKey>,
    string | undefined
  >({
    queryKey: listHelpCenterArticlesKey(input, viewer),
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      listHelpCenterArticles({
        ...input,
        query: { ...input.query, cursor: pageParam },
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
