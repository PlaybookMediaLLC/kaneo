import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteHelpCenterSearchSynonymFixture } from "../../api/team/delete-help-center-search-synonym.fixture";
import { useDeleteHelpCenterSearchSynonym } from "./use-delete-help-center-search-synonym";
describe("useDeleteHelpCenterSearchSynonym", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteHelpCenterSearchSynonym,
    operationId: "deleteQuillsHelpCenterSearchSynonym",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        synonymId: "synonym-id_test_1",
      },
    },
    response: deleteHelpCenterSearchSynonymFixture.ok(),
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
