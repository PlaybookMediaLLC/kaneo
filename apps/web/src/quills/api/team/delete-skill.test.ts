import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteSkill } from "./delete-skill";
import { deleteSkillFixture } from "./delete-skill.fixture";
describe("deleteSkill", () => {
  describeOperationContract({
    operationId: "deleteQuillsSkill",
    operation: deleteSkill,
    request: {
      param: { workspaceId: "workspace_test_1", skillId: "skill-id_test_1" },
    },
    response: deleteSkillFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/skills/skill-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
