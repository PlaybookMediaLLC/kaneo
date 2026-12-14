import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant.operator;
const overviewEndpoint = base.overview.$get;
const listThreadsEndpoint = base.threads.$get;
const createThreadEndpoint = base.threads.$post;
const getThreadEndpoint = base.threads[":threadId"].$get;
const postMessageEndpoint = base.threads[":threadId"].messages.$post;
const listProposalsEndpoint = base.proposals.$get;
const createProposalEndpoint = base.proposals.$post;
const applyProposalEndpoint = base.proposals[":proposalId"].apply.$post;
const rejectProposalEndpoint = base.proposals[":proposalId"].reject.$post;

export type GetOperatorOverviewRequest = InferRequestType<
  typeof overviewEndpoint
>;
export type OperatorOverviewResponse = InferResponseType<
  typeof overviewEndpoint,
  200
>;
export type OperatorSpikeItem = OperatorOverviewResponse["spikes"][number];
export type OperatorPriorityItem =
  OperatorOverviewResponse["priorities"][number];

export type ListOperatorThreadsRequest = InferRequestType<
  typeof listThreadsEndpoint
>;
export type ListOperatorThreadsResponse = InferResponseType<
  typeof listThreadsEndpoint,
  200
>;
export type OperatorThreadItem = ListOperatorThreadsResponse["items"][number];

export type CreateOperatorThreadRequest = InferRequestType<
  typeof createThreadEndpoint
>;
export type CreateOperatorThreadResponse = InferResponseType<
  typeof createThreadEndpoint,
  200
>;

export type GetOperatorThreadRequest = InferRequestType<
  typeof getThreadEndpoint
>;
export type GetOperatorThreadResponse = InferResponseType<
  typeof getThreadEndpoint,
  200
>;
export type OperatorMessageItem = GetOperatorThreadResponse["messages"][number];

export type PostOperatorMessageRequest = InferRequestType<
  typeof postMessageEndpoint
>;
export type PostOperatorMessageResponse = InferResponseType<
  typeof postMessageEndpoint,
  200
>;
export type OperatorSuggestedProposal = NonNullable<
  PostOperatorMessageResponse["suggestedProposal"]
>;

export type ListOperatorProposalsRequest = InferRequestType<
  typeof listProposalsEndpoint
>;
export type ListOperatorProposalsResponse = InferResponseType<
  typeof listProposalsEndpoint,
  200
>;
export type OperatorProposalItem =
  ListOperatorProposalsResponse["items"][number];
export type OperatorProposalStatus = OperatorProposalItem["status"];
export type OperatorProposalTarget = OperatorProposalItem["targetType"];
export type OperatorProposalAction = OperatorProposalItem["action"];
export type OperatorProposalDiffEntry =
  OperatorProposalItem["diff"]["entries"][number];

export type CreateOperatorProposalRequest = InferRequestType<
  typeof createProposalEndpoint
>;
export type CreateOperatorProposalResponse = InferResponseType<
  typeof createProposalEndpoint,
  200
>;

export type ApplyOperatorProposalRequest = InferRequestType<
  typeof applyProposalEndpoint
>;
export type ApplyOperatorProposalResponse = InferResponseType<
  typeof applyProposalEndpoint,
  200
>;

export type RejectOperatorProposalRequest = InferRequestType<
  typeof rejectProposalEndpoint
>;
export type RejectOperatorProposalResponse = InferResponseType<
  typeof rejectProposalEndpoint,
  200
>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export const getOperatorOverviewKey = (
  input: GetOperatorOverviewRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getOperatorOverview",
    input,
  );

export const listOperatorThreadsKey = (
  input: ListOperatorThreadsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listOperatorThreads",
    input,
  );

export const getOperatorThreadKey = (
  input: GetOperatorThreadRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getOperatorThread",
    input,
  );

export const listOperatorProposalsKey = (
  input: ListOperatorProposalsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listOperatorProposals",
    input,
  );

export const getOperatorOverview = (input: GetOperatorOverviewRequest) =>
  runRequest<OperatorOverviewResponse>(() => overviewEndpoint(input));

export const listOperatorThreads = (input: ListOperatorThreadsRequest) =>
  runRequest<ListOperatorThreadsResponse>(() => listThreadsEndpoint(input));

export const createOperatorThread = (input: CreateOperatorThreadRequest) =>
  runRequest<CreateOperatorThreadResponse>(() => createThreadEndpoint(input));

export const getOperatorThread = (input: GetOperatorThreadRequest) =>
  runRequest<GetOperatorThreadResponse>(() => getThreadEndpoint(input));

export const postOperatorMessage = (input: PostOperatorMessageRequest) =>
  runRequest<PostOperatorMessageResponse>(() => postMessageEndpoint(input));

export const listOperatorProposals = (input: ListOperatorProposalsRequest) =>
  runRequest<ListOperatorProposalsResponse>(() => listProposalsEndpoint(input));

export const createOperatorProposal = (input: CreateOperatorProposalRequest) =>
  runRequest<CreateOperatorProposalResponse>(() =>
    createProposalEndpoint(input),
  );

export const applyOperatorProposal = (input: ApplyOperatorProposalRequest) =>
  runRequest<ApplyOperatorProposalResponse>(() => applyProposalEndpoint(input));

export const rejectOperatorProposal = (input: RejectOperatorProposalRequest) =>
  runRequest<RejectOperatorProposalResponse>(() =>
    rejectProposalEndpoint(input),
  );

export const getOperatorOverviewQuery = (
  input: GetOperatorOverviewRequest,
  viewer: Viewer,
) =>
  queryOptions<OperatorOverviewResponse, PortalProblem>({
    queryKey: getOperatorOverviewKey(input, viewer),
    queryFn: () => getOperatorOverview(input),
  });

export const listOperatorThreadsQuery = (
  input: ListOperatorThreadsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListOperatorThreadsResponse, PortalProblem>({
    queryKey: listOperatorThreadsKey(input, viewer),
    queryFn: () => listOperatorThreads(input),
  });

export const getOperatorThreadQuery = (
  input: GetOperatorThreadRequest,
  viewer: Viewer,
) =>
  queryOptions<GetOperatorThreadResponse, PortalProblem>({
    queryKey: getOperatorThreadKey(input, viewer),
    queryFn: () => getOperatorThread(input),
  });

export const listOperatorProposalsQuery = (
  input: ListOperatorProposalsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListOperatorProposalsResponse, PortalProblem>({
    queryKey: listOperatorProposalsKey(input, viewer),
    queryFn: () => listOperatorProposals(input),
  });
