import { describeFormContract } from "../../../test/contracts";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MagicLinkReplyForm } from "./magic-link-reply-form";
it("retains an unsuccessful reply and clears it only after success", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce({ kind: "failed" })
    .mockResolvedValueOnce(undefined);
  const view = renderComponent(<MagicLinkReplyForm onSubmit={send} />);
  const box = view.getByRole("textbox");
  fireEvent.change(box, { target: { value: " My reply " } });
  fireEvent.click(view.getByRole("button", { name: "Send reply" }));
  await waitFor(() => expect(send).toHaveBeenCalledWith("My reply"));
  expect(await view.findByRole("alert")).toBeVisible();
  expect(box).toHaveValue(" My reply ");
  fireEvent.click(view.getByRole("button", { name: "Try again" }));
  fireEvent.click(view.getByRole("button", { name: "Send reply" }));
  await waitFor(() => expect(box).toHaveValue(""));
});

describeFormContract<string>({
  render: (onSubmit) =>
    renderComponent(<MagicLinkReplyForm onSubmit={onSubmit} />),
  fieldName: /reply/i,
  issuePath: "content",
  submitName: "Send reply",
  validValue: "Reply text",
  expectedValues: "Reply text",
  invalidValue: "",
});
