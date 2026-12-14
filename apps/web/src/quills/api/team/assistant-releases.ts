import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant.releases;
const itemBase = base[":releaseId"];

const listEndpoint = base.$get;
const createEndpoint = base.$post;
const getEndpoint = itemBase.$get;
const diffEndpoint = itemBase.diff.$get;
const evalEndpoint = itemBase.eval.$post;
const promoteEndpoint = itemBase.promote.$post;
const rollbackEndpoint = itemBase.rollback.$post;

export type ListAssistantReleasesRequest = InferRequestType<
  typeof listEndpoint
>;
export type ListAssistantReleasesResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type AssistantReleaseSummary =
  ListAssistantReleasesResponse["items"][number];
export type AssistantReleaseStatus = AssistantReleaseSummary["status"];

export type CreateAssistantReleaseRequest = InferRequestType<
  typeof createEndpoint
>;
export type CreateAssistantReleaseResponse = InferResponseType<
  typeof createEndpoint,
  200
>;

export type GetAssistantReleaseRequest = InferRequestType<typeof getEndpoint>;
export type GetAssistantReleaseResponse = InferResponseType<
  typeof getEndpoint,
  200
>;

export type DiffAssistantReleaseRequest = InferRequestType<typeof diffEndpoint>;
export type DiffAssistantReleaseResponse = InferResponseType<
  typeof diffEndpoint,
  200
>;

export type EvalAssistantReleaseRequest = InferRequestType<typeof evalEndpoint>;
export type EvalAssistantReleaseResponse = InferResponseType<
  typeof evalEndpoint,
  200
>;

export type PromoteAssistantReleaseRequest = InferRequestType<
  typeof promoteEndpoint
>;
export type PromoteAssistantReleaseResponse = InferResponseType<
  typeof promoteEndpoint,
  200
>;

export type RollbackAssistantReleaseRequest = InferRequestType<
  typeof rollbackEndpoint
>;
export type RollbackAssistantReleaseResponse = InferResponseType<
  typeof rollbackEndpoint,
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

export const listAssistantReleasesKey = (
  input: ListAssistantReleasesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantReleases",
    input,
  );

export const getAssistantReleaseKey = (
  input: GetAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getAssistantRelease",
    input,
  );

export const diffAssistantReleaseKey = (
  input: DiffAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "diffAssistantRelease",
    input,
  );

export const listAssistantReleases = (input: ListAssistantReleasesRequest) =>
  runRequest<ListAssistantReleasesResponse>(() => listEndpoint(input));

export const createAssistantRelease = (input: CreateAssistantReleaseRequest) =>
  runRequest<CreateAssistantReleaseResponse>(() => createEndpoint(input));

export const getAssistantRelease = (input: GetAssistantReleaseRequest) =>
  runRequest<GetAssistantReleaseResponse>(() => getEndpoint(input));

export const diffAssistantRelease = (input: DiffAssistantReleaseRequest) =>
  runRequest<DiffAssistantReleaseResponse>(() => diffEndpoint(input));

export const evalAssistantRelease = (input: EvalAssistantReleaseRequest) =>
  runRequest<EvalAssistantReleaseResponse>(() => evalEndpoint(input));

export const promoteAssistantRelease = (
  input: PromoteAssistantReleaseRequest,
) => runRequest<PromoteAssistantReleaseResponse>(() => promoteEndpoint(input));

export const rollbackAssistantRelease = (
  input: RollbackAssistantReleaseRequest,
) =>
  runRequest<RollbackAssistantReleaseResponse>(() => rollbackEndpoint(input));

export const listAssistantReleasesQuery = (
  input: ListAssistantReleasesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantReleasesResponse, PortalProblem>({
    queryKey: listAssistantReleasesKey(input, viewer),
    queryFn: () => listAssistantReleases(input),
  });

export const getAssistantReleaseQuery = (
  input: GetAssistantReleaseRequest,
  viewer: Viewer,
) =>
  queryOptions<GetAssistantReleaseResponse, PortalProblem>({
    queryKey: getAssistantReleaseKey(input, viewer),
    queryFn: () => getAssistantRelease(input),
  });

export const diffAssistantReleaseQuery = (
  input: DiffAssistantReleaseRequest,
  viewer: Viewer,
) =>
  queryOptions<DiffAssistantReleaseResponse, PortalProblem>({
    queryKey: diffAssistantReleaseKey(input, viewer),
    queryFn: () => diffAssistantRelease(input),
  });
