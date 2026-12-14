import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createSkillFixture } from "../../api/team/create-skill.fixture";
import { useCreateSkill } from "./use-create-skill";
describe("useCreateSkill", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateSkill,
    operationId: "createQuillsSkill",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", whenToUse: "value", instructions: "value" },
    },
    response: createSkillFixture.ok(),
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
