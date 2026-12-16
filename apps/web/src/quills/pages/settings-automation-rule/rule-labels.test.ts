import { it, expect } from "vite-plus/test";
import { ensureQuillsI18n } from "../../i18n/load";
import { i18n } from "../../ui/upstream";
import { actionLabel, conditionLabel, ruleSummary } from "./rule-labels";
import { ruleOptions } from "./rule-options";

const options = {
  ...ruleOptions(),
  teams: [{ id: "team", label: "Billing" }],
  tags: [{ id: "tag", label: "Refund" }],
};
it("describes the trigger, comparison and actions without leaking opaque IDs", async () => {
  await ensureQuillsI18n();
  const t = i18n.getFixedT("en-US", "quills");
  expect(
    ruleSummary(
      "message.created",
      [
        {
          id: "c",
          type: "condition",
          condition: { field: "message.body", op: "contains", value: "refund" },
        },
        { id: "a", type: "action", action: { type: "add_tag", tagId: "tag" } },
        {
          id: "b",
          type: "action",
          action: { type: "assign_team", teamId: "team" },
        },
      ],
      options,
      t,
    ),
  ).toBe(
    "Message created → If Message body Contains “refund” → Tag Refund → Assign Billing",
  );
  expect(actionLabel({ type: "add_tag", tagId: "gone" }, options, t)).toBe(
    "Tag Unavailable",
  );
  expect(
    conditionLabel(
      {
        any: [
          { field: "conversation.tags", op: "includes_any", values: ["tag"] },
          { field: "conversation.team", op: "is_empty" },
        ],
      },
      options,
      t,
    ),
  ).toBe(
    "(Conversation tags Includes any of Refund or Conversation team Is empty)",
  );
});
