import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getPublicHelpCenterScript } from "./get-public-help-center-script";
import { getPublicHelpCenterScriptFixture } from "./get-public-help-center-script.fixture";
describe("getPublicHelpCenterScript", () => {
  describeOperationContract({
    operationId: "getQuillsPublicHelpCenterScript",
    operation: getPublicHelpCenterScript,
    request: { param: { workspace: "workspace_test_1" } },
    response: getPublicHelpCenterScriptFixture.ok(),
    method: "get",
    path: "/api/quills-public/workspace_test_1/hc/script",
    credentials: "omit",
    statuses: [404],
  });
});
