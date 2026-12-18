import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { importStatusSubscribersFixture } from "../../api/team/import-status-subscribers.fixture";
import { useImportStatusSubscribers } from "./use-import-status-subscribers";
describe("useImportStatusSubscribers", () => {
  describeHookContract({
    kind: "mutation",
    hook: useImportStatusSubscribers,
    operationId: "importQuillsStatusSubscribers",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { emails: [] },
    },
    response: importStatusSubscribersFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusSubscribers",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusSummary",
      ),
    ],
  });
});
