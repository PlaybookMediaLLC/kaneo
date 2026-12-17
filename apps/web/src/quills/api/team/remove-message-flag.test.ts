import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { removeMessageFlag } from "./remove-message-flag";
import { removeMessageFlagFixture } from "./remove-message-flag.fixture";
describe("removeMessageFlag", () => {
  describeOperationContract({
    operationId: "removeQuillsMessageFlag",
    operation: removeMessageFlag,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: removeMessageFlagFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/flag",
    statuses: [401, 403, 404, 409, 429],
  });
});
