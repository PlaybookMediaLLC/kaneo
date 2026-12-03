import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import {
  quillsLinksSummaryKey,
  quillsOperationKey,
  taskCustomerContextKey,
} from "../../api/keys";
import { createWorkItemLinkFixture } from "../../api/team/create-work-item-link.fixture";
import { useCreateWorkItemLink } from "./use-create-work-item-link";
describe("useCreateWorkItemLink", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateWorkItemLink,
    operationId: "createQuillsWorkItemLink",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        sourceType: "post",
        sourceId: "source_id_test_1",
        targetType: "post",
        targetId: "target_id_test_1",
      },
    },
    response: createWorkItemLinkFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWorkItemLinks",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listPostTasks",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listLinks",
      ),
      taskCustomerContextKey("workspace_test_1"),
      quillsLinksSummaryKey(),
    ],
  });
});
