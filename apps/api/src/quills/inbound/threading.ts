import {
  type ConversationId,
  type ConversationMessageId,
  type EmailMailboxId,
  fromUuid,
  toUuid,
} from "@kaneo/ids";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { conversationOutboundEmails } from "../../database/quills/schema/channel-identities";
import { ownMessageIds } from "../framework/signed";
import type { EmailAuth } from "./email-auth";
import { normalizeMessageId } from "./mime-parser";

export interface ThreadResolutionResult {
  conversationId: ConversationId;
  unverifiedSender: boolean;
}

function buildLookupChain(
  inReplyTo: string | null,
  references: readonly string[],
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const add = (id: string | null | undefined) => {
    const norm = normalizeMessageId(id);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      ordered.push(norm);
    }
  };
  add(inReplyTo);
  for (let i = references.length - 1; i >= 0; i--) {
    add(references[i]);
  }
  return ordered;
}

function domainOf(email: string | null | undefined): string | null {
  if (!email) return null;
  const idx = email.lastIndexOf("@");
  return idx > 0
    ? email
        .slice(idx + 1)
        .trim()
        .toLowerCase()
    : null;
}

async function hasPriorParticipant(
  db: Database,
  conversationId: ConversationId,
  sender: string,
): Promise<boolean> {
  const priorMsgs = await db
    .select({ metadata: conversationMessages.metadata })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(50);

  return priorMsgs.some(({ metadata }) => {
    const known = [...(metadata?.to ?? []), ...(metadata?.cc ?? [])];
    return known.some((e) => e.trim().toLowerCase() === sender);
  });
}

function isSameDomainDmarcVerified(
  sender: string,
  visitor: string | null,
  emailAuth: EmailAuth | null,
): boolean {
  if (emailAuth?.dmarc !== "pass") return false;
  const senderDomain = domainOf(sender);
  const visitorDomain = domainOf(visitor);
  return Boolean(
    senderDomain && visitorDomain && senderDomain === visitorDomain,
  );
}

/**
 * Verifies whether an incoming reply sender belongs on an existing thread (#301):
 * - Allowed if sender matches conversation `visitorEmail`, any prior message's `to`/`cc`
 *   participant, OR shares the visitor's domain with verified `dmarc === "pass"`.
 * - Otherwise still threads by RFC 5322 headers, flagging `unverifiedSender: true`
 *   (caller must NOT auto-CC an unverified sender!).
 */
async function evaluateSenderVerification(
  db: Database,
  args: {
    conversationId: ConversationId;
    senderEmail: string | null;
    emailAuth: EmailAuth | null;
    ownAddresses: ReadonlySet<string>;
    isSent: boolean;
  },
): Promise<boolean> {
  if (!args.senderEmail) return true;
  const sender = args.senderEmail.trim().toLowerCase();
  if (args.ownAddresses.has(sender)) {
    // Only trust our own mailbox address when in the Sent folder or DMARC passes;
    // never fall through to hasPriorParticipant since our address appears in prior To: headers.
    return !(args.isSent || args.emailAuth?.dmarc === "pass");
  }

  const [conv] = await db
    .select({ visitorEmail: conversations.visitorEmail })
    .from(conversations)
    .where(eq(conversations.id, args.conversationId))
    .limit(1);
  const visitor = conv?.visitorEmail?.trim().toLowerCase() ?? null;
  if (visitor === sender) return false;
  if (await hasPriorParticipant(db, args.conversationId, sender)) return false;
  return !isSameDomainDmarcVerified(sender, visitor, args.emailAuth);
}

async function followMergedConversation(
  db: Database,
  startId: ConversationId,
): Promise<ConversationId> {
  const result = await db.execute<{ id: string }>(sql`
    WITH RECURSIVE chain(id, merged_into, depth) AS (
      SELECT id, merged_into_conversation_id, 0
      FROM quills.conversations
      WHERE id = ${toUuid(startId)}::uuid
      UNION ALL
      SELECT c.id, c.merged_into_conversation_id, ch.depth + 1
      FROM quills.conversations c
      JOIN chain ch ON c.id = ch.merged_into
      WHERE ch.merged_into IS NOT NULL AND ch.depth < 5
    )
    SELECT id FROM chain ORDER BY depth DESC LIMIT 1
  `);
  const top = result.rows[0]?.id;
  return top ? (fromUuid("conversation", top) as ConversationId) : startId;
}

async function findConversationByMessageHeaders(
  db: Database,
  mailboxId: EmailMailboxId,
  chain: readonly string[],
  candidates: readonly string[],
): Promise<ConversationId | null> {
  const ours = ownMessageIds(candidates) as ConversationMessageId[];
  const [msgMatch] = await db
    .select({ conversationId: conversationMessages.conversationId })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.mailboxId, mailboxId),
        isNull(conversationMessages.deletedAt),
        or(
          inArray(conversationMessages.rfcMessageId, [...chain]),
          inArray(
            sql`lower(${conversationMessages.metadata}->>'emailMessageId')`,
            [...candidates],
          ),
          ours.length
            ? and(
                inArray(conversationMessages.id, ours),
                eq(conversationMessages.isInternal, false),
              )
            : undefined,
        ),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(1);
  if (msgMatch) return msgMatch.conversationId;

  const [outboundMatch] = await db
    .select({ conversationId: conversationOutboundEmails.conversationId })
    .from(conversationOutboundEmails)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationOutboundEmails.conversationId),
    )
    .where(
      and(
        eq(conversations.mailboxId, mailboxId),
        inArray(sql`lower(${conversationOutboundEmails.messageId})`, [
          ...candidates,
        ]),
      ),
    )
    .limit(1);
  return outboundMatch?.conversationId ?? null;
}

/**
 * Strict RFC 5322 header-only threading scoped by `mailboxId` (#301).
 * NEVER threads by Subject or provider `threadId` alone — identical subjects without
 * shared `In-Reply-To`/`References` always start separate conversations.
 */
export async function resolveMailboxThread(
  db: Database,
  input: {
    mailboxId: EmailMailboxId;
    inReplyTo: string | null;
    references: readonly string[];
    senderEmail: string | null;
    emailAuth: EmailAuth | null;
    ownAddresses: ReadonlySet<string>;
    isSent?: boolean;
  },
): Promise<ThreadResolutionResult | null> {
  const chain = buildLookupChain(input.inReplyTo, input.references);
  if (!chain.length) return null;

  const candidates = [...chain, ...chain.map((id) => `<${id}>`)];
  const matched = await findConversationByMessageHeaders(
    db,
    input.mailboxId,
    chain,
    candidates,
  );
  if (!matched) return null;

  const conversationId = await followMergedConversation(db, matched);
  const unverifiedSender = await evaluateSenderVerification(db, {
    conversationId,
    senderEmail: input.senderEmail,
    emailAuth: input.emailAuth,
    ownAddresses: input.ownAddresses,
    isSent: Boolean(input.isSent),
  });
  return { conversationId, unverifiedSender };
}
