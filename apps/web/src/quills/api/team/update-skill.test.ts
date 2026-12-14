import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateSkill } from "./update-skill";
import { updateSkillFixture } from "./update-skill.fixture";
describe("updateSkill", () => {
  describeOperationContract({
    operationId: "updateQuillsSkill",
    operation: updateSkill,
    request: {
      param: { workspaceId: "workspace_test_1", skillId: "skill-id_test_1" },
      json: {},
    },
    response: updateSkillFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/skills/skill-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
