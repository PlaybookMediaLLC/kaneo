import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setWebSourceEnabledFixture } from "../../api/team/set-web-source-enabled.fixture";
import { useSetWebSourceEnabled } from "./use-set-web-source-enabled";
describe("useSetWebSourceEnabled", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetWebSourceEnabled,
    operationId: "setQuillsWebSourceEnabled",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webSourceId: "web-source-id_test_1",
      },
      json: { enabled: false },
    },
    response: setWebSourceEnabledFixture.ok(),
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
