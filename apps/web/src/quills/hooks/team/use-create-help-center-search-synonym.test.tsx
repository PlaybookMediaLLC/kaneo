import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createHelpCenterSearchSynonymFixture } from "../../api/team/create-help-center-search-synonym.fixture";
import { useCreateHelpCenterSearchSynonym } from "./use-create-help-center-search-synonym";
describe("useCreateHelpCenterSearchSynonym", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateHelpCenterSearchSynonym,
    operationId: "createQuillsHelpCenterSearchSynonym",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { term: "value", synonyms: [] },
    },
    response: createHelpCenterSearchSynonymFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterSearchSynonyms",
      ),
    ],
  });
});
