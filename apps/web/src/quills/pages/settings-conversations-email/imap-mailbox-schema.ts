import { z } from "zod";

export interface ImapMailboxValues {
  accountKind: "shared" | "private";
  emailAddress: string;
  displayName?: string;
  imapHost: string;
  imapPort: number;
  smtpHost?: string;
  smtpPort?: number;
  username: string;
  password: string;
}

/** Builds the Zod schema for IMAP/SMTP mailbox connection validation. */
export function buildImapSchema(t: (key: string) => string) {
  const portMsg = t("settings-conversations.email.mailboxes.portInvalid");
  return z.object({
    accountKind: z.enum(["shared", "private"]),
    emailAddress: z
      .string()
      .trim()
      .email(t("settings-conversations.email.addressInvalid")),
    displayName: z.string().trim().max(120).optional(),
    imapHost: z
      .string()
      .trim()
      .min(3, t("settings-conversations.email.mailboxes.hostRequired")),
    imapPort: z
      .number({ message: portMsg })
      .int()
      .min(1, portMsg)
      .max(65535, portMsg),
    smtpHost: z.string().trim().optional(),
    smtpPort: z
      .number({ message: portMsg })
      .int()
      .min(1, portMsg)
      .max(65535, portMsg)
      .optional(),
    username: z
      .string()
      .trim()
      .min(1, t("settings-conversations.email.mailboxes.usernameRequired")),
    password: z
      .string()
      .min(1, t("settings-conversations.email.mailboxes.passwordRequired")),
  });
}
