import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getReplyFollowUps } from "./get-reply-follow-ups";
import { getReplyFollowUpsFixture } from "./get-reply-follow-ups.fixture";
describe("getReplyFollowUps", () => {
  describeOperationContract({
    operationId: "getQuillsReplyFollowUps",
    operation: getReplyFollowUps,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getReplyFollowUpsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/reply-follow-ups",
    statuses: [401, 403, 429],
  });
});
