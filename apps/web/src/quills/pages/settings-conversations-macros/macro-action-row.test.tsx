import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { choose, press } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { MacroActionRow } from "./macro-action-row";

const options = {
  teammates: [{ id: "p_1", label: "Alice" }],
  teams: [{ id: "t_1", label: "Support" }],
  tags: [{ id: "tag_1", label: "Billing" }],
};

describe("MacroActionRow", () => {
  it("selects a teammate by principal with the inbox assignee picker", async () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <MacroActionRow
        action={{ id: "a1", type: "assign_agent", principalId: "" }}
        options={options}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );
    press("Assignee: Assign");
    fireEvent.click(await view.findByRole("menuitemradio", { name: /Alice/ }));
    expect(onChange).toHaveBeenCalledWith({
      id: "a1",
      type: "assign_agent",
      principalId: "p_1",
    });
  });

  it("selects a tag from an initially empty property picker", async () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <MacroActionRow
        action={{ id: "a1", type: "add_tag", tagId: "" }}
        options={options}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );
    expect(view.getByRole("combobox", { name: "Tag" })).toHaveTextContent(
      /Select/,
    );
    await choose("Tag", "Billing");
    expect(onChange).toHaveBeenCalledWith({
      id: "a1",
      type: "add_tag",
      tagId: "tag_1",
    });
  });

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
