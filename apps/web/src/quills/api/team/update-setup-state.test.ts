import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateSetupState } from "./update-setup-state";
import { updateSetupStateFixture } from "./update-setup-state.fixture";
describe("updateSetupState", () => {
  describeOperationContract({
    operationId: "updateQuillsSetupState",
    operation: updateSetupState,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateSetupStateFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/settings/setup-state",
    statuses: [401, 403, 429],
  });
});
