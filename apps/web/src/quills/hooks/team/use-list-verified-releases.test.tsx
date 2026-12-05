import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listVerifiedReleasesFixture } from "../../api/team/list-verified-releases.fixture";
import { useListVerifiedReleases } from "./use-list-verified-releases";
describe("useListVerifiedReleases", () => {
  describeHookContract({
    kind: "query",
    hook: useListVerifiedReleases,
    operationId: "listQuillsVerifiedReleases",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listVerifiedReleasesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
