import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createAssistantReleaseFixture } from "../../api/team/create-assistant-release.fixture";
import { useCreateAssistantRelease } from "./use-create-assistant-release";
describe("useCreateAssistantRelease", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateAssistantRelease,
    operationId: "createQuillsAssistantRelease",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createAssistantReleaseFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listAssistantReleases",
      ),
    ],
  });
});
