import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listSkills } from "./list-skills";
import { listSkillsFixture } from "./list-skills.fixture";
describe("listSkills", () => {
  describeOperationContract({
    operationId: "listQuillsSkills",
    operation: listSkills,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listSkillsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/skills",
    statuses: [401, 403, 429],
  });
});
