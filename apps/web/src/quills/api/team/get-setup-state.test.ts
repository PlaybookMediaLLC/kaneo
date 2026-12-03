import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getSetupState } from "./get-setup-state";
import { getSetupStateFixture } from "./get-setup-state.fixture";
describe("getSetupState", () => {
  describeOperationContract({
    operationId: "getQuillsSetupState",
    operation: getSetupState,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getSetupStateFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/settings/setup-state",
    statuses: [401, 403, 429],
  });
});
