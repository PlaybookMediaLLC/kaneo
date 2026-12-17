import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { addWebSourceFixture } from "../../api/team/add-web-source.fixture";
import { useAddWebSource } from "./use-add-web-source";
describe("useAddWebSource", () => {
  describeHookContract({
    kind: "mutation",
    hook: useAddWebSource,
    operationId: "addQuillsWebSource",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { url: "value" },
    },
    response: addWebSourceFixture.ok(),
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
