import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateSkillFixture } from "../../api/team/update-skill.fixture";
import { useUpdateSkill } from "./use-update-skill";
describe("useUpdateSkill", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateSkill,
    operationId: "updateQuillsSkill",
    request: {
      param: { workspaceId: "workspace_test_1", skillId: "skill-id_test_1" },
      json: {},
    },
    response: updateSkillFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSkills",
      ),
    ],
  });
});
