import { dropBlockedEmail } from "../support/email-domain-policy";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
import { contactIdentities } from "../../database/quills/schema/contact-identities";
import {
  conversationFollowers,
  conversationMessages,
  conversationParticipants,
  conversations,
} from "../../database/quills/schema/conversation";
import { files } from "../../database/quills/schema/files";
import { looksLikeSpam } from "../feedback/content-checks";
import { isSpamBlocked, isTrustedSender } from "../framework/anti-spam";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  downloadResendAttachment,
  fetchReceivedEmail,
  findWorkspaceTeammateByEmail,
  ownMessageIds,
  replyAddressConversation,
  replyAddressPost,
  resendInbound,
  storeInboundEmailAttachments,
  type ReceivedEmailAttachmentInput,
  type StoredInboundFile,
} from "../framework/signed";
import { commentByMail } from "./post-reply";
import { preview } from "../support/conversation-model";
import { trustedEmailAuth } from "./email-auth";
import { reopened } from "../support/conversation-ops";
import { reopenLinkedTicketsForConversation } from "../integrations/work-item-graph";
import { parseForwardedEmail, parseMailboxList } from "./forward-parser";
import {
  extractDataUriImages,
  normalizeContentId,
  rewriteCidToQuillsFiles,
  sanitizeInboundHtml,
} from "./html-media";
import { detectAutomatedEmail } from "./automated";
import { readReopenPolicy } from "../support/support-settings";

// POST /quills-public/signed/chat/email/inbound: mail that Resend received for a workspace address
// on EMAIL_INBOUND_DOMAIN (`<workspace slug>@domain` or `<slug>+tag@domain`).
// Supports:
// - Standard customer emails & threaded replies (including CC'd participants).
// - Teammate-forwarded customer emails (#325): sets original customer as requester, adds teammate
//   to conversation_followers, saves preamble as an internal note, preserves CCs, flags
//   forward_parse_failed when Outlook/client stripped the original email address.
// - Inline images & attachments (#326): downloads attachments + extracts base64 data URIs outside
//   DB transactions, uploads to object storage, rewrites cid: references to quills-file://<id>.

type ConversationId = (typeof conversations.$inferSelect)["id"];
type MessageId = (typeof conversationMessages.$inferSelect)["id"];
type PrincipalId = (typeof principal.$inferSelect)["id"];

const MAX_REFERENCES = 20;
const header = z.string().max(100_000);
const inboundAttachmentInput = z.object({
  id: z.string().max(200).optional(),
  filename: z.string().max(255).default("attachment"),
  content_type: z.string().max(255).optional(),
  contentType: z.string().max(255).optional(),
  content_id: z.string().max(255).optional(),
  contentId: z.string().max(255).optional(),
  content_disposition: z.string().max(64).optional(),
  disposition: z.string().max(64).optional(),
  content_base64: z.string().max(14_000_000).optional(),
  download_url: z.string().max(2048).optional(),
});
const received = z.object({
  type: z.string().max(64),
  data: z
    .object({
      email_id: z.string().max(200).optional(),
      from: z.string().max(998).optional(),
      to: z.array(z.string().max(998)).max(1000).optional(),
      cc: z.array(z.string().max(998)).max(100).optional(),
      subject: z.string().max(998).optional(),
      text: z.string().max(100_000).optional(),
      html: z.string().max(300_000).optional(),
      message_id: z.string().max(998).optional(),
      attachments: z.array(inboundAttachmentInput).max(20).optional(),
      headers: z
        .union([
          z
            .record(z.string().max(100), header)
            .refine((value) => Object.keys(value).length <= 1000),
          z
            .array(z.object({ name: z.string().max(100), value: header }))
            .max(1000),
        ])
        .optional(),
    })
    .default({}),
});
type Received = z.output<typeof received>["data"];

function readHeaders(headers: Received["headers"], name: string): string[] {
  if (!headers) return [];
  const entries = Array.isArray(headers)
    ? headers.map((entry) => [entry.name, entry.value] as const)
    : Object.entries(headers);
  return entries
    .filter(([key]) => key.toLowerCase() === name)
    .map(([, value]) => value);
}
const readHeader = (headers: Received["headers"], name: string) =>
  readHeaders(headers, name)[0];

function mailbox(value: string | undefined) {
  const match = /^\s*(?:"?([^"<]*)"?\s*)?<([^<>\s]+@[^<>\s]+)>\s*$/.exec(
    value ?? "",
  );
  const address = (match?.[2] ?? value ?? "").trim().toLowerCase();
  if (!/^[^\s@<>]{1,64}@[^\s@<>]{1,255}$/.test(address)) return null;
  return { address, name: match?.[1]?.trim() || address.split("@")[0]! };
}
const messageIds = (value: string | undefined) =>
  (value?.match(/<[^<>\s]{1,900}>/g) ?? []).slice(0, MAX_REFERENCES);

/** Follow a merged tombstone chain (bounded) to the surviving contact principal. */
async function resolveSurvivingPrincipal(
  db: Database,
  principalId: (typeof principal.$inferSelect)["id"],
) {
  let currentId = principalId;
  for (let hop = 0; hop < 5; hop++) {
    const [row] = await db
      .select({
        id: principal.id,
        blockedAt: principal.blockedAt,
        mergedInto: principal.mergedIntoPrincipalId,
      })
      .from(principal)
      .where(eq(principal.id, currentId))
      .limit(1);
    if (!row) return null;
    if (!row.mergedInto) return row.blockedAt ? null : row.id;
    currentId = row.mergedInto;
  }
  return null;
}

function fileFamily(type: string) {
  return type.startsWith("image/")
    ? ("image" as const)
    : type.startsWith("video/")
      ? ("video" as const)
      : type.startsWith("audio/")
        ? ("audio" as const)
        : type === "application/pdf"
          ? ("pdf" as const)
          : type === "text/csv"
            ? ("csv" as const)
            : type.startsWith("text/")
              ? ("text" as const)
              : ("other" as const);
}

/** The sender's customer profile and principal, created on first mail. Null when it is blocked. */
async function senderPrincipal(
  db: Database,
  sender: { address: string; name: string },
) {
  // Multi-identity resolution (#310): check secondary/merged emails in contact_identities first.
  const [linked] = await db
    .select({ principalId: contactIdentities.principalId })
    .from(contactIdentities)
    .where(
      and(
        eq(contactIdentities.kind, "email"),
        sql`lower(${contactIdentities.value}) = ${sender.address}`,
      ),
    )
    .limit(1);
  if (linked) {
    return resolveSurvivingPrincipal(db, linked.principalId);
  }
  // Chat-to-email continuation (#319): anonymous widget visitors store verified email on principal.contactEmail.
  const [byContactEmail] = await db
    .select({ id: principal.id })
    .from(principal)
    .where(
      and(
        sql`lower(${principal.contactEmail}) = ${sender.address}`,
        isNull(principal.mergedIntoPrincipalId),
      ),
    )
    .limit(1);
  if (byContactEmail) {
    return resolveSurvivingPrincipal(db, byContactEmail.id);
  }
  const find = async () =>
    (
      await db
        .select({ id: customer.id })
        .from(customer)
        .where(sql`lower(${customer.email}) = ${sender.address}`)
        .limit(1)
    )[0];
  if (!(await find()))
    await db
      .insert(customer)
      .values({
        name: sender.name.slice(0, 200),
        email: sender.address,
        emailVerified: false,
      })
      .onConflictDoNothing();
  const identity = (await find())!;
  await db
    .insert(principal)
    .values({
      userId: identity.id,
      role: "user",
      type: "user",
      displayName: sender.name.slice(0, 200),
      createdAt: new Date(),
    })
    .onConflictDoNothing();
  const [person] = await db
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.userId, identity.id))
    .limit(1);
  return person ? resolveSurvivingPrincipal(db, person.id) : null;
}

/** Finds or provisions the Quills teammate principal for a verified workspace member. */
async function teammatePrincipal(
  db: Database,
  teammate: { userId: string; name: string },
): Promise<PrincipalId> {
  const find = async () =>
    (
      await db
        .select({ id: principal.id })
        .from(principal)
        .where(eq(principal.kaneoUserId, teammate.userId))
        .limit(1)
    )[0];
  const existing = await find();
  if (existing) return existing.id;
  await db
    .insert(principal)
    .values({
      kaneoUserId: teammate.userId,
      role: "member",
      type: "user",
      displayName: teammate.name.slice(0, 200),
      createdAt: new Date(),
    })
    .onConflictDoNothing();
  return (await find())!.id;
}

interface CalledInboundData {
  text: string | null;
  html: string | null;
  cc: string[];
  headers: Received["headers"];
  teammate: { userId: string; name: string } | null;
  rfc822Text: string | null;
  storedFiles: StoredInboundFile[];
  dataImagePlaceholders: { placeholder: string; storageKey: string }[];
}

const inbound = defineQuillsRoute({
  audience: "signed",
  verifier: resendInbound,
  method: "post",
  path: "/chat/email/inbound",
  operationId: "receiveQuillsInboundEmail",
  summary: "Receive a mail for a workspace address (Resend inbound webhook)",
  description: [
    "Receives mail that Resend accepted for a workspace address and stores it as a support conversation message, or as a feedback comment when it answers a post notification.",
    "Not called with a session or API key: Resend signs each request the Svix way, with `webhook-id`, `webhook-timestamp` (Unix seconds, within 5 minutes of the server's clock) and `webhook-signature` headers (`svix-` names are also accepted). The signature is the base64 HMAC-SHA256 of `{webhook-id}.{webhook-timestamp}.{raw body}`, keyed with EMAIL_INBOUND_SIGNING_SECRET.",
    "Answers 404 while EMAIL_INBOUND_SIGNING_SECRET or EMAIL_INBOUND_DOMAIN is unset, or when no `to` address on EMAIL_INBOUND_DOMAIN names a workspace by slug or ID (`<workspace>@domain` or `<workspace>+tag@domain`).",
    "The JSON body is Resend's `email.received` event: `{ type, data: { email_id, from, to, cc, subject, text, html, message_id, attachments, headers } }`. Other event types are acknowledged as `ignored`.",
    "When the event carries no text or HTML, the mail is fetched from Resend's Received Emails API; a failure there answers 500 so Resend delivers again. Up to 10 attachments and inline images (10 MB each, 25 MB per mail) are stored as files, and the HTML is sanitized with its inline images pointed at the stored files.",
    "A mail sent to a post's signed reply address becomes a comment by the subscribed customer who sent it, under the workspace's moderation rules. Other mail joins an email or messenger conversation when it's sent to that conversation's signed reply address, or when its In-Reply-To or References header names an earlier message of it; the sender must be the conversation's requester or a CC'd participant. Otherwise it opens a new email conversation for the sender, whose customer profile is found by email or created unverified; mail that looks like spam opens the conversation closed as spam.",
    "A customer mail forwarded by a workspace teammate, when the receiving server's Authentication-Results header (trusted through EMAIL_INBOUND_AUTHSERV_ID) reports a DMARC pass, opens the conversation for the original customer, adds the teammate as a follower and saves their note as an internal note.",
    "A reply reopens a closed conversation and the solved or closed tickets linked to it, or starts a follow-up conversation when the workspace's reopen policy says so; automated mail (out-of-office replies, bounces) and conversations closed as spam stay closed.",
    "A repeated Message-ID, or a `webhook-id` already processed in the last 30 days, answers `duplicate`. Records a `conversation.email_received` event for a stored message, or a `comment.created` event for a comment.",
  ].join(" "),
  action: "create",
  body: received,
  response: z.object({
    status: z
      .enum([
        "received",
        "duplicate",
        "ignored",
        "empty",
        "rejected",
        "blocked",
        "from_mismatch",
      ])
      .openapi({
        description:
          "What happened to the mail. `received`: stored as a conversation message or a comment; `duplicate`: already stored, or this delivery was already processed; `ignored`: not an `email.received` event; `empty`: no text to store; `rejected`: the From address can't be read, or the post of a reply is deleted, locked, merged or not published; `blocked`: the sender, their domain or the forwarded customer is blocked; `from_mismatch`: the sender isn't a participant of the conversation, or doesn't follow the post they replied to.",
        example: "received",
      }),
    messageId: z.string().nullable().openapi({
      description:
        "ID of the stored conversation message (TypeID). Null unless `status` is `received` and the mail became a message.",
      example: "conversation_msg_01m8rz8mp3eshrhd2yvprvnnzq",
    }),
    opened: z.boolean().optional().openapi({
      description: "Whether this mail opened a new conversation.",
      example: true,
    }),
    automated: z.boolean().optional().openapi({
      description:
        "Whether the receiving service suppressed an automatic reply.",
      example: false,
    }),
    commentId: z.string().nullable().optional().openapi({
      description:
        "ID of the feedback comment that a reply to a post notification became (TypeID). Present only in that case.",
      example: "post_comment_01m8rz8mp3eshrhd1wpq1mqfd9",
    }),
  }),
  responseDescription:
    "What happened to the mail. A refused mail is acknowledged so the provider stops retrying.",
  replay: { status: "duplicate", messageId: null },
  errors: {
    409: "Another copy of this new mail is being stored at the same moment; nothing was saved, and a retry finds the stored mail",
  },
  prepare: async ({ workspaceId, body }) => ({
    workspaceId,
    isReceived: body.type === "email.received",
    rawEmailId:
      body.type === "email.received" ? (body.data.email_id ?? null) : null,
    shouldFetchBody:
      body.type === "email.received" && !body.data.text && !body.data.html,
    from: body.data.from ?? null,
    rawHtml: body.data.html ?? null,
    rawAttachments: body.data.attachments ?? [],
  }),
  // No transaction is open: Resend fetch, teammate membership check, and object storage uploads.
  call: async (prep): Promise<CalledInboundData | null> => {
    if (!prep.isReceived) return null;
    const fetched =
      prep.shouldFetchBody && prep.rawEmailId
        ? await fetchReceivedEmail(prep.rawEmailId)
        : null;
    const sender = mailbox(prep.from ?? undefined);
    const teammate = sender
      ? await findWorkspaceTeammateByEmail(prep.workspaceId, sender.address)
      : null;

    const rawHtml = fetched?.html ?? prep.rawHtml ?? null;
    const mappedPrepAttachments: ReceivedEmailAttachmentInput[] =
      prep.rawAttachments.map((a) => ({
        id: a.id,
        filename: a.filename,
        contentType:
          a.content_type ?? a.contentType ?? "application/octet-stream",
        contentId: a.content_id ?? a.contentId,
        disposition: a.content_disposition ?? a.disposition,
        contentBase64: a.content_base64,
        downloadUrl: a.download_url,
      }));
    // Resend's webhook already lists attachment metadata; prefer fetched descriptors when present
    // rather than concatenating both lists (which duplicated every attachment).
    const rawAttachments: ReceivedEmailAttachmentInput[] =
      fetched?.attachments && fetched.attachments.length > 0
        ? fetched.attachments
        : mappedPrepAttachments;

    let rfc822Text: string | null = null;
    const uploadQueue: {
      filename: string;
      contentType: string;
      bytes: Uint8Array;
      contentId: string | null;
      inline: boolean;
      placeholder?: string;
    }[] = [];

    for (const att of rawAttachments.slice(0, 10)) {
      const bytes = await downloadResendAttachment(prep.rawEmailId ?? "", att);
      if (!bytes) continue;
      if (
        att.contentType.toLowerCase().startsWith("message/rfc822") &&
        !rfc822Text
      ) {
        rfc822Text = Buffer.from(bytes).toString("utf8");
        continue;
      }
      const cid = normalizeContentId(att.contentId);
      const isInline =
        Boolean(cid) || (att.disposition ?? "").toLowerCase() === "inline";
      uploadQueue.push({
        filename: att.filename,
        contentType: att.contentType,
        bytes,
        contentId: cid,
        inline: isInline,
      });
    }

    let htmlForStore: string | null = null;
    const dataImagePlaceholders: { placeholder: string; storageKey: string }[] =
      [];
    if (rawHtml) {
      const extracted = extractDataUriImages(rawHtml);
      htmlForStore = sanitizeInboundHtml(extracted.text);
      for (const img of extracted.images) {
        uploadQueue.push({
          filename: img.filename,
          contentType: img.contentType,
          bytes: img.bytes,
          contentId: null,
          inline: true,
          placeholder: img.placeholder,
        });
      }
    }

    const storedFiles = await storeInboundEmailAttachments(
      prep.workspaceId,
      uploadQueue,
    );
    for (const stored of storedFiles) {
      if (stored.placeholder) {
        dataImagePlaceholders.push({
          placeholder: stored.placeholder,
          storageKey: stored.storageKey,
        });
      }
    }

    return {
      text: fetched?.text ?? null,
      html: htmlForStore,
      cc: fetched?.cc ?? [],
      headers: fetched?.headers ?? undefined,
      teammate,
      rfc822Text,
      storedFiles,
      dataImagePlaceholders,
    };
  },
  event: (_input, result) =>
    result.status === "received" &&
    (result.commentId
      ? {
          type: "comment.created",
          entityType: "comment",
          entityId: result.commentId,
        }
      : result.messageId !== null && {
          type: "conversation.email_received",
          entityType: "conversation_message",
          entityId: result.messageId,
          payload: {
            opened: String(Boolean(result.opened)),
            ...(result.automated ? { automated: "true" } : {}),
          },
        }),
  handler: async ({ db, body, called, workspaceId }) => {
    const answer = (
      status:
        | "duplicate"
        | "ignored"
        | "empty"
        | "rejected"
        | "blocked"
        | "from_mismatch",
    ) => ({ status, messageId: null });
    if (body.type !== "email.received") return answer("ignored");
    const data = body.data;
    const sender = mailbox(data.from);
    if (!sender) return answer("rejected");
    // Email-domain blocklist (#320) runs before creating any customer row or conversation.
    if (
      (await dropBlockedEmail(db, sender.address, "resend")) ||
      (await isSpamBlocked(db, { email: sender.address })).blocked
    ) {
      return answer("blocked");
    }

    const hasDataHeaders =
      data.headers !== undefined &&
      (Array.isArray(data.headers)
        ? data.headers.length > 0
        : Object.keys(data.headers).length > 0);
    const effectiveHeaders = hasDataHeaders ? data.headers : called?.headers;
    const rawText = (called?.text ?? data.text ?? "").trim();
    const rawHtml =
      called?.html ?? (data.html ? sanitizeInboundHtml(data.html) : null);
    if (!rawText && !rawHtml) return answer("empty");

    const emailMessageId = (
      messageIds(readHeader(effectiveHeaders, "message-id"))[0] ??
      data.message_id ??
      data.email_id
    )?.slice(0, 998);

    // Post notification reply path
    const postId = replyAddressPost(data.to ?? [], workspaceId);
    if (postId) {
      const reply = await commentByMail(db, {
        postId: postId as never,
        address: sender.address,
        text: rawText.slice(0, 10_000),
        emailMessageId,
      });
      return reply.status === "received"
        ? {
            status: "received" as const,
            messageId: null,
            commentId: reply.commentId,
          }
        : answer(reply.status);
    }

    if (emailMessageId) {
      const [seen] = await db
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(
          sql`${conversationMessages.metadata} ->> 'emailMessageId' = ${emailMessageId}`,
        )
        .limit(1);
      if (seen) return answer("duplicate");
    }

    const authHeaders = readHeaders(effectiveHeaders, "authentication-results");
    const emailAuth =
      authHeaders.length > 0
        ? trustedEmailAuth(
            authHeaders,
            process.env.EMAIL_INBOUND_AUTHSERV_ID ?? "",
          )
        : null;

    // Detect whether this email is automated (OOO/bounce/auto-reply) for #311/#331 metadata
    const plainFallback =
      rawText || (rawHtml ? rawHtml.replace(/<[^>]+>/g, " ").trim() : "");
    const automated = detectAutomatedEmail({
      from: data.from,
      subject: data.subject,
      body: plainFallback,
      headers: effectiveHeaders,
    });

    // Resolve existing thread BEFORE evaluating teammate forwarding so replies to existing
    // threads can never hijack requester attribution or inject forged internal notes (#325).
    const references = [
      ...messageIds(readHeader(effectiveHeaders, "in-reply-to")),
      ...messageIds(readHeader(effectiveHeaders, "references")),
    ].slice(0, MAX_REFERENCES);
    const threadColumns = {
      id: conversations.id,
      status: conversations.status,
      endReason: conversations.endReason,
      mergedIntoConversationId: conversations.mergedIntoConversationId,
      visitorPrincipalId: conversations.visitorPrincipalId,
      waitingSince: conversations.waitingSince,
      resolvedAt: conversations.resolvedAt,
      updatedAt: conversations.updatedAt,
      lastMessageAt: conversations.lastMessageAt,
      reopenedCount: conversations.reopenedCount,
    };
    // The signed reply address of an email or messenger conversation first (#319): routes without any header.
    const addressed = replyAddressConversation(data.to ?? [], workspaceId);
    const [byAddress] = addressed
      ? await db
          .select(threadColumns)
          .from(conversations)
          .where(
            and(
              eq(conversations.id, addressed as ConversationId),
              inArray(conversations.channel, ["email", "messenger"]),
            ),
          )
          .for("update")
      : [];

    const ours = ownMessageIds(references) as MessageId[];
    let [thread] = byAddress
      ? [byAddress]
      : references.length
        ? await db
            .select(threadColumns)
            .from(conversationMessages)
            .innerJoin(
              conversations,
              eq(conversations.id, conversationMessages.conversationId),
            )
            .where(
              and(
                inArray(conversations.channel, ["email", "messenger"]),
                or(
                  inArray(
                    sql<string>`${conversationMessages.metadata} ->> 'emailMessageId'`,
                    references,
                  ),
                  ours.length
                    ? and(
                        inArray(conversationMessages.id, ours),
                        eq(conversationMessages.senderType, "agent"),
                        eq(conversationMessages.isInternal, false),
                      )
                    : undefined,
                ),
              ),
            )
            .limit(1)
            .for("update")
        : [];
    // Follow merged conversations (#322) so customer replies land on the surviving thread.
    for (let hop = 0; hop < 5 && thread?.mergedIntoConversationId; hop++) {
      const [surviving] = await db
        .select(threadColumns)
        .from(conversations)
        .where(eq(conversations.id, thread.mergedIntoConversationId))
        .limit(1)
        .for("update");
      if (!surviving) break;
      thread = surviving;
    }

    // Gather CC headers from webhook, Resend fetch, and raw Cc header
    const ccHeaderValues = [
      ...(data.cc ?? []),
      ...(called?.cc ?? []),
      ...readHeaders(effectiveHeaders, "cc"),
    ];

    // Check for teammate-forwarded customer email (#325) on NEW conversations only.
    // Fail CLOSED: requires verified active teammate AND trusted DMARC=pass authentication.
    const isAuthenticatedTeammateForward =
      !thread &&
      Boolean(called?.teammate) &&
      emailAuth !== null &&
      emailAuth.dmarc === "pass";
    const forwardParsed = isAuthenticatedTeammateForward
      ? parseForwardedEmail({
          subject: data.subject,
          text: rawText,
          html: rawHtml ?? undefined,
          cc: ccHeaderValues,
          rfc822Text: called?.rfc822Text ?? undefined,
        })
      : null;

    const effectiveRequester =
      forwardParsed?.isForward && forwardParsed.requester
        ? forwardParsed.requester
        : sender;
    if (
      effectiveRequester.address !== sender.address &&
      ((await dropBlockedEmail(db, effectiveRequester.address, "resend")) ||
        (await isSpamBlocked(db, { email: effectiveRequester.address }))
          .blocked)
    ) {
      return answer("blocked");
    }
    const effectiveSubject = forwardParsed?.isForward
      ? forwardParsed.subject
      : data.subject?.slice(0, 500) || null;
    const effectiveBody = (
      forwardParsed?.isForward && forwardParsed.forwardedBody
        ? forwardParsed.forwardedBody
        : plainFallback
    ).slice(0, 10_000);
    if (!effectiveBody) return answer("empty");

    const requesterId = await senderPrincipal(db, effectiveRequester);
    if (!requesterId) return answer("blocked");
    if ((await isSpamBlocked(db, { principalId: requesterId })).blocked) {
      return answer("blocked");
    }

    // Allow replies from the conversation's requester OR any CC'd participant (#325).
    let senderId = requesterId;
    if (thread && thread.visitorPrincipalId !== requesterId) {
      const actualSenderId = await senderPrincipal(db, sender);
      const [participantRow] = actualSenderId
        ? await db
            .select({ principalId: conversationParticipants.principalId })
            .from(conversationParticipants)
            .where(
              and(
                eq(conversationParticipants.conversationId, thread.id),
                eq(conversationParticipants.principalId, actualSenderId),
              ),
            )
            .limit(1)
        : [];
      if (!participantRow || !actualSenderId) return answer("from_mismatch");
      senderId = actualSenderId;
    }

    const now = new Date();
    const isSpamThread = Boolean(thread && thread.endReason === "spam");
    let spawnFollowUpFrom: ConversationId | null = null;
    let activeThread: typeof thread | undefined = thread;
    if (
      thread &&
      thread.status === "closed" &&
      !isSpamThread &&
      !automated.isAutomated
    ) {
      const policy = await readReopenPolicy(db);
      const closedAt =
        thread.resolvedAt ?? thread.updatedAt ?? thread.lastMessageAt;
      const outsideWindow =
        policy.mode === "never_link_new" ||
        (policy.mode === "within_days" &&
          closedAt !== null &&
          now.getTime() - closedAt.getTime() >
            policy.windowDays * 24 * 60 * 60 * 1000);
      if (outsideWindow) {
        spawnFollowUpFrom = thread.id;
        activeThread = undefined;
      }
    }

    const [spamCfg] = !activeThread
      ? await db
          .select({ spamFilterConfig: settings.spamFilterConfig })
          .from(settings)
          .limit(1)
      : [];
    const quarantined =
      !activeThread &&
      !forwardParsed?.isForward &&
      !isTrustedSender(spamCfg?.spamFilterConfig, effectiveRequester.address) &&
      looksLikeSpam(`${effectiveSubject ?? ""}\n${effectiveBody}`);

    const conversation =
      activeThread ??
      (
        await db
          .insert(conversations)
          .values({
            visitorPrincipalId: requesterId,
            channel: "email",
            source: "email",
            status: quarantined ? "closed" : "open",
            ...(quarantined
              ? {
                  endReason: "spam",
                  spamReason: "heuristic",
                  resolvedAt: now,
                }
              : {}),
            subject:
              (spawnFollowUpFrom && effectiveSubject
                ? `Follow-up: ${effectiveSubject}`
                : effectiveSubject
              )?.slice(0, 500) || null,
            visitorEmail: effectiveRequester.address,
            waitingSince: now,
            promisedReplyAt: !quarantined
              ? await (async () => {
                  const { getWaitTimeEstimate } =
                    await import("../support/wait-estimate");
                  const wait = await getWaitTimeEstimate(db, {
                    allowCacheWrite: true,
                  });
                  if (!wait || wait.medianMinutes <= 0) return null;
                  const budgetMinutes = Math.min(
                    48 * 60,
                    Math.max(60, Math.ceil(wait.medianMinutes * 2)),
                  );
                  return new Date(now.getTime() + budgetMinutes * 60_000);
                })()
              : null,
            forwardParseFailed: Boolean(forwardParsed?.parseFailed),
          })
          .returning(threadColumns)
      )[0]!;

    if (spawnFollowUpFrom) {
      await db.insert(conversationMessages).values({
        conversationId: conversation.id,
        senderType: "system",
        isInternal: true,
        content: `Follow-up to closed conversation ${spawnFollowUpFrom}.`,
        metadata: {
          systemKind: "follow_up_created",
          previousConversationId: spawnFollowUpFrom,
        },
      });
    }

    // Register any uploaded inbound email files (#326)
    const cidToFileId = new Map<string, string>();
    const storageKeyToFileId = new Map<string, string>();
    const insertedFiles: {
      id: string;
      name: string;
      contentType: string;
      size: number;
      family: ReturnType<typeof fileFamily>;
      inline: boolean;
      contentId: string | null;
    }[] = [];

    for (const stored of called?.storedFiles ?? []) {
      const family = fileFamily(stored.contentType);
      const [fileRow] = await db
        .insert(files)
        .values({
          storageKey: stored.storageKey,
          name: stored.name,
          contentType: stored.contentType,
          declaredType: stored.contentType,
          family,
          size: stored.size,
          sha256: stored.sha256,
          source: "email",
          uploadedById: senderId,
          previewStatus: "none",
          attachedAt: now,
        })
        .onConflictDoNothing()
        .returning({ id: files.id });
      const fileId = fileRow?.id;
      if (!fileId) continue;
      storageKeyToFileId.set(stored.storageKey, fileId);
      if (stored.contentId) cidToFileId.set(stored.contentId, fileId);
      insertedFiles.push({
        id: fileId,
        name: stored.name,
        contentType: stored.contentType,
        size: stored.size,
        family,
        inline: stored.inline,
        contentId: stored.contentId,
      });
    }

    // Rewrite cid: and base64 placeholders in sanitized HTML to quills-file://<fileId> (#326)
    let resolvedHtml = rawHtml;
    if (resolvedHtml) {
      if (cidToFileId.size > 0) {
        resolvedHtml = rewriteCidToQuillsFiles(resolvedHtml, cidToFileId).html;
      }
      for (const item of called?.dataImagePlaceholders ?? []) {
        const fid = storageKeyToFileId.get(item.storageKey);
        if (fid) {
          resolvedHtml = resolvedHtml.replaceAll(
            item.placeholder,
            `quills-file://${fid}`,
          );
        }
      }
    }

    const messageContent = effectiveBody;
    const messageAttachments = insertedFiles.map((f) => ({
      url: `quills-file://${f.id}`,
      name: f.name,
      contentType: f.contentType,
      size: f.size,
      fileId: f.id,
      family: f.family,
      ...(f.inline ? { inline: true } : {}),
      ...(f.contentId ? { contentId: f.contentId } : {}),
    }));

    const ccMailboxes = forwardParsed
      ? forwardParsed.cc
      : parseMailboxList(ccHeaderValues);
    const inboundAddresses = new Set(
      (data.to ?? [])
        .map((a) => mailbox(a)?.address)
        .filter((a): a is string => Boolean(a)),
    );
    const filteredCc = ccMailboxes.filter(
      (c) =>
        c.address !== effectiveRequester.address &&
        c.address !== sender.address &&
        !inboundAddresses.has(c.address),
    );

    const [message] = await db
      .insert(conversationMessages)
      .values({
        conversationId: conversation.id,
        principalId: senderId,
        senderType: "visitor",
        content: messageContent,
        attachments: messageAttachments,
        metadata: {
          source: "email",
          ...(emailMessageId && { emailMessageId }),
          ...(emailAuth && { emailAuth }),
          ...(resolvedHtml &&
            !(forwardParsed?.isForward && forwardParsed.preamble.trim()) && {
              htmlBody: resolvedHtml.slice(0, 50_000),
            }),
          ...(filteredCc.length > 0 && {
            cc: filteredCc.map((c) => c.address),
          }),
          ...(forwardParsed?.isForward && {
            forwardedByEmail: sender.address,
            forwardFormat: forwardParsed.format,
          }),
          ...((automated.isAutomated || automated.suppressAutoAck) && {
            automated: true,
            automatedReason: automated.reason,
          }),
        },
      })
      .onConflictDoNothing()
      .returning({
        id: conversationMessages.id,
        createdAt: conversationMessages.createdAt,
      });

    if (!message) {
      if (!activeThread)
        throw new HTTPException(409, {
          message: "A copy of this mail is being stored",
        });
      return answer("duplicate");
    }
    // Bind inserted file rows to the persisted message
    if (insertedFiles.length > 0) {
      await db
        .update(files)
        .set({ messageId: message.id, attachedAt: message.createdAt })
        .where(
          and(
            inArray(
              files.id,
              insertedFiles.map((f) => f.id as typeof files.$inferSelect.id),
            ),
            isNull(files.deletedAt),
          ),
        );
    }

    // Preserve CC recipients in conversation_participants so replies include them & they can reply (#325)
    for (const ccPerson of filteredCc.slice(0, 15)) {
      const ccPrincipal = await senderPrincipal(db, ccPerson);
      if (ccPrincipal && ccPrincipal !== conversation.visitorPrincipalId) {
        await db
          .insert(conversationParticipants)
          .values({
            conversationId: conversation.id,
            principalId: ccPrincipal,
          })
          .onConflictDoNothing();
      }
    }

    // For a teammate forward (#325): add the forwarder to conversation_followers and save preamble as an internal note
    if (forwardParsed?.isForward && called?.teammate) {
      const forwarderPrincipal = await teammatePrincipal(db, called.teammate);
      await db
        .insert(conversationFollowers)
        .values({
          conversationId: conversation.id,
          principalId: forwarderPrincipal,
          addedByPrincipalId: forwarderPrincipal,
        })
        .onConflictDoNothing();

      if (forwardParsed.preamble.trim()) {
        await db.insert(conversationMessages).values({
          conversationId: conversation.id,
          principalId: forwarderPrincipal,
          senderType: "agent",
          isInternal: true,
          content: forwardParsed.preamble.trim().slice(0, 10_000),
          metadata: {
            source: "email_forward_preamble",
          },
        });
      }
    }

    // Quarantined spam, spam-ended, or automated (OOO/bounce) mail never reopens a closed conversation (#311, #320)
    const shouldStayClosed =
      quarantined ||
      isSpamThread ||
      Boolean(
        activeThread &&
        activeThread.status === "closed" &&
        automated.isAutomated,
      );
    const nextStatus = shouldStayClosed
      ? ("closed" as const)
      : ("open" as const);
    await db
      .update(conversations)
      .set({
        status: nextStatus,
        ...(shouldStayClosed
          ? {
              ...(quarantined || isSpamThread
                ? { resolvedAt: conversation.resolvedAt ?? now }
                : {}),
            }
          : {
              snoozedUntil: null,
              ...reopened(
                conversation as Parameters<typeof reopened>[0],
                nextStatus,
              ),
              solutionOfferedAt: null,
              autoCloseAt: null,
              closeReminderSentAt: null,
              waitingSince: conversation.waitingSince ?? message.createdAt,
              resolvedAt: null,
              archivedAt: null,
            }),
        lastMessageAt: message.createdAt,
        lastMessagePreview: preview(messageContent),
        updatedAt: message.createdAt,
      })
      .where(eq(conversations.id, conversation.id));
    // #298: A customer email reply reopens any solved/closed linked ticket (unless the thread stays closed).
    if (!shouldStayClosed) {
      await reopenLinkedTicketsForConversation(db, conversation.id, senderId);
    }
    return {
      status: "received" as const,
      messageId: message.id,
      opened: !activeThread,
      automated: automated.isAutomated || automated.suppressAutoAck,
    };
  },
});

export default apiRouter().openapi(...inbound);
