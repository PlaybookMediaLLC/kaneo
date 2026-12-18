import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { refreshWebSourceFixture } from "../../api/team/refresh-web-source.fixture";
import { useRefreshWebSource } from "./use-refresh-web-source";
describe("useRefreshWebSource", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRefreshWebSource,
    operationId: "refreshQuillsWebSource",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webSourceId: "web-source-id_test_1",
      },
    },
    response: refreshWebSourceFixture.ok(),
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
