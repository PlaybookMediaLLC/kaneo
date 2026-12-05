import { describe } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { ImapMailboxForm, type ImapMailboxValues } from "./imap-mailbox-form";

describe("ImapMailboxForm", () => {
  describeFormContract<ImapMailboxValues>({
    render: (onSubmit) =>
      renderComponent(
        <ImapMailboxForm
          canCreateShared
          initialValues={{
            imapHost: "imap.acme.test",
            username: "ops@acme.test",
            password: "secret-password",
          }}
          onSubmit={onSubmit}
        />,
      ),
    fieldName: "Email address",
    issuePath: "emailAddress",
    submitName: "Connect mailbox",
    validValue: "ops@acme.test",
    expectedValues: {
      accountKind: "shared",
      emailAddress: "ops@acme.test",
      displayName: "",
      imapHost: "imap.acme.test",
      imapPort: 993,
      smtpHost: "",
      smtpPort: 465,
      username: "ops@acme.test",
      password: "secret-password",
    },
    invalidValue: "not-an-email",
  });
});
