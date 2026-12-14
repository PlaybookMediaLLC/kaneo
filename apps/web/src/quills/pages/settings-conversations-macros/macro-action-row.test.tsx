import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { MacroActionRow } from "./macro-action-row";

const options = {
  teammates: [{ id: "p_1", label: "Alice" }],
  teams: [{ id: "t_1", label: "Support" }],
  tags: [{ id: "tag_1", label: "Billing" }],
};

describe("MacroActionRow", () => {
  it("edits custom attribute key and value and triggers remove", () => {
    const onChange = vi.fn();
    const onRemove = vi.fn();
    const view = renderComponent(
      <MacroActionRow
        action={{
          id: "a1",
          type: "set_attribute",
          key: "plan",
          mode: "string",
          rawValue: "pro",
        }}
        options={options}
        onChange={onChange}
        onRemove={onRemove}
      />,
    );
    fireEvent.change(view.getByLabelText("Attribute key"), {
      target: { value: "tier" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ key: "tier" }),
    );
    fireEvent.change(view.getByLabelText("Value"), {
      target: { value: "enterprise" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ rawValue: "enterprise" }),
    );
    fireEvent.click(view.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
