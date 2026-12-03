import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listOffboardingMailboxes } from "./list-offboarding-mailboxes";
import { listOffboardingMailboxesFixture } from "./list-offboarding-mailboxes.fixture";
describe("listOffboardingMailboxes", () => {
  describeOperationContract({
    operationId: "listQuillsOffboardingMailboxes",
    operation: listOffboardingMailboxes,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listOffboardingMailboxesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/mailboxes/offboarding",
    statuses: [401, 403, 429],
  });
});
