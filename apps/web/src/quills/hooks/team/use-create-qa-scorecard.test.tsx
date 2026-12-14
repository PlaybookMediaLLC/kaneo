import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createQaScorecardFixture } from "../../api/team/create-qa-scorecard.fixture";
import { useCreateQaScorecard } from "./use-create-qa-scorecard";
describe("useCreateQaScorecard", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateQaScorecard,
    operationId: "createQuillsQaScorecard",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", criteria: [] },
    },
    response: createQaScorecardFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listQaScorecards",
      ),
    ],
  });
});
