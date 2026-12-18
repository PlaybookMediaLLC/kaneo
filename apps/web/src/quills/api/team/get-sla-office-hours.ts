import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["sla-policies"]["office-hours"].$get;
export type GetSlaOfficeHoursRequest = InferRequestType<typeof endpoint>;
export type GetSlaOfficeHoursResponse = InferResponseType<typeof endpoint, 200>;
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
export async function getSlaOfficeHours(
  input: GetSlaOfficeHoursRequest,
): Promise<GetSlaOfficeHoursResponse> {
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
export const getSlaOfficeHoursQuery = (
  input: GetSlaOfficeHoursRequest,
  viewer: Viewer,
) =>
  queryOptions<GetSlaOfficeHoursResponse, PortalProblem>({
    queryKey: getSlaOfficeHoursKey(input, viewer),
    queryFn: () => getSlaOfficeHours(input),
  });
