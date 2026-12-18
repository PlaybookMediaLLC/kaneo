import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWebSourcesFixture } from "../../api/team/list-web-sources.fixture";
import { useListWebSources } from "./use-list-web-sources";
describe("useListWebSources", () => {
  describeHookContract({
    kind: "query",
    hook: useListWebSources,
    operationId: "listQuillsWebSources",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listWebSourcesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
