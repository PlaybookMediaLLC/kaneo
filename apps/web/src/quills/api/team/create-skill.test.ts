import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createSkill } from "./create-skill";
import { createSkillFixture } from "./create-skill.fixture";
describe("createSkill", () => {
  describeOperationContract({
    operationId: "createQuillsSkill",
    operation: createSkill,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", whenToUse: "value", instructions: "value" },
    },
    response: createSkillFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/skills",
    statuses: [401, 403, 409, 429],
  });
});
