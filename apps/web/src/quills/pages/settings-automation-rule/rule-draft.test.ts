import { expect, it } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { blocksToGraph } from "./graph-builder";
import { createBlock, readDraft, stepProblems } from "./rule-draft";
import { ruleOptions } from "./rule-options";

const options = ruleOptions();
const graph = blocksToGraph({
  triggerId: "t",
  blocks: [
    { id: "a", type: "action", action: { type: "add_tag", tagId: "tag" } },
    {
      id: "b",
      type: "action",
      action: { type: "assign_team", teamId: "team" },
    },
    {
      id: "c",
      type: "action",
      action: { type: "assign_agent", principalId: "member" },
    },
  ],
});
it("protects unsupported imports, initializes new rules and supports an empty else path", () => {
  expect(readDraft(getWorkflowFixture.ok())).toBeNull();
  expect(readDraft()?.triggerType).toBe("message.created");
  expect(createBlock("branch", graph)).toMatchObject({
    paths: [{ key: "if" }, { key: "else", condition: { all: [] } }],
  });
});
it("flags unavailable references, but a partial directory is not proof of removal", () => {
  const partial = { ...options, moreTeammates: true };
  expect([...stepProblems(graph, partial)]).toEqual([
    ["a", "automation.checkTag"],
    ["b", "automation.checkTeam"],
  ]);
  expect(stepProblems(graph, partial, { kind: "notFound" }).get("c")).toBe(
    "automation.checkAgent",
  );
  expect(
    stepProblems(graph, options, {
      kind: "invalid",
      issues: [{ path: "graph.nodes.2.action.teamId" }],
    }).get("b"),
  ).toBe("automation.checkStep");
});
it("distinguishes missing keywords from false, zero and presence checks", () => {
  const normal = blocksToGraph({
    triggerId: "start",
    blocks: [
      {
        id: "condition",
        type: "condition",
        condition: {
          all: [
            { field: "conversation.attr.vip", op: "eq", value: false },
            { field: "conversation.priority", op: "is_set" },
            { field: "conversation.attr.price", op: "gt", value: 0 },
          ],
        },
      },
      {
        id: "branch",
        type: "branch",
        paths: [
          {
            key: "match",
            condition: {
              any: [
                { field: "message.body", op: "contains_any", values: [" "] },
              ],
            },
            blocks: [],
          },
        ],
      },
    ],
  });
  expect([...stepProblems(normal, options)]).toEqual([
    ["branch", "automation.checkValue"],
  ]);
});
