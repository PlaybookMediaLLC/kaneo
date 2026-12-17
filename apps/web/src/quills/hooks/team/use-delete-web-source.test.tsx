import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteWebSourceFixture } from "../../api/team/delete-web-source.fixture";
import { useDeleteWebSource } from "./use-delete-web-source";
describe("useDeleteWebSource", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteWebSource,
    operationId: "deleteQuillsWebSource",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webSourceId: "web-source-id_test_1",
      },
    },
    response: deleteWebSourceFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWebSources",
      ),
    ],
  });
});
