import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import type { Database, QuillsActor } from "../framework/define-route";
import { lockIdentifyKeys } from "../framework/audience";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { postActivity } from "../../database/quills/schema/activity";
import { assistantEvents } from "../../database/quills/schema/assistant-events";
import { assistantToolCalls } from "../../database/quills/schema/assistant-tool-calls";
import { principal, user } from "../../database/quills/schema/auth";
import { changelogSubscriptions } from "../../database/quills/schema/changelog-subscriptions";
import { channelIdentities } from "../../database/quills/schema/channel-identities";
import {
  conversationMessageFlags,
  conversationMessageMentions,
  conversationMessageReactions,
  conversationMessages,
  conversationMessageTranslations,
  conversationParticipants,
  conversations,
} from "../../database/quills/schema/conversation";
import { conversationSummaries } from "../../database/quills/schema/conversation-summary";
import { emailLog } from "../../database/quills/schema/email-log";
import { files } from "../../database/quills/schema/files";
import { helpCenterArticleFeedback } from "../../database/quills/schema/kb";
import { knowledgeSources } from "../../database/quills/schema/knowledge-suggestions";
import { kvStore, presenceStream } from "../../database/quills/schema/kv";
import {
  inAppNotifications,
  notificationPreferences,
  postSubscriptions,
  unsubscribeTokens,
} from "../../database/quills/schema/notifications";
import { portalInvites } from "../../database/quills/schema/portal-invites";
import { postMentions } from "../../database/quills/schema/post-mentions";
import {
  postCommentReactions,
  postComments,
  postNotes,
  posts,
  postVotes,
} from "../../database/quills/schema/posts";
import {
  privacyRequests,
  type PrivacyRequestSummary,
} from "../../database/quills/schema/privacy";
import { pushDevices } from "../../database/quills/schema/push-devices";
import { userSegments } from "../../database/quills/schema/segments";
import { slackUserLinks } from "../../database/quills/schema/slack";
import { statusSubscriptions } from "../../database/quills/schema/status";
import { surveyResponses } from "../../database/quills/schema/surveys";
import { ticketActivity } from "../../database/quills/schema/ticket-activity";
import { ticketSubscriptions } from "../../database/quills/schema/ticket-subscriptions";
import { ticketSummaries } from "../../database/quills/schema/ticket-summary";
import { tickets } from "../../database/quills/schema/tickets";
import { userTagAssignments } from "../../database/quills/schema/user-tags";
import {
  pageViews,
  visitorDevices,
} from "../../database/quills/schema/visitor-analytics";
import { defineQuillsRoute } from "../framework/define-route";
import { typingKey } from "../support/customer/model";
import { portalLinkKey } from "../widget/portal-link";
import { snapshotConversationsIntoDailyStats } from "./stats-snapshot";
import { getOrCreateDeletedPrincipal, hashSubjectEmail } from "./tombstone";

export type ErasureMode = "anonymize" | "delete";

export type EraseCustomerOptions = {
  mode: ErasureMode;
  actor: Pick<QuillsActor, "principalId"> | null;
};

export type EraseCustomerResult = {
  requestId: string;
  mode: ErasureMode;
  subjectDigest: string | null;
  status: "completed";
  summary: PrivacyRequestSummary;
  completedAt: Date;
  createdAt: Date;
};

const countRows = (res: { rowCount?: number | null } | unknown[]) =>
  Array.isArray(res) ? res.length : (res.rowCount ?? 0);

async function isTeammateAccount(tx: Database, kaneoUserId: string | null) {
  if (!kaneoUserId) return false;
  const [member] = await tx
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.kaneoUserId, kaneoUserId))
    .limit(1);
  return Boolean(member);
}

/**
 * Erases a customer across every Quills table in a single workspace-scoped transaction (#329).
 * Acquires locks in global acyclic order (`sub` -> `email` -> `quills-privacy-subject` ->
 * `customer_identity` -> `principal` -> `kv_store` -> `tombstone`), scrubs PII/content/files/
 * DSAR exports/kv_store/presence, and stores a non-PII compliance receipt in `quills.privacy_requests`.
 */
export async function eraseCustomerInTx(
  tx: Database,
  subjectPrincipalId: PrincipalId,
  options: EraseCustomerOptions,
): Promise<EraseCustomerResult> {
  // Unlocked pre-read so we can acquire advisory locks in canonical (sub -> email -> subject) order.
  const [pre] = await tx
    .select({
      userId: principal.userId,
      contactEmail: principal.contactEmail,
      email: user.email,
      externalId: user.externalId,
    })
    .from(principal)
    .leftJoin(user, eq(user.id, principal.userId))
    .where(eq(principal.id, subjectPrincipalId))
    .limit(1);

  if (pre) {
    await lockIdentifyKeys(tx, {
      sub: pre.externalId,
      email: pre.email ?? pre.contactEmail,
    });
  }

  // Serialize concurrent erasure/export attempts for this principal inside this transaction.
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext('quills-privacy-subject'), hashtext(${subjectPrincipalId}))`,
  );

  // Canonical row-lock order: customer_identity FOR UPDATE before principal FOR UPDATE.
  if (pre?.userId) {
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, pre.userId))
      .for("update");
  }

  const [subjectRow] = await tx
    .select({
      id: principal.id,
      userId: principal.userId,
      kaneoUserId: principal.kaneoUserId,
      role: principal.role,
      type: principal.type,
      serviceMetadata: principal.serviceMetadata,
      contactEmail: principal.contactEmail,
    })
    .from(principal)
    .where(eq(principal.id, subjectPrincipalId))
    .for("update")
    .limit(1);

  if (!subjectRow) {
    throw new HTTPException(404, { message: "Customer not found" });
  }

  const [customerRow] = subjectRow.userId
    ? await tx
        .select({
          id: user.id,
          email: user.email,
          kaneoUserId: user.kaneoUserId,
        })
        .from(user)
        .where(eq(user.id, subjectRow.userId))
        .for("update")
        .limit(1)
    : [];

  const isTombstone =
    (subjectRow.serviceMetadata as { tombstone?: unknown } | null)
      ?.tombstone === true;
  if (
    subjectRow.kaneoUserId !== null ||
    subjectRow.role !== "user" ||
    (subjectRow.type !== "user" && subjectRow.type !== "anonymous") ||
    isTombstone ||
    (await isTeammateAccount(tx, customerRow?.kaneoUserId ?? null))
  ) {
    throw new HTTPException(409, {
      message:
        "Teammates, service accounts, and system tombstones cannot be erased through customer erasure",
    });
  }

  const subject = {
    id: subjectRow.id,
    userId: subjectRow.userId,
    contactEmail: subjectRow.contactEmail,
    email: customerRow?.email ?? null,
  };

  const emails = [
    ...new Set(
      [subject.email, subject.contactEmail]
        .map((value) => value?.trim().toLowerCase())
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const emailHash = hashSubjectEmail(emails[0] ?? null);
  const mode = options.mode;

  // Locate every conversation owned by this customer.
  const subjectConversations = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.visitorPrincipalId, subjectPrincipalId));
  const conversationIds = subjectConversations.map((row) => row.id);

  // Locate every ticket requested by this customer.
  const subjectTickets = await tx
    .select({ id: tickets.id })
    .from(tickets)
    .where(eq(tickets.requesterPrincipalId, subjectPrincipalId));
  const ticketIds = subjectTickets.map((row) => row.id);

  // Collect all message IDs owned by the customer or inside the customer's conversations.
  const subjectMessages = await tx
    .select({ id: conversationMessages.id })
    .from(conversationMessages)
    .where(
      conversationIds.length > 0
        ? or(
            eq(conversationMessages.principalId, subjectPrincipalId),
            inArray(conversationMessages.conversationId, conversationIds),
          )
        : eq(conversationMessages.principalId, subjectPrincipalId),
    );
  const messageIds = subjectMessages.map((row) => row.id);

  // 0. Scrub presence_stream and kv_store BEFORE acquiring the tombstone principal
  // so the runtime lock order stays strictly: customer_identity -> principal -> kv_store -> tombstone.
  await tx
    .delete(presenceStream)
    .where(eq(presenceStream.principalId, subjectPrincipalId));

  await tx.delete(kvStore).where(eq(kvStore.principalId, subjectPrincipalId));

  const legacyExactKeys = [
    `contact-email:sends:${subjectPrincipalId}`,
    `contact-email:current:${subjectPrincipalId}`,
    `contact-email:change:${subjectPrincipalId}`,
    ...emails.map((address) => portalLinkKey(address)),
    ...conversationIds.flatMap((cid) => [
      typingKey(cid, "visitor"),
      typingKey(cid, "agent"),
    ]),
  ];
  await tx
    .delete(kvStore)
    .where(
      and(
        isNull(kvStore.principalId),
        eq(kvStore.workspaceKey, "_"),
        or(
          inArray(kvStore.key, legacyExactKeys),
          sql`starts_with(${kvStore.key}, ${`receipt:post:${subjectPrincipalId}:`})`,
          sql`starts_with(${kvStore.key}, ${`receipt:comment:${subjectPrincipalId}:`})`,
          sql`starts_with(${kvStore.key}, ${`support:receipt:${subjectPrincipalId}:`})`,
          sql`${kvStore.value}->>'principalId' = ${subjectPrincipalId}`,
        ),
      ),
    );

  const tombstoneId = await getOrCreateDeletedPrincipal(tx);

  // 1. Delete files uploaded by the customer or attached to their messages (triggers storage_cleanup).
  const deletedFiles = await tx
    .delete(files)
    .where(
      messageIds.length > 0
        ? or(
            eq(files.uploadedById, subjectPrincipalId),
            inArray(files.messageId, messageIds),
          )
        : eq(files.uploadedById, subjectPrincipalId),
    )
    .returning({ id: files.id });

  // 2. Conversations, messages, translations, summaries, and embeddings.
  let scrubbedConversations = conversationIds.length;
  let scrubbedMessages = messageIds.length;

  if (conversationIds.length > 0) {
    // Clear AI knowledge sources referencing these conversations.
    await tx
      .delete(knowledgeSources)
      .where(inArray(knowledgeSources.conversationId, conversationIds));
    await tx
      .delete(conversationSummaries)
      .where(inArray(conversationSummaries.conversationId, conversationIds));
  }

  // Also remove any summary pointing directly at visitorPrincipalId.
  await tx
    .delete(conversationSummaries)
    .where(eq(conversationSummaries.visitorPrincipalId, subjectPrincipalId));

  if (ticketIds.length > 0) {
    await tx
      .delete(ticketSummaries)
      .where(inArray(ticketSummaries.ticketId, ticketIds));
    await tx
      .update(tickets)
      .set({
        requesterPrincipalId: null,
        title: "[Redacted]",
        updatedAt: new Date(),
      })
      .where(inArray(tickets.id, ticketIds));
  }

  if (messageIds.length > 0) {
    await tx
      .delete(conversationMessageTranslations)
      .where(
        inArray(
          conversationMessageTranslations.conversationMessageId,
          messageIds,
        ),
      );
  }

  if (mode === "delete" && conversationIds.length > 0) {
    // Snapshot immutable support/SLA rollups before deleting conversations so reports stay intact.
    await snapshotConversationsIntoDailyStats(tx, conversationIds);
    const deleted = await tx
      .delete(conversations)
      .where(inArray(conversations.id, conversationIds))
      .returning({ id: conversations.id });
    scrubbedConversations = deleted.length;
    // Re-attribute any residual messages authored by the subject on other threads.
    await tx
      .update(conversationMessages)
      .set({
        principalId: tombstoneId,
        content: "[Redacted]",
        contentJson: null,
        attachments: null,
        metadata: null,
        redactedAt: new Date(),
        redactedByPrincipalId: options.actor?.principalId ?? null,
        redactionReason: "customer_erasure",
        updatedAt: new Date(),
      })
      .where(eq(conversationMessages.principalId, subjectPrincipalId));
  } else {
    if (messageIds.length > 0) {
      await tx
        .update(conversationMessages)
        .set({
          content: "[Redacted]",
          contentJson: null,
          attachments: null,
          metadata: null,
          redactedAt: new Date(),
          redactedByPrincipalId: options.actor?.principalId ?? null,
          redactionReason: "customer_erasure",
          updatedAt: new Date(),
        })
        .where(inArray(conversationMessages.id, messageIds));
    }
    await tx
      .update(conversationMessages)
      .set({ principalId: tombstoneId })
      .where(eq(conversationMessages.principalId, subjectPrincipalId));

    if (conversationIds.length > 0) {
      await tx
        .update(conversations)
        .set({
          visitorPrincipalId: tombstoneId,
          visitorEmail: null,
          subject: "[Redacted]",
          lastMessagePreview: "[Redacted]",
          csatComment: null,
          customAttributes: {},
          updatedAt: new Date(),
        })
        .where(inArray(conversations.id, conversationIds));
    }
  }

  // 3. Feedback posts, comments, votes, notes, mentions, reactions.
  let postsAffected = 0;
  let commentsAffected = 0;
  let votesAffected = 0;

  if (mode === "delete") {
    const delComments = await tx
      .delete(postComments)
      .where(eq(postComments.principalId, subjectPrincipalId))
      .returning({ id: postComments.id });
    commentsAffected = delComments.length;

    const delVotes = await tx
      .delete(postVotes)
      .where(eq(postVotes.principalId, subjectPrincipalId))
      .returning({ id: postVotes.id });
    votesAffected = delVotes.length;

    const delPosts = await tx
      .delete(posts)
      .where(eq(posts.principalId, subjectPrincipalId))
      .returning({ id: posts.id });
    postsAffected = delPosts.length;
  } else {
    // Re-attribute posts/comments/votes to the tombstone principal while removing personal text.
    const updComments = await tx
      .update(postComments)
      .set({
        principalId: tombstoneId,
        content: "[Redacted]",
        contentJson: null,
        updatedAt: new Date(),
      })
      .where(eq(postComments.principalId, subjectPrincipalId))
      .returning({ id: postComments.id });
    commentsAffected = updComments.length;

    // Preserve aggregate vote counts: remove only votes that would collide with an existing
    // tombstone vote on the same post, then re-attribute the rest.
    const subjectVotes = await tx
      .select({ id: postVotes.id, postId: postVotes.postId })
      .from(postVotes)
      .where(eq(postVotes.principalId, subjectPrincipalId));
    votesAffected = subjectVotes.length;
    if (subjectVotes.length > 0) {
      const existingTombstoneVotes = await tx
        .select({ postId: postVotes.postId })
        .from(postVotes)
        .where(
          and(
            eq(postVotes.principalId, tombstoneId),
            inArray(
              postVotes.postId,
              subjectVotes.map((v) => v.postId),
            ),
          ),
        );
      const collidingPosts = new Set(
        existingTombstoneVotes.map((row) => row.postId),
      );
      const toDelete = subjectVotes
        .filter((v) => collidingPosts.has(v.postId))
        .map((v) => v.id);
      if (toDelete.length > 0) {
        await tx.delete(postVotes).where(inArray(postVotes.id, toDelete));
      }
      await tx
        .update(postVotes)
        .set({ principalId: tombstoneId })
        .where(eq(postVotes.principalId, subjectPrincipalId));
    }

    const updPosts = await tx
      .update(posts)
      .set({
        principalId: tombstoneId,
        content: "[Redacted]",
        contentJson: null,
        updatedAt: new Date(),
      })
      .where(eq(posts.principalId, subjectPrincipalId))
      .returning({ id: posts.id });
    postsAffected = updPosts.length;
  }

  // 4. Clean up all peripheral customer-linked records & logs.
  await tx
    .delete(postCommentReactions)
    .where(eq(postCommentReactions.principalId, subjectPrincipalId));
  await tx
    .delete(postMentions)
    .where(eq(postMentions.principalId, subjectPrincipalId));
  await tx
    .delete(postNotes)
    .where(eq(postNotes.principalId, subjectPrincipalId));
  await tx
    .delete(postActivity)
    .where(eq(postActivity.principalId, subjectPrincipalId));
  await tx
    .delete(ticketActivity)
    .where(eq(ticketActivity.principalId, subjectPrincipalId));
  await tx
    .delete(conversationParticipants)
    .where(eq(conversationParticipants.principalId, subjectPrincipalId));
  await tx
    .delete(conversationMessageMentions)
    .where(eq(conversationMessageMentions.principalId, subjectPrincipalId));
  await tx
    .delete(conversationMessageReactions)
    .where(eq(conversationMessageReactions.principalId, subjectPrincipalId));
  await tx
    .delete(conversationMessageFlags)
    .where(eq(conversationMessageFlags.principalId, subjectPrincipalId));

  await tx
    .delete(channelIdentities)
    .where(eq(channelIdentities.principalId, subjectPrincipalId));
  await tx
    .delete(slackUserLinks)
    .where(eq(slackUserLinks.principalId, subjectPrincipalId));
  await tx
    .delete(pushDevices)
    .where(eq(pushDevices.principalId, subjectPrincipalId));
  await tx
    .delete(visitorDevices)
    .where(eq(visitorDevices.principalId, subjectPrincipalId));
  await tx
    .delete(userSegments)
    .where(eq(userSegments.principalId, subjectPrincipalId));
  await tx
    .delete(userTagAssignments)
    .where(eq(userTagAssignments.principalId, subjectPrincipalId));
  await tx
    .delete(notificationPreferences)
    .where(eq(notificationPreferences.principalId, subjectPrincipalId));
  await tx
    .delete(inAppNotifications)
    .where(eq(inAppNotifications.principalId, subjectPrincipalId));
  await tx
    .delete(unsubscribeTokens)
    .where(eq(unsubscribeTokens.principalId, subjectPrincipalId));

  const sub1 = await tx
    .delete(postSubscriptions)
    .where(eq(postSubscriptions.principalId, subjectPrincipalId))
    .returning({ id: postSubscriptions.id });
  const sub2 = await tx
    .delete(changelogSubscriptions)
    .where(eq(changelogSubscriptions.principalId, subjectPrincipalId))
    .returning({ id: changelogSubscriptions.id });
  const sub3 = await tx
    .delete(ticketSubscriptions)
    .where(eq(ticketSubscriptions.principalId, subjectPrincipalId))
    .returning({ id: ticketSubscriptions.id });
  const sub4 = await tx
    .delete(statusSubscriptions)
    .where(eq(statusSubscriptions.principalId, subjectPrincipalId))
    .returning({ id: statusSubscriptions.id });

  if (emails.length > 0) {
    for (const address of emails) {
      await tx
        .delete(portalInvites)
        .where(sql`lower(${portalInvites.email}) = ${address}`);
    }
  }

  const delSurveys = await tx
    .delete(surveyResponses)
    .where(eq(surveyResponses.principalId, subjectPrincipalId))
    .returning({ id: surveyResponses.id });

  await tx
    .delete(helpCenterArticleFeedback)
    .where(eq(helpCenterArticleFeedback.principalId, subjectPrincipalId));
  await tx
    .update(pageViews)
    .set({ principalId: null })
    .where(eq(pageViews.principalId, subjectPrincipalId));

  // AI & email logs linked to the subject or their conversations.
  let aiLogsRemoved = 0;
  const delToolCalls = await tx
    .delete(assistantToolCalls)
    .where(
      conversationIds.length > 0
        ? or(
            eq(assistantToolCalls.principalId, subjectPrincipalId),
            inArray(assistantToolCalls.conversationId, conversationIds),
          )
        : eq(assistantToolCalls.principalId, subjectPrincipalId),
    )
    .returning({ id: assistantToolCalls.id });
  aiLogsRemoved += delToolCalls.length;

  const delAssistantEvents = await tx
    .delete(assistantEvents)
    .where(
      conversationIds.length > 0
        ? or(
            eq(assistantEvents.principalId, subjectPrincipalId),
            inArray(assistantEvents.conversationId, conversationIds),
          )
        : eq(assistantEvents.principalId, subjectPrincipalId),
    )
    .returning({ id: assistantEvents.id });
  aiLogsRemoved += delAssistantEvents.length;

  const emailLogConditions = [eq(emailLog.principalId, subjectPrincipalId)];
  if (conversationIds.length > 0) {
    emailLogConditions.push(inArray(emailLog.conversationId, conversationIds));
  }
  for (const address of emails) {
    emailLogConditions.push(sql`lower(${emailLog.address}) = ${address}`);
  }
  const delEmailLogs = await tx
    .delete(emailLog)
    .where(or(...emailLogConditions))
    .returning({ id: emailLog.id });

  // 4b. Scrub DSAR access exports (triggering S3 deletion via storage trigger) and cancel active export jobs.
  await tx
    .update(privacyRequests)
    .set({
      exportS3Key: null,
      exportFileName: null,
      exportExpiresAt: null,
      status: sql`CASE WHEN ${privacyRequests.status} IN ('pending', 'running') THEN 'failed' ELSE ${privacyRequests.status} END`,
      error: sql`CASE WHEN ${privacyRequests.status} IN ('pending', 'running') THEN 'Subject erased' ELSE ${privacyRequests.error} END`,
    })
    .where(
      and(
        eq(privacyRequests.subjectPrincipalId, subjectPrincipalId),
        eq(privacyRequests.type, "access"),
      ),
    );

  // 5. Delete the principal and customer_identity rows (triggers storage cleanup for avatar_key & image_key).
  await tx.delete(principal).where(eq(principal.id, subjectPrincipalId));
  if (subject.userId) {
    await tx.delete(user).where(eq(user.id, subject.userId));
  }

  const summary: PrivacyRequestSummary = {
    mode,
    conversations: scrubbedConversations,
    messages: scrubbedMessages,
    files: deletedFiles.length,
    posts: postsAffected,
    comments: commentsAffected,
    votes: votesAffected,
    tickets: ticketIds.length,
    surveyResponses: delSurveys.length,
    aiLogs: aiLogsRemoved,
    emailLogs: countRows(delEmailLogs),
    subscriptions: sub1.length + sub2.length + sub3.length + sub4.length,
  };

  const completedAt = new Date();
  const [receipt] = await tx
    .insert(privacyRequests)
    .values({
      type: "erasure",
      mode,
      subjectPrincipalId: null,
      subjectEmailHash: emailHash,
      status: "completed",
      requestedByPrincipalId: options.actor?.principalId ?? null,
      summary,
      completedAt,
    })
    .returning({
      id: privacyRequests.id,
      createdAt: privacyRequests.createdAt,
    });

  if (!receipt) throw new Error("Failed to record erasure receipt");

  return {
    requestId: receipt.id,
    mode,
    subjectDigest: emailHash,
    status: "completed",
    summary,
    completedAt,
    createdAt: receipt.createdAt,
  };
}

const counted = (what: string, example: number) =>
  z
    .number()
    .int()
    .min(0)
    .optional()
    .openapi({
      description: `${what} For an erasure, the records erased or anonymized; for an access export, the records in the archive. Absent when not counted.`,
      example,
    });
const modeDescription =
  "How the customer's records were erased. `anonymize`: conversations, posts, comments and votes stay, re-attributed to a deleted-user placeholder, with their text replaced by a redaction notice. `delete`: the customer's conversations, posts, comments and votes are permanently deleted; daily reporting totals are kept.";
export const privacySummarySchema = z.object({
  mode: z
    .enum(["anonymize", "delete"])
    .optional()
    .openapi({
      description: `Erasures only. ${modeDescription}`,
      example: "anonymize",
    }),
  conversations: counted("Conversations the customer started.", 4),
  messages: counted(
    "Conversation messages by the customer or in their conversations (an access export leaves out internal notes).",
    37,
  ),
  files: counted("Files the customer uploaded or that their messages hold.", 3),
  posts: counted("Feedback posts by the customer.", 2),
  comments: counted("Post comments by the customer.", 5),
  votes: counted("Post votes by the customer.", 11),
  tickets: counted("Tickets the customer requested.", 1),
  surveyResponses: counted("Survey responses by the customer.", 2),
  aiLogs: z.number().int().min(0).optional().openapi({
    description:
      "Erasures only: AI assistant tool calls and events about the customer or their conversations that were deleted.",
    example: 12,
  }),
  emailLogs: z.number().int().min(0).optional().openapi({
    description:
      "Erasures only: email log entries for the customer that were deleted.",
    example: 6,
  }),
  subscriptions: counted(
    "Post, ticket, changelog and status page subscriptions of the customer.",
    3,
  ),
  exportBytes: z.number().int().min(0).optional().openapi({
    description: "Completed access exports only: the archive size in bytes.",
    example: 204800,
  }),
  attachmentCount: z.number().int().min(0).optional().openapi({
    description:
      "Completed access exports only: attachments included in the archive. Files over 10 MB, and files past a 25 MB total, are left out.",
    example: 3,
  }),
});

export const privacyRequestItemSchema = z.object({
  id: z.string().openapi({
    description: "The privacy request ID.",
    example: "privacy_request_01m8rxfrbhfzr9r837k90wcggm",
  }),
  type: z.enum(["erasure", "access"]).openapi({
    description:
      "`erasure`: a completed customer erasure, kept as a compliance receipt. `access`: a data access (portability) export of one customer.",
    example: "access",
  }),
  mode: z
    .enum(["anonymize", "delete"])
    .nullable()
    .openapi({
      description: `${modeDescription} Null for access requests.`,
      example: null,
    }),
  subjectPrincipalId: z.string().nullable().openapi({
    description:
      "The customer principal the request is about. Null for erasures, whose receipt keeps no link to the erased customer, and once the principal has been deleted.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  subjectDigest: z.string().nullable().openapi({
    description:
      "A SHA-256 hex digest of the customer's trimmed, lowercased email address at the time of the request, so an operator can confirm which address a request covered without storing it. Null when the customer had no email address.",
    example: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  }),
  status: z.enum(["pending", "running", "completed", "failed"]).openapi({
    description:
      "`pending`: queued. `running`: the export is being built. `completed`: done; an access export is downloadable until `exportExpiresAt`. `failed`: `error` says why. Erasures are always `completed`.",
    example: "completed",
  }),
  requestedByPrincipalId: z.string().nullable().openapi({
    description:
      "The principal who made the request: a teammate, or the customer for a portal self-export. Null when unknown or deleted.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  summary: privacySummarySchema.openapi({
    description: "Counts of what the request erased or exported.",
  }),
  exportFileName: z.string().nullable().openapi({
    description: "Access requests only: the ZIP file name. Null for erasures.",
    example: "privacy-export-acme-2026-11-30.zip",
  }),
  exportExpiresAt: nullableResponseTimestamp.openapi({
    description:
      "When a completed access export stops being downloadable: 7 days after it completed. Null otherwise.",
    example: "2026-12-07T14:05:00.000Z",
  }),
  error: z.string().nullable().openapi({
    description: "Why the request failed. Null unless `status` is `failed`.",
    example: null,
  }),
  completedAt: nullableResponseTimestamp.openapi({
    description: "When the request completed. Null until then.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the request was made.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

const eraseCustomerRoute = defineQuillsRoute({
  method: "post",
  path: "/privacy/erasure",
  operationId: "eraseQuillsCustomer",
  summary: "Erase a customer's personal data",
  description:
    "Erases one customer in a single transaction and returns a compliance receipt that holds no personal data. Deletes the customer's files, conversation summaries, translations and knowledge sources, reactions, mentions, notification preferences, in-app notifications, subscriptions, devices, segment and tag assignments, survey responses, help center article feedback, AI assistant logs, email logs, and finally the customer's principal and sign-in identity. Tickets they requested lose their requester and have their title redacted. Conversations, posts, comments and votes are anonymized or deleted according to `mode`. Teammates cannot be erased this way. The erasure cannot be undone. Records a `privacy.customer_erased` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description: "The customer principal to erase.",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
    mode: z
      .enum(["anonymize", "delete"])
      .default("anonymize")
      .openapi({
        description: `${modeDescription} Default \`anonymize\`.`,
        example: "anonymize",
      }),
  }),
  response: z.object({
    requestId: z.string().openapi({
      description:
        "The ID of the privacy request that keeps this receipt; read it again with `getQuillsPrivacyRequest`.",
      example: "privacy_request_01m8rxfrbhfzr9r837k90wcggm",
    }),
    mode: z
      .enum(["anonymize", "delete"])
      .openapi({ description: modeDescription, example: "anonymize" }),
    subjectDigest: z.string().nullable().openapi({
      description:
        "A SHA-256 hex digest of the erased customer's trimmed, lowercased email address. Null when the customer had no email address.",
      example:
        "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    }),
    status: z.literal("completed").openapi({
      description: "Always `completed`: the erasure ran in this request.",
      example: "completed",
    }),
    summary: privacySummarySchema.openapi({
      description: "Counts of the records erased or anonymized.",
    }),
    completedAt: responseTimestamp.openapi({
      description: "When the erasure finished.",
      example: "2026-11-30T14:05:00.000Z",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the receipt was recorded.",
      example: "2026-11-30T14:05:00.000Z",
    }),
  }),
  responseDescription: "Non-PII compliance receipt for the erased customer",
  errors: {
    404: "No principal with this ID exists in the workspace",
    409: "The principal is a teammate; teammates are managed through workspace membership",
  },
  event: (_input, result) => ({
    type: "privacy.customer_erased",
    entityType: "privacy_request",
    entityId: result.requestId,
    payload: {
      mode: result.mode,
      conversations: String(result.summary.conversations ?? 0),
      messages: String(result.summary.messages ?? 0),
      files: String(result.summary.files ?? 0),
    },
  }),
  handler: async ({ db: tx, actor, body }) => {
    return eraseCustomerInTx(tx, body.principalId, {
      mode: body.mode,
      actor,
    });
  },
});

const eraseCustomerByExternalIdRoute = defineQuillsRoute({
  method: "post",
  path: "/privacy/erasure/by-external-id",
  operationId: "eraseQuillsCustomerByExternalId",
  summary: "Erase a customer's personal data across Quills by host externalId",
  description:
    "Requires quills:manage_settings. Resolves the workspace-scoped customer by externalId in a single locked transaction and erases all PII, sessions, and exports. Set idempotent: true for background worker retries so missing/already-erased subjects return 200 already_erased without creating duplicate receipts.",
  action: "manage_settings",
  body: z.object({
    externalId: z.string().trim().min(1).max(255),
    mode: z.enum(["anonymize", "delete"]).default("anonymize"),
    idempotent: z.boolean().default(false),
  }),
  response: z.object({
    requestId: z.string().nullable(),
    mode: z.enum(["anonymize", "delete"]),
    subjectDigest: z.string().nullable(),
    status: z.enum(["completed", "already_erased"]),
    summary: privacySummarySchema.nullable(),
    completedAt: nullableResponseTimestamp,
    createdAt: nullableResponseTimestamp,
  }),
  responseDescription:
    "Non-PII compliance receipt or already_erased status when idempotent: true",
  errors: {
    404: "Customer not found (when idempotent is false)",
    409: "Teammates, service accounts, and system tombstones cannot be erased",
  },
  event: (_input, result) =>
    result.status === "completed" &&
    result.requestId !== null &&
    result.summary !== null
      ? {
          type: "privacy.customer_erased",
          entityType: "privacy_request",
          entityId: result.requestId,
          payload: {
            mode: result.mode,
            conversations: String(result.summary.conversations ?? 0),
            messages: String(result.summary.messages ?? 0),
            files: String(result.summary.files ?? 0),
          },
        }
      : false,
  handler: async ({ db: tx, actor, body }) => {
    // Canonical lock order: sub -> email -> (quills-privacy-subject ->) customer_identity FOR UPDATE.
    await lockIdentifyKeys(tx, { sub: body.externalId });

    const [lookup] = await tx
      .select({
        userId: user.id,
        email: user.email,
        principalId: principal.id,
        contactEmail: principal.contactEmail,
      })
      .from(user)
      .leftJoin(principal, eq(principal.userId, user.id))
      .where(eq(user.externalId, body.externalId))
      .limit(1);

    const lockEmail = lookup?.email ?? lookup?.contactEmail ?? null;
    if (lockEmail) {
      await lockIdentifyKeys(tx, { email: lockEmail });
    }

    // Re-read after both advisory locks in case a concurrent identify/link committed before email lock.
    const [resolved] = await tx
      .select({
        userId: user.id,
        principalId: principal.id,
      })
      .from(user)
      .leftJoin(principal, eq(principal.userId, user.id))
      .where(eq(user.externalId, body.externalId))
      .limit(1);

    if (!resolved) {
      if (body.idempotent) {
        return {
          requestId: null,
          mode: body.mode,
          subjectDigest: null,
          status: "already_erased" as const,
          summary: null,
          completedAt: null,
          createdAt: null,
        };
      }
      throw new HTTPException(404, { message: "Customer not found" });
    }

    if (resolved.principalId) {
      return eraseCustomerInTx(tx, resolved.principalId, {
        mode: body.mode,
        actor,
      });
    }

    const [matchedUser] = await tx
      .select({
        id: user.id,
        email: user.email,
        kaneoUserId: user.kaneoUserId,
      })
      .from(user)
      .where(eq(user.id, resolved.userId))
      .for("update")
      .limit(1);

    if (!matchedUser) {
      if (body.idempotent) {
        return {
          requestId: null,
          mode: body.mode,
          subjectDigest: null,
          status: "already_erased" as const,
          summary: null,
          completedAt: null,
          createdAt: null,
        };
      }
      throw new HTTPException(404, { message: "Customer not found" });
    }

    // Orphaned customer_identity (no principal row yet): enforce teammate guard and scrub email PII.
    if (await isTeammateAccount(tx, matchedUser.kaneoUserId)) {
      throw new HTTPException(409, {
        message:
          "Teammates, service accounts, and system tombstones cannot be erased through customer erasure",
      });
    }

    const normalizedEmail = matchedUser.email?.trim().toLowerCase() ?? null;
    const emailHash = hashSubjectEmail(normalizedEmail);
    let emailLogsCount = 0;
    if (normalizedEmail) {
      await tx
        .delete(portalInvites)
        .where(sql`lower(${portalInvites.email}) = ${normalizedEmail}`);
      const delEmails = await tx
        .delete(emailLog)
        .where(sql`lower(${emailLog.address}) = ${normalizedEmail}`)
        .returning({ id: emailLog.id });
      emailLogsCount = delEmails.length;
      await tx
        .delete(kvStore)
        .where(
          and(
            eq(kvStore.workspaceKey, "_"),
            eq(kvStore.key, portalLinkKey(normalizedEmail)),
          ),
        );
    }

    await tx.delete(user).where(eq(user.id, matchedUser.id));

    const summary: PrivacyRequestSummary = {
      mode: body.mode,
      conversations: 0,
      messages: 0,
      files: 0,
      posts: 0,
      comments: 0,
      votes: 0,
      tickets: 0,
      surveyResponses: 0,
      aiLogs: 0,
      emailLogs: emailLogsCount,
      subscriptions: 0,
    };
    const completedAt = new Date();
    const [receipt] = await tx
      .insert(privacyRequests)
      .values({
        type: "erasure",
        mode: body.mode,
        subjectPrincipalId: null,
        subjectEmailHash: emailHash,
        status: "completed",
        requestedByPrincipalId: actor?.principalId ?? null,
        summary,
        completedAt,
      })
      .returning({
        id: privacyRequests.id,
        createdAt: privacyRequests.createdAt,
      });

    if (!receipt) throw new Error("Failed to record erasure receipt");

    return {
      requestId: receipt.id,
      mode: body.mode,
      subjectDigest: emailHash,
      status: "completed" as const,
      summary,
      completedAt,
      createdAt: receipt.createdAt,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...eraseCustomerRoute)
  .openapi(...eraseCustomerByExternalIdRoute);
