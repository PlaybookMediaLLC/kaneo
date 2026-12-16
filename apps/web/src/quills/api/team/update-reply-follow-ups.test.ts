import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateReplyFollowUps } from "./update-reply-follow-ups";
import { updateReplyFollowUpsFixture } from "./update-reply-follow-ups.fixture";
describe("updateReplyFollowUps", () => {
  describeOperationContract({
    operationId: "updateQuillsReplyFollowUps",
    operation: updateReplyFollowUps,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { version: 0, defaultName: null, presets: [] },
    },
    response: updateReplyFollowUpsFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/conversations/reply-follow-ups",
    statuses: [401, 403, 404, 409, 429],
  });
});
