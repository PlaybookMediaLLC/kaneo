import type {
  ConversationId,
  ConversationMessageId,
  EmailMailboxId,
} from "@kaneo/ids";
import { eq } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { conversationOutboundEmails } from "../../../database/quills/schema/channel-identities";
import { conversationMessages } from "../../../database/quills/schema/conversation";

export interface DeliveryStatusArgs {
  conversationId: ConversationId;
  messageId: ConversationMessageId;
  mailboxId: EmailMailboxId;
  status: "sent" | "failed";
  rfcMessageId?: string | null;
  externalMessageId?: string;
  externalThreadId?: string | null;
  errorCode?: string;
  error?: string;
}

function buildDeliveryPayload(args: DeliveryStatusArgs) {
  const iso = new Date().toISOString();
  return args.status === "sent"
    ? {
        channel: "email" as const,
        status: "sent" as const,
        at: iso,
        sentAt: iso,
      }
    : {
        channel: "email" as const,
        status: "failed" as const,
        at: iso,
        failedAt: iso,
        errorCode: args.errorCode ?? "send_failed",
        error: args.error ?? "Email delivery failed",
      };
}

export async function recordDeliveryStatusInTx(
  tx: Parameters<Parameters<typeof withQuillsSystemWorkspace>[1]>[0],
  args: DeliveryStatusArgs,
) {
  const delivery = buildDeliveryPayload(args);
  const [existing] = await tx
    .select({ metadata: conversationMessages.metadata })
    .from(conversationMessages)
    .where(eq(conversationMessages.id, args.messageId))
    .limit(1);
  const sentPatch =
    args.status === "sent"
      ? {
          mailboxId: args.mailboxId,
          rfcMessageId: args.rfcMessageId ?? undefined,
          externalMessageId: args.externalMessageId ?? undefined,
          externalThreadId: args.externalThreadId ?? undefined,
        }
      : {};
  const msgIdMeta = args.rfcMessageId
    ? { emailMessageId: `<${args.rfcMessageId}>` }
    : {};
  await tx
    .update(conversationMessages)
    .set({
      ...sentPatch,
      metadata: {
        ...existing?.metadata,
        ...msgIdMeta,
        channelDelivery: delivery,
      },
    })
    .where(eq(conversationMessages.id, args.messageId));
  if (args.status === "sent" && args.rfcMessageId) {
    await tx
      .insert(conversationOutboundEmails)
      .values({
        messageId: args.rfcMessageId.toLowerCase(),
        conversationId: args.conversationId,
      })
      .onConflictDoNothing();
  }
}

export async function recordDeliveryStatus(
  args: DeliveryStatusArgs & { workspaceId: string },
) {
  await withQuillsSystemWorkspace(args.workspaceId, (tx) =>
    recordDeliveryStatusInTx(tx, args),
  );
}
