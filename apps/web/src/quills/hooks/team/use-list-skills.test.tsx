import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listSkillsFixture } from "../../api/team/list-skills.fixture";
import { useListSkills } from "./use-list-skills";
describe("useListSkills", () => {
  describeHookContract({
    kind: "query",
    hook: useListSkills,
    operationId: "listQuillsSkills",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listSkillsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
