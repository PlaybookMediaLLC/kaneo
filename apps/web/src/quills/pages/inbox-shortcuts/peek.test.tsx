import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { renderComponent } from "../../test/render";
import { Peek } from "./peek";

it("shows plain text only and closes the preview without opening the thread", async () => {
  const open = vi.fn(),
    close = vi.fn();
  const item = getConversationFixture.ok({
    subject: "",
    visitorName: "Jo",
    lastMessagePreview: "**Try** [this](https://example.test)",
  });
  const ui = renderComponent(<Peek item={item} open={open} close={close} />);
  const dialog = await ui.findByRole("dialog", { name: "Jo" });
  expect(dialog).toHaveTextContent("Try this");
  expect(ui.queryByRole("link")).toBeNull();
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(close).toHaveBeenCalledOnce();
  expect(open).not.toHaveBeenCalled();
});
