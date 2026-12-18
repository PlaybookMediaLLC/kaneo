import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills-public"][":workspace"]["hc"]["script"].$get;
export type GetPublicHelpCenterScriptRequest = InferRequestType<
  typeof endpoint
>;
export type GetPublicHelpCenterScriptResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getPublicHelpCenterScriptKey = (
  input: GetPublicHelpCenterScriptRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspace,
    viewer,
    "help-center",
    "getPublicHelpCenterScript",
    input,
  );
export async function getPublicHelpCenterScript(
  input: GetPublicHelpCenterScriptRequest,
): Promise<GetPublicHelpCenterScriptResponse> {
  try {
    const response = await endpoint(input, {
      init: {
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      },
    });
    if (!response.ok) throw await toPortalProblem(response, "record", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const getPublicHelpCenterScriptQuery = (
  input: GetPublicHelpCenterScriptRequest,
  viewer: Viewer,
) =>
  queryOptions<GetPublicHelpCenterScriptResponse, PortalProblem>({
    queryKey: getPublicHelpCenterScriptKey(input, viewer),
    queryFn: () => getPublicHelpCenterScript(input),
  });
