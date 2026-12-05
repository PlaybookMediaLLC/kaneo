import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listOffboardingMailboxesFixture } from "../../api/team/list-offboarding-mailboxes.fixture";
import { useListOffboardingMailboxes } from "./use-list-offboarding-mailboxes";
describe("useListOffboardingMailboxes", () => {
  describeHookContract({
    kind: "query",
    hook: useListOffboardingMailboxes,
    operationId: "listQuillsOffboardingMailboxes",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listOffboardingMailboxesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
