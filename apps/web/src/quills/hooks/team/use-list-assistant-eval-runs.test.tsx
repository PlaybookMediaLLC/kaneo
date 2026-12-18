import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listAssistantEvalRunsFixture } from "../../api/team/list-assistant-eval-runs.fixture";
import { useListAssistantEvalRuns } from "./use-list-assistant-eval-runs";
describe("useListAssistantEvalRuns", () => {
  describeHookContract({
    kind: "query",
    hook: useListAssistantEvalRuns,
    operationId: "listQuillsAssistantEvalRuns",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listAssistantEvalRunsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
