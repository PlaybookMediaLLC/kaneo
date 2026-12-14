import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant["decline-topics"];
const listEndpoint = base.$get;
const createEndpoint = base.$post;
const updateEndpoint = base[":topicId"].$patch;
const deleteEndpoint = base[":topicId"].$delete;

export type ListDeclineTopicsRequest = InferRequestType<typeof listEndpoint>;
export type ListDeclineTopicsResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type DeclineTopicItem = ListDeclineTopicsResponse["items"][number];
export type CreateDeclineTopicRequest = InferRequestType<typeof createEndpoint>;
export type CreateDeclineTopicResponse = InferResponseType<
  typeof createEndpoint,
  200
>;
export type UpdateDeclineTopicRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateDeclineTopicResponse = InferResponseType<
  typeof updateEndpoint,
  200
>;
export type DeleteDeclineTopicRequest = InferRequestType<typeof deleteEndpoint>;
export type DeleteDeclineTopicResponse = InferResponseType<
  typeof deleteEndpoint,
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

export const listDeclineTopicsKey = (
  input: ListDeclineTopicsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listDeclineTopics",
    input,
  );

export const listDeclineTopics = (input: ListDeclineTopicsRequest) =>
  runRequest<ListDeclineTopicsResponse>(() => listEndpoint(input));

export const createDeclineTopic = (input: CreateDeclineTopicRequest) =>
  runRequest<CreateDeclineTopicResponse>(() => createEndpoint(input));

export const updateDeclineTopic = (input: UpdateDeclineTopicRequest) =>
  runRequest<UpdateDeclineTopicResponse>(() => updateEndpoint(input));

export const deleteDeclineTopic = (input: DeleteDeclineTopicRequest) =>
  runRequest<DeleteDeclineTopicResponse>(() => deleteEndpoint(input));

export const listDeclineTopicsQuery = (
  input: ListDeclineTopicsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListDeclineTopicsResponse, PortalProblem>({
    queryKey: listDeclineTopicsKey(input, viewer),
    queryFn: () => listDeclineTopics(input),
  });
