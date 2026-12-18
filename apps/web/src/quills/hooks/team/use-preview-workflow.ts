import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  previewWorkflowQuery,
  type PreviewWorkflowRequest,
} from "../../api/team/preview-workflow";
export function usePreviewWorkflow(
  input: PreviewWorkflowRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...previewWorkflowQuery(input, viewer),
    enabled: Boolean(
      input.param.workspaceId &&
      input.param.workflowId &&
      input.query.conversationId,
    ),
  });
}
