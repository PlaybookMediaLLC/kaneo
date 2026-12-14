import type { CreateWorkflowRequest } from "../../api/team/create-workflow";
import type { GetWorkflowEffectivenessResponse } from "../../api/team/get-workflow-effectiveness";
import type { ListWorkflowRunsResponse } from "../../api/team/list-workflow-runs";
import type { ListWorkflowVersionsResponse } from "../../api/team/list-workflow-versions";
import type { ListWorkflowsResponse } from "../../api/team/list-workflows";
import type { PreviewWorkflowResponse } from "../../api/team/preview-workflow";

export type AutomationWorkflow = ListWorkflowsResponse["workflows"][number];
export type WorkflowGraphInput = NonNullable<
  CreateWorkflowRequest["json"]["graph"]
>;
export type WorkflowNodeInput = WorkflowGraphInput["nodes"][number];
export type WorkflowEdgeInput = WorkflowGraphInput["edges"][number];
export type WorkflowTriggerType = CreateWorkflowRequest["json"]["triggerType"];
export type WorkflowVersion = ListWorkflowVersionsResponse["versions"][number];
export type WorkflowRun = ListWorkflowRunsResponse["runs"][number];
export type WorkflowEffectiveness = GetWorkflowEffectivenessResponse;
export type WorkflowPreviewResult = PreviewWorkflowResponse;
