import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

export {
  listSlaPolicyOptions,
  listSlaPolicyOptionsKey,
  listSlaPolicyOptionsQuery,
  type ListSlaPolicyOptionsRequest,
  type ListSlaPolicyOptionsResponse,
} from "./list-sla-policy-options";

const slaRoot = client["quills"][":workspaceId"]["sla-policies"];
const listEndpoint = slaRoot.$get;
const officeHoursEndpoint = slaRoot["office-hours"].$get;
const createEndpoint = slaRoot.$post;
const updateEndpoint = slaRoot[":slaPolicyId"].$patch;
const archiveEndpoint = slaRoot[":slaPolicyId"]["archive"].$post;
const restoreEndpoint = slaRoot[":slaPolicyId"]["restore"].$post;

export type ListSlaPoliciesRequest = InferRequestType<typeof listEndpoint>;
export type ListSlaPoliciesResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type GetSlaOfficeHoursRequest = InferRequestType<
  typeof officeHoursEndpoint
>;
export type GetSlaOfficeHoursResponse = InferResponseType<
  typeof officeHoursEndpoint,
  200
>;
export type CreateSlaPolicyRequest = InferRequestType<typeof createEndpoint>;
export type CreateSlaPolicyResponse = InferResponseType<
  typeof createEndpoint,
  200
>;
export type UpdateSlaPolicyRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateSlaPolicyResponse = InferResponseType<
  typeof updateEndpoint,
  200
>;
export type ArchiveSlaPolicyRequest = InferRequestType<typeof archiveEndpoint>;
export type ArchiveSlaPolicyResponse = InferResponseType<
  typeof archiveEndpoint,
  200
>;
export type RestoreSlaPolicyRequest = InferRequestType<typeof restoreEndpoint>;
export type RestoreSlaPolicyResponse = InferResponseType<
  typeof restoreEndpoint,
  200
>;

export type SlaPolicy = ListSlaPoliciesResponse["items"][number];

async function execute<T>(run: () => Promise<Response>): Promise<T> {
  try {
    const response = await run();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export const listSlaPoliciesKey = (
  input: ListSlaPoliciesRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listSlaPolicies", input);

export function listSlaPolicies(
  input: ListSlaPoliciesRequest,
): Promise<ListSlaPoliciesResponse> {
  return execute<ListSlaPoliciesResponse>(() => listEndpoint(input));
}

export const listSlaPoliciesQuery = (
  input: ListSlaPoliciesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListSlaPoliciesResponse, PortalProblem>({
    queryKey: listSlaPoliciesKey(input, viewer),
    queryFn: () => listSlaPolicies(input),
  });

export const getSlaOfficeHoursKey = (
  input: GetSlaOfficeHoursRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getSlaOfficeHours",
    input,
  );

export function getSlaOfficeHours(
  input: GetSlaOfficeHoursRequest,
): Promise<GetSlaOfficeHoursResponse> {
  return execute<GetSlaOfficeHoursResponse>(() => officeHoursEndpoint(input));
}

export const getSlaOfficeHoursQuery = (
  input: GetSlaOfficeHoursRequest,
  viewer: Viewer,
) =>
  queryOptions<GetSlaOfficeHoursResponse, PortalProblem>({
    queryKey: getSlaOfficeHoursKey(input, viewer),
    queryFn: () => getSlaOfficeHours(input),
  });

export function createSlaPolicy(
  input: CreateSlaPolicyRequest,
): Promise<CreateSlaPolicyResponse> {
  return execute<CreateSlaPolicyResponse>(() => createEndpoint(input));
}

export function updateSlaPolicy(
  input: UpdateSlaPolicyRequest,
): Promise<UpdateSlaPolicyResponse> {
  return execute<UpdateSlaPolicyResponse>(() => updateEndpoint(input));
}

export function archiveSlaPolicy(
  input: ArchiveSlaPolicyRequest,
): Promise<ArchiveSlaPolicyResponse> {
  return execute<ArchiveSlaPolicyResponse>(() => archiveEndpoint(input));
}

export function restoreSlaPolicy(
  input: RestoreSlaPolicyRequest,
): Promise<RestoreSlaPolicyResponse> {
  return execute<RestoreSlaPolicyResponse>(() => restoreEndpoint(input));
}
