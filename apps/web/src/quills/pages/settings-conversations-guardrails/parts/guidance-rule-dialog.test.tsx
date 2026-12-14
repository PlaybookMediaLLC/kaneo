import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createGuidanceRuleFixture } from "../../../api/team/create-guidance-rule.fixture";
import { renderComponent } from "../../../test/render";
import { GuidanceRuleDialog } from "./guidance-rule-dialog";

describe("GuidanceRuleDialog", () => {
  it("renders the create dialog and closes when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <GuidanceRuleDialog
        open
        rule={null}
        onOpenChange={onOpenChange}
        onSubmit={vi.fn(async () => undefined)}
      />,
    );

    expect(await view.findByText("Create guidance rule")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("renders the edit title and current rule name when editing", async () => {
    const rule = createGuidanceRuleFixture.ok({
      name: "Billing tone",
      instruction: "Stay empathetic.",
    });
    const view = renderComponent(
      <GuidanceRuleDialog
        open
        rule={rule}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn(async () => undefined)}
      />,
    );

    expect(await view.findByText("Edit guidance rule")).toBeVisible();
    expect(view.getByLabelText("Rule name")).toHaveValue("Billing tone");
  });
});
