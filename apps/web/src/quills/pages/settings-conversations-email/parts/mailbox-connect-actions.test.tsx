import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MailboxConnectActions } from "./mailbox-connect-actions";

it("invokes Gmail, Microsoft 365, and IMAP connect callbacks", () => {
  const onGmail = vi.fn();
  const onM365 = vi.fn();
  const onImap = vi.fn();
  const view = renderComponent(
    <MailboxConnectActions
      canCreateShared
      effectiveKind="shared"
      onKindChange={vi.fn()}
      oauthPending={false}
      startingProvider={null}
      onGmail={onGmail}
      onM365={onM365}
      onImap={onImap}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: "Connect Gmail" }));
  fireEvent.click(view.getByRole("button", { name: "Connect Microsoft 365" }));
  fireEvent.click(view.getByRole("button", { name: "Connect IMAP" }));
  expect(onGmail).toHaveBeenCalledTimes(1);
  expect(onM365).toHaveBeenCalledTimes(1);
  expect(onImap).toHaveBeenCalledTimes(1);
});
