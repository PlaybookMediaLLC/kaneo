import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listCsatResponsesFixture } from "../../api/team/list-csat-responses.fixture";
import { useListCsatResponses } from "./use-list-csat-responses";
describe("useListCsatResponses", () => {
  describeHookContract({
    kind: "query",
    hook: useListCsatResponses,
    operationId: "listQuillsCsatResponses",
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: {
        limit: "25",
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
    },
    emptyRequest: {
      param: { workspaceId: "" },
      query: {
        limit: "25",
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
    },
    response: listCsatResponsesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
    paged: { cursor: "cursor_test_2" },
  });
});
