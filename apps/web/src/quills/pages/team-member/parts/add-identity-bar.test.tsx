import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { AddIdentityBar } from "./add-identity-bar";

it("submits trimmed identity value and clears the input on success", async () => {
  const onAdd = vi.fn().mockResolvedValue(true);
  const view = renderComponent(<AddIdentityBar onAdd={onAdd} />);
  const input = view.getByRole("textbox", { name: "Identity value" });
  fireEvent.change(input, { target: { value: " alt@acme.test " } });
  fireEvent.click(view.getByRole("button", { name: "Add linked identity" }));
  await waitFor(() =>
    expect(onAdd).toHaveBeenCalledWith("email", "alt@acme.test"),
  );
  expect(input).toHaveValue("");
});
