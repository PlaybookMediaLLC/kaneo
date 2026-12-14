import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorChatComposer } from "./operator-chat-composer";

describe("OperatorChatComposer", () => {
  it("submits trimmed prompt and resets field", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <OperatorChatComposer disabled={false} onSubmit={onSubmit} />,
    );

    const input = view.getByLabelText("Ask Operator");
    fireEvent.change(input, {
      target: { value: "  Why did escalations rise?  " },
    });
    fireEvent.click(view.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith("Why did escalations rise?"),
    );
    await waitFor(() => expect(input).toHaveValue(""));
  });
});
