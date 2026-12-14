import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const listEndpoint = client.quills[":workspaceId"].assistant.skills.$get;
const createEndpoint = client.quills[":workspaceId"].assistant.skills.$post;
const updateEndpoint =
  client.quills[":workspaceId"].assistant.skills[":skillId"].$patch;
const deleteEndpoint =
  client.quills[":workspaceId"].assistant.skills[":skillId"].$delete;
const toolsEndpoint = client.quills[":workspaceId"].assistant.tools.$get;

export type ListSkillsRequest = InferRequestType<typeof listEndpoint>;
export type ListSkillsResponse = InferResponseType<typeof listEndpoint, 200>;
export type SkillItem = ListSkillsResponse["items"][number];
export type CreateSkillRequest = InferRequestType<typeof createEndpoint>;
export type CreateSkillResponse = InferResponseType<typeof createEndpoint, 200>;
export type UpdateSkillRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateSkillResponse = InferResponseType<typeof updateEndpoint, 200>;
export type DeleteSkillRequest = InferRequestType<typeof deleteEndpoint>;
export type DeleteSkillResponse = InferResponseType<typeof deleteEndpoint, 200>;
export type ListAssistantToolsRequest = InferRequestType<typeof toolsEndpoint>;
export type ListAssistantToolsResponse = InferResponseType<
  typeof toolsEndpoint,
  200
>;
export type AssistantToolItem = ListAssistantToolsResponse["items"][number];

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

export const listSkillsKey = (input: ListSkillsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listSkills", input);

export const listAssistantToolsKey = (
  input: ListAssistantToolsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantTools",
    input,
  );

export const listSkills = (input: ListSkillsRequest) =>
  runRequest<ListSkillsResponse>(() => listEndpoint(input));

export const createSkill = (input: CreateSkillRequest) =>
  runRequest<CreateSkillResponse>(() => createEndpoint(input));

export const updateSkill = (input: UpdateSkillRequest) =>
  runRequest<UpdateSkillResponse>(() => updateEndpoint(input));

export const deleteSkill = (input: DeleteSkillRequest) =>
  runRequest<DeleteSkillResponse>(() => deleteEndpoint(input));

export const listAssistantTools = (input: ListAssistantToolsRequest) =>
  runRequest<ListAssistantToolsResponse>(() => toolsEndpoint(input));

export const listSkillsQuery = (input: ListSkillsRequest, viewer: Viewer) =>
  queryOptions<ListSkillsResponse, PortalProblem>({
    queryKey: listSkillsKey(input, viewer),
    queryFn: () => listSkills(input),
  });

export const listAssistantToolsQuery = (
  input: ListAssistantToolsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantToolsResponse, PortalProblem>({
    queryKey: listAssistantToolsKey(input, viewer),
    queryFn: () => listAssistantTools(input),
  });
