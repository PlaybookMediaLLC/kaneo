import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getReplyFollowUpsFixture } from "../../api/team/get-reply-follow-ups.fixture";
import { useGetReplyFollowUps } from "./use-get-reply-follow-ups";
describe("useGetReplyFollowUps", () => {
  describeHookContract({
    kind: "query",
    hook: useGetReplyFollowUps,
    operationId: "getQuillsReplyFollowUps",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getReplyFollowUpsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
