import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { SpamBlockToolbar } from "./spam-block-toolbar";

it("submits trimmed block value and optional reason and clears inputs on success", async () => {
  const onAdd = vi.fn().mockResolvedValue(true);
  const view = renderComponent(
    <SpamBlockToolbar saving={false} onAdd={onAdd} />,
  );
  const valueInput = view.getByRole("textbox", { name: "Spam block value" });
  const reasonInput = view.getByRole("textbox", { name: "Spam block reason" });
  fireEvent.change(valueInput, { target: { value: " bad.example " } });
  fireEvent.change(reasonInput, { target: { value: " bot spam " } });
  fireEvent.click(view.getByRole("button", { name: "Block" }));
  await waitFor(() =>
    expect(onAdd).toHaveBeenCalledWith({
      kind: "email_domain",
      value: "bad.example",
      reason: "bot spam",
    }),
  );
  expect(valueInput).toHaveValue("");
});
