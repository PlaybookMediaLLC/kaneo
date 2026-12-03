import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import {
  quillsLinksSummaryKey,
  quillsOperationKey,
  taskCustomerContextKey,
} from "../../api/keys";
import { deleteWorkItemLinkFixture } from "../../api/team/delete-work-item-link.fixture";
import { useDeleteWorkItemLink } from "./use-delete-work-item-link";
describe("useDeleteWorkItemLink", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteWorkItemLink,
    operationId: "deleteQuillsWorkItemLink",
    request: {
      param: { workspaceId: "workspace_test_1", linkId: "link-id_test_1" },
    },
    response: deleteWorkItemLinkFixture.ok(),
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
