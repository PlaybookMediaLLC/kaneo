import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant["pending-actions"];
const listEndpoint = base.$get;
const getEndpoint = base[":actionId"].$get;
const approveEndpoint = base[":actionId"].approve.$post;
const rejectEndpoint = base[":actionId"].reject.$post;
const decideEndpoint = base[":actionId"].decision.$post;

export type ListPendingActionsRequest = InferRequestType<typeof listEndpoint>;
export type ListPendingActionsResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type PendingActionItem = ListPendingActionsResponse["items"][number];
export type PendingActionStatus = PendingActionItem["status"];
export type GetPendingActionRequest = InferRequestType<typeof getEndpoint>;
export type GetPendingActionResponse = InferResponseType<
  typeof getEndpoint,
  200
>;
export type ApprovePendingActionRequest = InferRequestType<
  typeof approveEndpoint
>;
export type ApprovePendingActionResponse = InferResponseType<
  typeof approveEndpoint,
  200
>;
export type RejectPendingActionRequest = InferRequestType<
  typeof rejectEndpoint
>;
export type RejectPendingActionResponse = InferResponseType<
  typeof rejectEndpoint,
  200
>;
export type DecidePendingActionRequest = InferRequestType<
  typeof decideEndpoint
>;
export type DecidePendingActionResponse = InferResponseType<
  typeof decideEndpoint,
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

export const listPendingActionsKey = (
  input: ListPendingActionsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listPendingActions",
    input,
  );

export const getPendingActionKey = (
  input: GetPendingActionRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getPendingAction", input);

export const listPendingActions = (input: ListPendingActionsRequest) =>
  runRequest<ListPendingActionsResponse>(() => listEndpoint(input));

export const getPendingAction = (input: GetPendingActionRequest) =>
  runRequest<GetPendingActionResponse>(() => getEndpoint(input));

export const approvePendingAction = (input: ApprovePendingActionRequest) =>
  runRequest<ApprovePendingActionResponse>(() => approveEndpoint(input));

export const rejectPendingAction = (input: RejectPendingActionRequest) =>
  runRequest<RejectPendingActionResponse>(() => rejectEndpoint(input));

export const decidePendingAction = (input: DecidePendingActionRequest) =>
  runRequest<DecidePendingActionResponse>(() => decideEndpoint(input));

export const listPendingActionsQuery = (
  input: ListPendingActionsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListPendingActionsResponse, PortalProblem>({
    queryKey: listPendingActionsKey(input, viewer),
    queryFn: () => listPendingActions(input),
  });

export const getPendingActionQuery = (
  input: GetPendingActionRequest,
  viewer: Viewer,
) =>
  queryOptions<GetPendingActionResponse, PortalProblem>({
    queryKey: getPendingActionKey(input, viewer),
    queryFn: () => getPendingAction(input),
  });
