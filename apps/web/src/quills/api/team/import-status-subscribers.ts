import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["subscribers"]["import"].$post;
export type ImportStatusSubscribersRequest = InferRequestType<typeof endpoint>;
export type ImportStatusSubscribersResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const importStatusSubscribersKey = (
  input: ImportStatusSubscribersRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "importStatusSubscribers",
    input,
  );
export async function importStatusSubscribers(
  input: ImportStatusSubscribersRequest,
): Promise<ImportStatusSubscribersResponse> {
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
