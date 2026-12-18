import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { MacroActionBuilder } from "./macro-action-builder";
import { createDraftAction } from "./macro-helpers";

const options = {
  teammates: [{ id: "p_1", label: "Alice" }],
  teams: [{ id: "t_1", label: "Support" }],
  tags: [{ id: "tag_1", label: "Billing" }],
};

describe("MacroActionBuilder", () => {
  it("shows empty note and appends a new action on click", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <MacroActionBuilder actions={[]} options={options} onChange={onChange} />,
    );
    expect(
      view.getByText("No actions attached — inserts reply text only."),
    ).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Add action" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it("removes an action when its remove button is clicked", () => {
    const onChange = vi.fn();
    const action = createDraftAction("close");
    const view = renderComponent(
      <MacroActionBuilder
        actions={[action]}
        options={options}
        onChange={onChange}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Remove" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
