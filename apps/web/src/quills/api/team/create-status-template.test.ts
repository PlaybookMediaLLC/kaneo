import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createStatusTemplate } from "./create-status-template";
import { createStatusTemplateFixture } from "./create-status-template.fixture";
describe("createStatusTemplate", () => {
  describeOperationContract({
    operationId: "createQuillsStatusTemplate",
    operation: createStatusTemplate,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", title: "value", body: "value" },
    },
    response: createStatusTemplateFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/templates",
    statuses: [401, 403, 404, 429],
  });
});
