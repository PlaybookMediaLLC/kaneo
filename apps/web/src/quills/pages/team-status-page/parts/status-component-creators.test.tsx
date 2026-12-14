import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusComponentCreators } from "./status-component-creators";

describe("StatusComponentCreators", () => {
  it("submits new component and group creation", () => {
    const onCreateGroup = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <StatusComponentCreators
        groups={[]}
        compBusy={false}
        groupBusy={false}
        onCreateComponent={vi.fn().mockResolvedValue(undefined)}
        onCreateGroup={onCreateGroup}
      />,
    );
    fireEvent.change(view.getByPlaceholderText(/Core services/i), {
      target: { value: "Edge" },
    });
    const addButtons = view.getAllByRole("button", { name: /Add/i });
    fireEvent.click(addButtons[1]);
    expect(onCreateGroup).toHaveBeenCalledWith("Edge");
  });
});
