import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const automationRoot = client["quills"][":workspaceId"]["automation"];
const workflowsRoot = automationRoot["workflows"];
const workflowItem = workflowsRoot[":workflowId"];

const listEndpoint = workflowsRoot.$get;
const getEndpoint = workflowItem.$get;
const createEndpoint = workflowsRoot.$post;
const updateEndpoint = workflowItem.$patch;
const deleteEndpoint = workflowItem.$delete;
const reorderEndpoint = workflowsRoot["order"].$put;
const publishEndpoint = workflowItem["publish"].$post;
const pauseEndpoint = workflowItem["pause"].$post;
const versionsEndpoint = workflowItem["versions"].$get;
const restoreEndpoint = workflowItem["versions"][":versionId"]["restore"].$post;
const previewEndpoint = workflowItem["preview"].$get;
const runsEndpoint = workflowItem["runs"].$get;
const runEventsEndpoint = automationRoot["runs"][":runId"]["events"].$get;
const effectivenessEndpoint = automationRoot["effectiveness"].$get;

export type ListWorkflowsRequest = InferRequestType<typeof listEndpoint>;
export type ListWorkflowsResponse = InferResponseType<typeof listEndpoint, 200>;
export type GetWorkflowRequest = InferRequestType<typeof getEndpoint>;
export type GetWorkflowResponse = InferResponseType<typeof getEndpoint, 200>;
export type CreateWorkflowRequest = InferRequestType<typeof createEndpoint>;
export type CreateWorkflowResponse = InferResponseType<
  typeof createEndpoint,
  200
>;
export type UpdateWorkflowRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateWorkflowResponse = InferResponseType<
  typeof updateEndpoint,
  200
>;
export type DeleteWorkflowRequest = InferRequestType<typeof deleteEndpoint>;
export type DeleteWorkflowResponse = InferResponseType<
  typeof deleteEndpoint,
  200
>;
export type ReorderWorkflowsRequest = InferRequestType<typeof reorderEndpoint>;
export type ReorderWorkflowsResponse = InferResponseType<
  typeof reorderEndpoint,
  200
>;
export type PublishWorkflowRequest = InferRequestType<typeof publishEndpoint>;
export type PublishWorkflowResponse = InferResponseType<
  typeof publishEndpoint,
  200
>;
export type PauseWorkflowRequest = InferRequestType<typeof pauseEndpoint>;
export type PauseWorkflowResponse = InferResponseType<
  typeof pauseEndpoint,
  200
>;
export type ListWorkflowVersionsRequest = InferRequestType<
  typeof versionsEndpoint
>;
export type ListWorkflowVersionsResponse = InferResponseType<
  typeof versionsEndpoint,
  200
>;
export type RestoreWorkflowVersionRequest = InferRequestType<
  typeof restoreEndpoint
>;
export type RestoreWorkflowVersionResponse = InferResponseType<
  typeof restoreEndpoint,
  200
>;
export type PreviewWorkflowRequest = InferRequestType<typeof previewEndpoint>;
export type PreviewWorkflowResponse = InferResponseType<
  typeof previewEndpoint,
  200
>;
export type ListWorkflowRunsRequest = InferRequestType<typeof runsEndpoint>;
export type ListWorkflowRunsResponse = InferResponseType<
  typeof runsEndpoint,
  200
>;
export type ListWorkflowRunEventsRequest = InferRequestType<
  typeof runEventsEndpoint
>;
export type ListWorkflowRunEventsResponse = InferResponseType<
  typeof runEventsEndpoint,
  200
>;
export type GetWorkflowEffectivenessRequest = InferRequestType<
  typeof effectivenessEndpoint
>;
export type GetWorkflowEffectivenessResponse = InferResponseType<
  typeof effectivenessEndpoint,
  200
>;

export type AutomationWorkflow = ListWorkflowsResponse["workflows"][number];
export type WorkflowGraphInput = NonNullable<
  CreateWorkflowRequest["json"]["graph"]
>;
export type WorkflowNodeInput = WorkflowGraphInput["nodes"][number];
export type WorkflowEdgeInput = WorkflowGraphInput["edges"][number];
export type WorkflowTriggerType = CreateWorkflowRequest["json"]["triggerType"];
export type WorkflowVersion = ListWorkflowVersionsResponse["versions"][number];
export type WorkflowRun = ListWorkflowRunsResponse["runs"][number];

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

export const listWorkflows = (input: ListWorkflowsRequest) =>
  execute<ListWorkflowsResponse>(() => listEndpoint(input));
export const getWorkflow = (input: GetWorkflowRequest) =>
  execute<GetWorkflowResponse>(() => getEndpoint(input));
export const createWorkflow = (input: CreateWorkflowRequest) =>
  execute<CreateWorkflowResponse>(() => createEndpoint(input));
export const updateWorkflow = (input: UpdateWorkflowRequest) =>
  execute<UpdateWorkflowResponse>(() => updateEndpoint(input));
export const deleteWorkflow = (input: DeleteWorkflowRequest) =>
  execute<DeleteWorkflowResponse>(() => deleteEndpoint(input));
export const reorderWorkflows = (input: ReorderWorkflowsRequest) =>
  execute<ReorderWorkflowsResponse>(() => reorderEndpoint(input));
export const publishWorkflow = (input: PublishWorkflowRequest) =>
  execute<PublishWorkflowResponse>(() => publishEndpoint(input));
export const pauseWorkflow = (input: PauseWorkflowRequest) =>
  execute<PauseWorkflowResponse>(() => pauseEndpoint(input));
export const listWorkflowVersions = (input: ListWorkflowVersionsRequest) =>
  execute<ListWorkflowVersionsResponse>(() => versionsEndpoint(input));
export const restoreWorkflowVersion = (input: RestoreWorkflowVersionRequest) =>
  execute<RestoreWorkflowVersionResponse>(() => restoreEndpoint(input));
export const previewWorkflow = (input: PreviewWorkflowRequest) =>
  execute<PreviewWorkflowResponse>(() => previewEndpoint(input));
export const listWorkflowRuns = (input: ListWorkflowRunsRequest) =>
  execute<ListWorkflowRunsResponse>(() => runsEndpoint(input));
export const listWorkflowRunEvents = (input: ListWorkflowRunEventsRequest) =>
  execute<ListWorkflowRunEventsResponse>(() => runEventsEndpoint(input));
export const getWorkflowEffectiveness = (
  input: GetWorkflowEffectivenessRequest,
) =>
  execute<GetWorkflowEffectivenessResponse>(() => effectivenessEndpoint(input));

export const listWorkflowsQuery = (
  input: ListWorkflowsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowsResponse, PortalProblem>({
    queryKey: quillsKey(
      input.param.workspaceId,
      viewer,
      "team",
      "listWorkflows",
      input,
    ),
    queryFn: () => listWorkflows(input),
  });

export const getWorkflowQuery = (input: GetWorkflowRequest, viewer: Viewer) =>
  queryOptions<GetWorkflowResponse, PortalProblem>({
    queryKey: quillsKey(
      input.param.workspaceId,
      viewer,
      "team",
      "getWorkflow",
      input,
    ),
    queryFn: () => getWorkflow(input),
  });

export const listWorkflowVersionsQuery = (
  input: ListWorkflowVersionsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowVersionsResponse, PortalProblem>({
    queryKey: quillsKey(
      input.param.workspaceId,
      viewer,
      "team",
      "listWorkflowVersions",
      input,
    ),
    queryFn: () => listWorkflowVersions(input),
  });

export const listWorkflowRunsQuery = (
  input: ListWorkflowRunsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowRunsResponse, PortalProblem>({
    queryKey: quillsKey(
      input.param.workspaceId,
      viewer,
      "team",
      "listWorkflowRuns",
      input,
    ),
    queryFn: () => listWorkflowRuns(input),
  });

export const listWorkflowRunEventsQuery = (
  input: ListWorkflowRunEventsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowRunEventsResponse, PortalProblem>({
    queryKey: quillsKey(
      input.param.workspaceId,
      viewer,
      "team",
      "listWorkflowRunEvents",
      input,
    ),
    queryFn: () => listWorkflowRunEvents(input),
  });

export const getWorkflowEffectivenessQuery = (
  input: GetWorkflowEffectivenessRequest,
  viewer: Viewer,
) =>
  queryOptions<GetWorkflowEffectivenessResponse, PortalProblem>({
    queryKey: quillsKey(
      input.param.workspaceId,
      viewer,
      "team",
      "getWorkflowEffectiveness",
      input,
    ),
    queryFn: () => getWorkflowEffectiveness(input),
  });
