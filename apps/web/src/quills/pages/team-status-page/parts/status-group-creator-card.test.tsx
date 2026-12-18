import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusGroupCreatorCard } from "./status-group-creator-card";

describe("StatusGroupCreatorCard", () => {
  it("submits trimmed group name and clears the input", async () => {
    const onCreateGroup = vi.fn(async () => undefined);
    const view = renderComponent(
      <StatusGroupCreatorCard busy={false} onCreateGroup={onCreateGroup} />,
    );
    const input = view.getByLabelText(/Group name/i);
    fireEvent.change(input, { target: { value: "  Core services  " } });
    fireEvent.click(view.getByRole("button", { name: /^Add$/i }));
    await waitFor(() =>
      expect(onCreateGroup).toHaveBeenCalledWith("Core services"),
    );
    expect(input).toHaveValue("");
  });
});
