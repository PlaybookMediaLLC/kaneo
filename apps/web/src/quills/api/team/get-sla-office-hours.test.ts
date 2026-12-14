import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getSlaOfficeHours } from "./get-sla-office-hours";
import { getSlaOfficeHoursFixture } from "./get-sla-office-hours.fixture";
describe("getSlaOfficeHours", () => {
  describeOperationContract({
    operationId: "getQuillsSlaOfficeHours",
    operation: getSlaOfficeHours,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getSlaOfficeHoursFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/sla-policies/office-hours",
    statuses: [401, 403, 429],
  });
});
