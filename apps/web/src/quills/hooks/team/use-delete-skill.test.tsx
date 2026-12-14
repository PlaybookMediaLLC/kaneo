import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteSkillFixture } from "../../api/team/delete-skill.fixture";
import { useDeleteSkill } from "./use-delete-skill";
describe("useDeleteSkill", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteSkill,
    operationId: "deleteQuillsSkill",
    request: {
      param: { workspaceId: "workspace_test_1", skillId: "skill-id_test_1" },
    },
    response: deleteSkillFixture.ok(),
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
