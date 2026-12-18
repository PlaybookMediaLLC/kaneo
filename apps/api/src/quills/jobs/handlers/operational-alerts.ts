import type { ConversationId, EmailMailboxId, PrincipalId } from "@kaneo/ids";
import {
  getEmailFrom,
  isEmailConfigured,
  renderBrandedEmail,
  sendRawEmail,
  type SendingIdentity,
} from "@kaneo/email/quills";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import { principal, settings } from "../../../database/quills/schema/auth";
import { conversations } from "../../../database/quills/schema/conversation";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import { webhooks } from "../../../database/quills/schema/webhooks";
import type { DeliveryEvent, MailContent, Subscribers } from "../fanout";
import { resolveWorkspaceMailContext } from "./mail-sender";

const payloadOf = (event: DeliveryEvent) =>
  event.payload as Record<string, string | undefined>;

const clip = (value: string, max: number) =>
  value.length <= max ? value : `${value.slice(0, max - 1)}…`;

async function workspaceTeammates(db: Database): Promise<PrincipalId[]> {
  const rows = await db
    .select({ id: principal.id })
    .from(principal)
    .where(isNotNull(principal.kaneoUserId))
    .limit(200);
  return rows.map((row) => row.id);
}

async function buildAdminAlertMail(args: {
  db: Database;
  type: string;
  emailType: string;
  subject: string;
  heading: string;
  body: string;
}): Promise<MailContent | undefined> {
  const [workspace] = await args.db
    .select({ id: settings.workspaceId, name: settings.name })
    .from(settings)
    .limit(1);
  if (!workspace) return undefined;
  const mailCtx = await resolveWorkspaceMailContext(
    args.db,
    workspace.id,
    "support",
  );
  const brandDisplay = mailCtx.brandName || workspace.name;
  const rendered = renderBrandedEmail({
    brand: {
      name: brandDisplay,
      ...(mailCtx.logoUrl ? { logoUrl: mailCtx.logoUrl } : {}),
      ...(mailCtx.primaryColor ? { primaryColor: mailCtx.primaryColor } : {}),
      ...(mailCtx.footerText ? { footerText: mailCtx.footerText } : {}),
      hidePoweredBy: !mailCtx.showPoweredBy,
    },
    subject: `${brandDisplay}: ${args.subject}`,
    mode: "blocks",
    blocks: [
      { id: "alert-heading", type: "header", content: args.heading },
      { id: "alert-body", type: "text", content: args.body },
    ],
  });
  return {
    type: args.type,
    emailType: args.emailType,
    send: (to) =>
      !isEmailConfigured()
        ? Promise.resolve({ sent: false, reason: "no_provider" as const })
        : sendRawEmail({
            from: mailCtx.from ?? (getEmailFrom() as SendingIdentity),
            to,
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
          }),
  };
}

async function loadMailbox(db: Database, event: DeliveryEvent) {
  const mailboxId = (payloadOf(event).mailboxId ??
    event.entityId) as EmailMailboxId;
  const [mailbox] = await db
    .select({
      id: emailMailboxes.id,
      emailAddress: emailMailboxes.emailAddress,
      displayName: emailMailboxes.displayName,
      accountKind: emailMailboxes.accountKind,
      ownerPrincipalId: emailMailboxes.ownerPrincipalId,
    })
    .from(emailMailboxes)
    .where(eq(emailMailboxes.id, mailboxId))
    .limit(1);
  return mailbox;
}

function mailboxAlertSubscriber(
  describe: (
    mailbox: NonNullable<Awaited<ReturnType<typeof loadMailbox>>>,
    payload: Record<string, string | undefined>,
  ) => { title: string; body: string },
): Subscribers {
  return {
    requiredActions: (event) =>
      payloadOf(event).accountKind === "private"
        ? ["read"]
        : ["manage_settings"],
    recipients: async (db, event) => {
      const mailbox = await loadMailbox(db, event);
      if (!mailbox) return { principalIds: [] };
      if (mailbox.accountKind === "private") {
        return {
          principalIds: mailbox.ownerPrincipalId
            ? [mailbox.ownerPrincipalId]
            : [],
        };
      }
      return { principalIds: await workspaceTeammates(db) };
    },
    notification: async (db, event) => {
      const mailbox = await loadMailbox(db, event);
      if (!mailbox) return undefined;
      const copy = describe(mailbox, payloadOf(event));
      return {
        type: "mailbox_alert",
        title: clip(copy.title, 255),
        body: clip(copy.body, 500),
      };
    },
    mail: async (db, event) => {
      const mailbox = await loadMailbox(db, event);
      if (!mailbox) return undefined;
      const copy = describe(mailbox, payloadOf(event));
      return buildAdminAlertMail({
        db,
        type: "mailbox_alert",
        emailType: "MailboxAlertEmail",
        subject: copy.title,
        heading: copy.title,
        body: copy.body,
      });
    },
  };
}

/**
 * Operational admin alerts (#301 mailbox health, #302 AI budget, #330 webhook email)
 * and promised-reply breach updates for email customers (#333).
 */
export const operationalAlertSubscribers: Record<string, Subscribers> = {
  "mailbox.sync_stalled": mailboxAlertSubscriber((mbx, payload) => ({
    title: `Mailbox sync stalled: ${mbx.emailAddress}`,
    body: `No successful sync for ${mbx.displayName || mbx.emailAddress} in over ${payload.thresholdMinutes ?? "60"} minutes. Check Settings > Email and trigger Sync now.`,
  })),
  "mailbox.no_inbound_alert": mailboxAlertSubscriber((mbx, payload) => ({
    title: `No inbound email received: ${mbx.emailAddress}`,
    body: `No new inbound messages have arrived for ${mbx.displayName || mbx.emailAddress} in over ${payload.thresholdMinutes ?? "60"} minutes.`,
  })),
  "mailbox.auth_error": mailboxAlertSubscriber((mbx, payload) => ({
    title: `Mailbox authentication failed: ${mbx.emailAddress}`,
    body: `Sync paused for ${mbx.displayName || mbx.emailAddress} (${payload.errorCode ?? "auth_error"}). Reconnect the mailbox in Settings > Email.`,
  })),
  "assistant.budget_exceeded": {
    requiredActions: ["manage_settings"],
    recipients: async (db) => ({
      principalIds: await workspaceTeammates(db),
    }),
    notification: async (_db, event) => {
      const p = payloadOf(event);
      const period = p.period === "monthly" ? "monthly" : "daily";
      return {
        type: "ai_budget_alert",
        title: clip(
          `AI ${period} budget cap reached — switched to draft mode`,
          255,
        ),
        body: clip(
          `Your workspace reached its ${period} AI spend limit. Automatic customer replies have paused in draft mode until the next window or cap increase.`,
          500,
        ),
      };
    },
    mail: async (db, event) => {
      const p = payloadOf(event);
      const period = p.period === "monthly" ? "monthly" : "daily";
      return buildAdminAlertMail({
        db,
        type: "ai_budget_alert",
        emailType: "AiBudgetAlertEmail",
        subject: `AI ${period} budget limit reached`,
        heading: `AI ${period} budget cap reached`,
        body: `Your workspace reached its ${period} AI spend cap and switched automatic customer replies to draft mode. Teammates can still review drafts or raise the budget in Settings > AI Budget.`,
      });
    },
  },
  // Email-channel customer promised-reply breach update (#333).
  "conversation.breach_update_sent": {
    recipients: async () => ({ principalIds: [] }),
    direct: async (db, event) => {
      const [conv] = await db
        .select({
          channel: conversations.channel,
          visitorEmail: conversations.visitorEmail,
        })
        .from(conversations)
        .where(eq(conversations.id, event.entityId as ConversationId))
        .limit(1);
      return Boolean(conv?.channel === "email" && conv.visitorEmail);
    },
    mail: async (db, event) => {
      const [conv] = await db
        .select({
          id: conversations.id,
          channel: conversations.channel,
          subject: conversations.subject,
          visitorEmail: conversations.visitorEmail,
        })
        .from(conversations)
        .where(eq(conversations.id, event.entityId as ConversationId))
        .limit(1);
      if (!conv || conv.channel !== "email" || !conv.visitorEmail) {
        return undefined;
      }
      const mail = await buildAdminAlertMail({
        db,
        type: "promised_reply_breach",
        emailType: "PromisedReplyBreachEmail",
        subject: conv.subject
          ? `Re: ${conv.subject}`
          : "Quick update on your support request",
        heading: "We haven't forgotten your request",
        body: "We're taking a little longer than expected to reply, and your conversation is still with our team. We'll follow up as soon as we can.",
      });
      if (!mail) return undefined;
      return {
        ...mail,
        to: conv.visitorEmail,
        conversationId: conv.id,
      };
    },
  },
};

/** Helper to render webhook failing alert email (#330). */
export async function buildWebhookFailingMail(
  db: Database,
  event: DeliveryEvent,
): Promise<MailContent | undefined> {
  const [hook] = await db
    .select({ url: webhooks.url, failureCount: webhooks.failureCount })
    .from(webhooks)
    .where(
      and(
        eq(webhooks.id, event.entityId as typeof webhooks.$inferSelect.id),
        isNull(webhooks.deletedAt),
      ),
    )
    .limit(1);
  if (!hook) return undefined;
  const count = payloadOf(event).failureCount ?? String(hook.failureCount);
  const err = payloadOf(event).lastError ?? "Delivery failed";
  return buildAdminAlertMail({
    db,
    type: "webhook_failing",
    emailType: "WebhookFailingEmail",
    subject: `Webhook failing (${count} consecutive errors)`,
    heading: `Webhook endpoint failing`,
    body: `Deliveries to ${hook.url} have failed ${count} times in a row (${err}). Inspect delivery logs and replay missed events in Settings > API.`,
  });
}
