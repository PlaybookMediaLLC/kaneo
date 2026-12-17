import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills-public"][":workspace"]["track"].$post;
export type CreateTrackRequest = InferRequestType<typeof endpoint>;
export type CreateTrackResponse = InferResponseType<typeof endpoint, 200>;
export const createTrackKey = (input: CreateTrackRequest, viewer: Viewer) =>
  quillsKey(input.param.workspace, viewer, "help-center", "createTrack", input);
export async function createTrack(
  input: CreateTrackRequest,
): Promise<CreateTrackResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "record", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
