import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createGuidanceRuleFixture } from "../../../api/team/create-guidance-rule.fixture";
import { renderComponent } from "../../../test/render";
import { GuidanceRuleRow } from "./guidance-rule-row";

const rule = createGuidanceRuleFixture.ok({
  id: "rule_1",
  name: "Billing tone",
  agent: "copilot",
  appliesWhen: null,
  instruction: "Use bullet points.",
  enabled: true,
});

describe("GuidanceRuleRow", () => {
  it("renders rule metadata, supports reordering, and toggles enabled state", async () => {
    const onMove = vi.fn();
    const onToggle = vi.fn(async () => undefined);
    const view = renderComponent(
      <GuidanceRuleRow
        rule={rule}
        appliedCount={7}
        canManage
        canMoveUp
        canMoveDown
        reordering={false}
        onMove={onMove}
        onToggle={onToggle}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(view.getByText("Billing tone")).toBeVisible();
    expect(view.getByText("Always applies")).toBeVisible();
    expect(view.getByText("Copilot")).toBeVisible();
    expect(view.getByText("Applied 7× (90d)")).toBeVisible();

    fireEvent.click(view.getByRole("button", { name: "Move rule up" }));
    expect(onMove).toHaveBeenCalledWith("rule_1", "up");

    fireEvent.click(view.getByRole("button", { name: "Move rule down" }));
    expect(onMove).toHaveBeenCalledWith("rule_1", "down");

    fireEvent.click(view.getByRole("switch", { name: "Billing tone" }));
    await waitFor(() => expect(onToggle).toHaveBeenCalledWith(rule, false));
  });

  it("hides reorder and action buttons when viewer cannot manage settings", () => {
    const view = renderComponent(
      <GuidanceRuleRow
        rule={rule}
        appliedCount={0}
        canManage={false}
        canMoveUp
        canMoveDown
        reordering={false}
        onMove={vi.fn()}
        onToggle={vi.fn(async () => undefined)}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(view.queryByRole("button", { name: "Move rule up" })).toBeNull();
    expect(view.queryByRole("button", { name: "Actions" })).toBeNull();
  });
});
