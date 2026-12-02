import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["mailboxes"]["offboarding"].$get;
export type ListOffboardingMailboxesRequest = InferRequestType<typeof endpoint>;
export type ListOffboardingMailboxesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listOffboardingMailboxesKey = (
  input: ListOffboardingMailboxesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listOffboardingMailboxes",
    input,
  );
export async function listOffboardingMailboxes(
  input: ListOffboardingMailboxesRequest,
): Promise<ListOffboardingMailboxesResponse> {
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
export const listOffboardingMailboxesQuery = (
  input: ListOffboardingMailboxesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListOffboardingMailboxesResponse, PortalProblem>({
    queryKey: listOffboardingMailboxesKey(input, viewer),
    queryFn: () => listOffboardingMailboxes(input),
  });
