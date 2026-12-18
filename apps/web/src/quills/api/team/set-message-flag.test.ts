import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setMessageFlag } from "./set-message-flag";
import { setMessageFlagFixture } from "./set-message-flag.fixture";
describe("setMessageFlag", () => {
  describeOperationContract({
    operationId: "setQuillsMessageFlag",
    operation: setMessageFlag,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: setMessageFlagFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/flag",
    statuses: [401, 403, 404, 409, 429],
  });
});
