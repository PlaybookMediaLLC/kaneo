import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateStatusTemplate } from "./update-status-template";
import { updateStatusTemplateFixture } from "./update-status-template.fixture";
describe("updateStatusTemplate", () => {
  describeOperationContract({
    operationId: "updateQuillsStatusTemplate",
    operation: updateStatusTemplate,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        templateId: "template-id_test_1",
      },
      json: {},
    },
    response: updateStatusTemplateFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/status/templates/template-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
