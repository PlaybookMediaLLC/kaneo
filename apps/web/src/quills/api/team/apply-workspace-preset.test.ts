import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { applyWorkspacePreset } from "./apply-workspace-preset";
import { applyWorkspacePresetFixture } from "./apply-workspace-preset.fixture";
describe("applyWorkspacePreset", () => {
  describeOperationContract({
    operationId: "applyQuillsWorkspacePreset",
    operation: applyWorkspacePreset,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { preset: "solo_founder" },
    },
    response: applyWorkspacePresetFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/settings/preset",
    statuses: [401, 403, 429],
  });
});
