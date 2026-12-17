import { fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { ConversationMenu } from "./conversation-menu";

it("shows move-to-inbox and unread actions when available", async () => {
  const markUnread = vi.fn();
  const move = vi.fn();
  const other = vi.fn();
  const view = renderComponent(
    <ConversationMenu
      status="open"
      spam={false}
      archived={false}
      blocked={null}
      onMarkUnread={markUnread}
      onMoveInbox={move}
      onSnooze={other}
      onUnsnooze={other}
      onSpam={other}
      onNotSpam={other}
      onArchive={other}
      onUnarchive={other}
      onBlock={other}
      onUnblock={other}
    />,
  );
  press("More actions");
  fireEvent.click(await view.findByRole("menuitem", { name: /Mark.*unread/i }));
  expect(markUnread).toHaveBeenCalledOnce();
  press("More actions");
  fireEvent.click(await view.findByRole("menuitem", { name: /Move.*inbox/i }));
  expect(move).toHaveBeenCalledOnce();
  expect(other).not.toHaveBeenCalled();
});
