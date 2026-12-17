import { createHash } from "node:crypto";
import { and, eq, gt, or, sql } from "drizzle-orm";
import type { ConversationId, PrincipalId } from "@kaneo/ids";
import type { Database } from "../../../database/quills/client";
import { principal, settings } from "../../../database/quills/schema/auth";
import { emailLog } from "../../../database/quills/schema/email-log";
import { kvStore } from "../../../database/quills/schema/kv";
import { readSettingsKey } from "../../feedback/settings-json";
import { portalPaths } from "../../portal/paths";
import { parseJson } from "../../settings/area";
import { resolveFlags } from "../../settings/labs";
import { ackNextOpening } from "../../support/auto-ack-template";
import type { DeliveryEvent } from "../fanout";

export function openingMailId(event: DeliveryEvent) {
  if (event.type !== "conversation.email_received") return;
  const payload = event.payload as Record<string, string | undefined>;
  if (
    payload.opened !== "true" ||
    payload.automated ||
    payload.visibility === "private"
  )
    return;
  if (event.entityType === "conversation_message") return event.entityId;
  if (
    event.entityType === "conversation" &&
    payload.conversationId === event.entityId
  )
    return payload.messageId;
}

function ackKey(address: string) {
  return (
    "auto-ack:" +
    createHash("sha256").update(address.trim().toLowerCase()).digest("hex")
  );
}

export async function releaseAck(
  db: Database,
  conversationId: ConversationId,
  address: string,
) {
  await db
    .delete(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, ackKey(address)),
        sql`${kvStore.value}->>'conversationId'=${conversationId}`,
      ),
    );
}

async function recentAck(
  db: Database,
  conversationId: ConversationId,
  normalized: string,
  hours: number,
) {
  const [sent] = await db
    .select({ id: emailLog.id, conversationId: emailLog.conversationId })
    .from(emailLog)
    .where(
      and(
        eq(emailLog.emailType, "ConversationAutoAckEmail"),
        eq(emailLog.status, "sent"),
        or(
          eq(emailLog.conversationId, conversationId),
          and(
            eq(emailLog.address, normalized),
            gt(emailLog.createdAt, sql`now()-${hours}*interval '1 hour'`),
          ),
        ),
      ),
    )
    .limit(1);
  return sent;
}

// Claim a recipient before leaving the transaction. The durable delivery ledger still
// owns retries for the same conversation. Uncertain sends keep their reservation.
export async function reserveAck(
  db: Database,
  conversationId: ConversationId,
  principalId: PrincipalId,
  address: string,
  {
    hours,
    skipped,
  }: {
    hours: number;
    skipped?: (
      reason: "no_reply_address" | "cooldown" | "already_sent",
    ) => void;
  },
) {
  const normalized = address.trim().toLowerCase();
  if (
    /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounces?)([+._-].*)?@/.test(
      normalized,
    )
  ) {
    skipped?.("no_reply_address");
    return false;
  }
  const key = ackKey(normalized);
  const [claim] = await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key,
      principalId,
      value: { conversationId },
      expiresAt: sql`now()+${hours}*interval '1 hour'`,
    })
    .onConflictDoUpdate({
      target: [kvStore.workspaceId, kvStore.workspaceKey, kvStore.key],
      set: {
        principalId,
        value: { conversationId },
        expiresAt: sql`excluded.expires_at`,
      },
      setWhere: sql`${kvStore.expiresAt}<=now() or ${kvStore.value}->>'conversationId'=${conversationId}`,
    })
    .returning({ key: kvStore.key });
  if (!claim) {
    skipped?.("cooldown");
    return false;
  }
  const sent = await recentAck(db, conversationId, normalized, hours);
  if (sent) {
    await releaseAck(db, conversationId, address);
    skipped?.(
      sent.conversationId === conversationId ? "already_sent" : "cooldown",
    );
  }
  return !sent;
}

export async function ackVariablesFor(
  db: Database,
  conversation: {
    id: string;
    visitorPrincipalId: PrincipalId;
    subject: string | null;
  },
  workspace: { id: string; name: string },
  received: Date,
) {
  const [customer] = await db
    .select({ name: principal.displayName })
    .from(principal)
    .where(eq(principal.id, conversation.visitorPrincipalId))
    .limit(1);
  const [row] = await db
    .select({ flags: settings.featureFlags })
    .from(settings)
    .limit(1);
  const next = ackNextOpening(
    await readSettingsKey(db, "metadata", "officeHours"),
    received,
  );
  return {
    "customer.name": customer?.name ?? "",
    "workspace.name": workspace.name,
    "conversation.subject": conversation.subject ?? "",
    "conversation.reference": "#" + conversation.id.slice(-6).toUpperCase(),
    "officeHours.nextOpen": next,
    "helpCenter.url": resolveFlags(parseJson(row?.flags ?? null)).helpCenter
      ? portalPaths.helpCenter(workspace.id)
      : "",
  };
}
