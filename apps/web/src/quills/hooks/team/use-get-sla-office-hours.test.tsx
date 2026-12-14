import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getSlaOfficeHoursFixture } from "../../api/team/get-sla-office-hours.fixture";
import { useGetSlaOfficeHours } from "./use-get-sla-office-hours";
describe("useGetSlaOfficeHours", () => {
  describeHookContract({
    kind: "query",
    hook: useGetSlaOfficeHours,
    operationId: "getQuillsSlaOfficeHours",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getSlaOfficeHoursFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
