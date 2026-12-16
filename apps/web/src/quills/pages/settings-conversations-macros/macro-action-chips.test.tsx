import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { MacroActionChips } from "./macro-action-chips";

describe("MacroActionChips", () => {
  it("names each target without showing internal IDs for unavailable targets", () => {
    const view = renderComponent(
      <MacroActionChips
        options={{
          teammates: [],
          teams: [{ id: "t", label: "Billing" }],
          tags: [{ id: "r", label: "Refund" }],
        }}
        actions={[
          { type: "assign_agent", principalId: "gone" },
          { type: "assign_team", teamId: "t" },
          { type: "add_tag", tagId: "r" },
          { type: "set_priority", priority: "urgent" },
          { type: "snooze", preset: "tomorrow" },
          { type: "set_attribute", key: "plan", value: "Pro" },
          { type: "set_attribute", key: "active", value: false },
          { type: "set_attribute", key: "tier", value: null },
          { type: "set_attribute", key: "credits", value: 0 },
          { type: "close" },
        ]}
      />,
    );
    for (const label of [
      "Billing",
      "Refund",
      "Urgent",
      "Tomorrow 09:00 UTC",
      "plan = Pro",
      "active = false",
      "tier = Clear (null)",
      "credits = 0",
      "Close conversation",
    ]) {
      expect(view.getByText(label)).toBeVisible();
    }
    expect(view.queryByText("gone")).toBeNull();
  });
});
