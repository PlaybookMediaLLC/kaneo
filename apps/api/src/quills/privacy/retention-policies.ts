import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  conversationMessages,
  conversationMessageTranslations,
  conversations,
} from "../../database/quills/schema/conversation";
import { conversationSummaries } from "../../database/quills/schema/conversation-summary";
import { files } from "../../database/quills/schema/files";
import { postComments, posts } from "../../database/quills/schema/posts";
import {
  privacyRequests,
  RETENTION_ACTIONS,
  RETENTION_CHANNELS,
  retentionPolicies,
  type RetentionChannel,
} from "../../database/quills/schema/privacy";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { scrubCustomerMailboxData } from "./erase-mailbox-data";
import { snapshotConversationsIntoDailyStats } from "./stats-snapshot";
import { getOrCreateDeletedPrincipal } from "./tombstone";

const dayLimit = z.number().int().min(1).max(3650).nullable();

const channelDescription =
  "The channel the schedule covers. `all`: the default for every channel without its own schedule. `messenger`: chat conversations that did not start in the widget. `widget`: chat conversations that started in the widget. `email`: email conversations. `ticket`: stored, but closed-conversation retention currently runs only for `messenger`, `widget` and `email`.";
const actionDescription =
  "What happens to closed conversations past `closedAfterDays`. `delete`: the conversation, its messages and their attachments are permanently deleted; daily reporting totals are kept. `anonymize`: message content and the subject are replaced with a redaction notice; attachments, translations and summaries are deleted; the conversation's customer becomes a deleted-user placeholder, and its email, CSAT comment and custom attributes are cleared.";
const closedDescription =
  "Days after a closed, non-spam conversation was resolved (or last updated) before `action` applies to it. Null: closed conversations on this channel are kept, unless the `all` schedule sets a value.";
const spamDescription =
  "Days after a conversation closed as spam was resolved before it is permanently deleted. Applies workspace-wide: the `all` schedule's value wins, otherwise the first schedule that sets one. Null: no spam deletion from this schedule.";
const softDeletedDescription =
  "Days after a message, post comment or post was soft-deleted before it is permanently deleted. Applies workspace-wide like `spamAfterDays`. Null: no purge from this schedule.";
const aiLogsDescription =
  "Days to keep AI assistant tool calls, assistant events and cached message translations before they are deleted. Applies workspace-wide like `spamAfterDays`. Null: no purge from this schedule.";
export const retentionPolicyItemSchema = z.object({
  id: z.string().openapi({
    description: "The retention schedule ID.",
    example: "retention_policy_01m8rxfrbhfzr9r837k90wcggm",
  }),
  channel: z
    .enum(RETENTION_CHANNELS)
    .openapi({ description: channelDescription, example: "all" }),
  action: z
    .enum(RETENTION_ACTIONS)
    .openapi({ description: actionDescription, example: "anonymize" }),
  closedAfterDays: z
    .number()
    .int()
    .nullable()
    .openapi({ description: closedDescription, example: 365 }),
  spamAfterDays: z
    .number()
    .int()
    .nullable()
    .openapi({ description: spamDescription, example: 30 }),
  softDeletedAfterDays: z
    .number()
    .int()
    .nullable()
    .openapi({ description: softDeletedDescription, example: 30 }),
  aiLogsAfterDays: z
    .number()
    .int()
    .nullable()
    .openapi({ description: aiLogsDescription, example: 90 }),
  updatedByPrincipalId: z.string().nullable().openapi({
    description:
      "The teammate principal who last saved the schedule. Null when unknown.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the schedule was first saved.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the schedule was last saved.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

const policyParams = z.object({
  policyId: flexibleToTypeIdSchema("retention_policy").openapi({
    description: "The retention schedule ID.",
    example: "retention_policy_01m8rxfrbhfzr9r837k90wcggm",
  }),
});

const upsertPolicyBody = z.object({
  channel: z
    .enum(RETENTION_CHANNELS)
    .openapi({ description: channelDescription, example: "all" }),
  action: z
    .enum(RETENTION_ACTIONS)
    .openapi({ description: actionDescription, example: "anonymize" }),
  closedAfterDays: dayLimit.default(null).openapi({
    description: `${closedDescription} Default null.`,
    example: 365,
  }),
  spamAfterDays: dayLimit.default(null).openapi({
    description: `${spamDescription} Default null.`,
    example: 30,
  }),
  softDeletedAfterDays: dayLimit.default(null).openapi({
    description: `${softDeletedDescription} Default null.`,
    example: 30,
  }),
  aiLogsAfterDays: dayLimit.default(null).openapi({
    description: `${aiLogsDescription} Default null.`,
    example: 90,
  }),
});

const listPolicies = defineQuillsRoute({
  method: "get",
  path: "/privacy/retention-policies",
  operationId: "listQuillsRetentionPolicies",
  summary: "List workspace retention schedules",
  description:
    "Lists the workspace's retention schedules, one per channel at most, ordered by channel. Channels without an explicit override inherit from the `all` policy when configured. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z.array(retentionPolicyItemSchema).openapi({
      description: "The saved schedules, ordered by channel.",
    }),
  }),
  responseDescription: "Configured retention schedules",
  handler: async ({ db }) => {
    const rows = await db
      .select()
      .from(retentionPolicies)
      .orderBy(asc(retentionPolicies.channel));
    return { items: rows };
  },
});

const upsertPolicy = defineQuillsRoute({
  method: "put",
  path: "/privacy/retention-policies",
  operationId: "upsertQuillsRetentionPolicy",
  summary: "Create or update a retention schedule for a channel",
  description:
    "Creates the channel's schedule or replaces it: each channel has at most one. Configures automatic retention enforcement for closed conversations, spam, soft-deleted records, and AI logs. Null values disable that category. A periodic background sweep applies the schedules in bounded batches, so a large backlog clears over several runs; the deletions and redactions it makes are permanent. Records a `privacy.retention_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: upsertPolicyBody,
  response: retentionPolicyItemSchema,
  responseDescription: "The saved retention schedule",
  event: ({ body }, result) => ({
    type: "privacy.retention_updated",
    entityType: "retention_policy",
    entityId: result.id,
    payload: {
      channel: body.channel,
      action: body.action,
    },
  }),
  handler: async ({ db, actor, body }) => {
    const now = new Date();
    const [row] = await db
      .insert(retentionPolicies)
      .values({
        channel: body.channel,
        action: body.action,
        closedAfterDays: body.closedAfterDays,
        spamAfterDays: body.spamAfterDays,
        softDeletedAfterDays: body.softDeletedAfterDays,
        aiLogsAfterDays: body.aiLogsAfterDays,
        updatedByPrincipalId: actor.principalId,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [retentionPolicies.workspaceId, retentionPolicies.channel],
        set: {
          action: body.action,
          closedAfterDays: body.closedAfterDays,
          spamAfterDays: body.spamAfterDays,
          softDeletedAfterDays: body.softDeletedAfterDays,
          aiLogsAfterDays: body.aiLogsAfterDays,
          updatedByPrincipalId: actor.principalId,
          updatedAt: now,
        },
      })
      .returning();
    if (!row) throw new Error("Failed to save retention policy");
    return row;
  },
});

const deletePolicy = defineQuillsRoute({
  method: "delete",
  path: "/privacy/retention-policies/{policyId}",
  operationId: "deleteQuillsRetentionPolicy",
  summary: "Remove a retention schedule",
  description:
    "Deletes the schedule; data it already removed stays removed. A channel schedule's removal makes the channel fall back to the `all` schedule, if any. Records a `privacy.retention_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: policyParams,
  response: z.object({
    id: z.string().openapi({
      description: "The removed schedule's ID.",
      example: "retention_policy_01m8rxfrbhfzr9r837k90wcggm",
    }),
    channel: z.enum(RETENTION_CHANNELS).openapi({
      description: "The channel the removed schedule covered.",
      example: "email",
    }),
  }),
  responseDescription: "Removed retention schedule",
  errors: {
    404: "No retention schedule with this ID exists in this workspace",
  },
  event: ({ params }, result) => ({
    type: "privacy.retention_updated",
    entityType: "retention_policy",
    entityId: params.policyId,
    payload: { channel: result.channel, removed: "true" },
  }),
  handler: async ({ db, params }) => {
    const [deleted] = await db
      .delete(retentionPolicies)
      .where(eq(retentionPolicies.id, params.policyId))
      .returning({
        id: retentionPolicies.id,
        channel: retentionPolicies.channel,
      });
    if (!deleted) {
      throw new HTTPException(404, { message: "Retention policy not found" });
    }
    return deleted;
  },
});

const CONVERSATION_BATCH = 200;
const LOG_BATCH = 1000;

/**
 * Enforces workspace retention schedules in bounded batches inside the hourly retention sweep (#329).
 * Snapshots affected conversations into `quills.support_daily_stats` before purging so historical
 * reporting totals never decrease when eligible threads are deleted.
 */
export async function enforceWorkspaceRetentionPolicies(
  tx: Database,
): Promise<number> {
  let affected = 0;

  // Always clear expired DSAR export keys so the storage trigger queues cleanup.
  const expiredExports = await tx
    .update(privacyRequests)
    .set({ exportS3Key: null })
    .where(
      and(
        isNotNull(privacyRequests.exportS3Key),
        isNotNull(privacyRequests.exportExpiresAt),
        lt(privacyRequests.exportExpiresAt, new Date()),
      ),
    )
    .returning({ id: privacyRequests.id });
  affected += expiredExports.length;

  const policies = await tx.select().from(retentionPolicies);
  if (policies.length === 0) return affected;

  const byChannel = new Map<RetentionChannel, (typeof policies)[number]>(
    policies.map((p) => [p.channel, p]),
  );
  const defaultPolicy = byChannel.get("all");

  // 1. Closed non-spam conversations per channel (messenger, email, widget).
  const conversationChannels = ["messenger", "email", "widget"] as const;
  for (const ch of conversationChannels) {
    const effective = byChannel.get(ch) ?? defaultPolicy;
    if (!effective?.closedAfterDays) continue;

    const cutoff = new Date(
      Date.now() - effective.closedAfterDays * 86_400_000,
    );
    const channelMatch =
      ch === "widget"
        ? and(
            eq(conversations.source, "widget"),
            eq(conversations.channel, "messenger"),
          )
        : ch === "messenger"
          ? and(
              eq(conversations.channel, "messenger"),
              or(
                isNull(conversations.source),
                ne(conversations.source, "widget"),
              ),
            )
          : eq(conversations.channel, ch);

    const tombstoneId =
      effective.action === "anonymize"
        ? await getOrCreateDeletedPrincipal(tx)
        : null;

    const eligible = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          channelMatch,
          eq(conversations.status, "closed"),
          sql`coalesce(${conversations.endReason}, '') <> 'spam'`,
          sql`coalesce(${conversations.resolvedAt}, ${conversations.updatedAt}, ${conversations.createdAt}) < ${cutoff}`,
          tombstoneId
            ? or(
                isNull(conversations.visitorPrincipalId),
                ne(conversations.visitorPrincipalId, tombstoneId),
              )
            : undefined,
        ),
      )
      .orderBy(asc(conversations.id))
      .limit(CONVERSATION_BATCH);

    if (eligible.length === 0) continue;
    const ids = eligible.map((r) => r.id);

    if (effective.action === "delete") {
      await snapshotConversationsIntoDailyStats(tx, ids);
      await scrubCustomerMailboxData(tx, ids, []);
      const msgs = await tx
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(inArray(conversationMessages.conversationId, ids));
      if (msgs.length > 0) {
        await tx.delete(files).where(
          inArray(
            files.messageId,
            msgs.map((m) => m.id),
          ),
        );
      }
      const deleted = await tx
        .delete(conversations)
        .where(inArray(conversations.id, ids))
        .returning({ id: conversations.id });
      affected += deleted.length;
    } else if (tombstoneId) {
      await scrubCustomerMailboxData(tx, ids, []);
      const msgs = await tx
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(inArray(conversationMessages.conversationId, ids));
      const msgIds = msgs.map((m) => m.id);
      if (msgIds.length > 0) {
        await tx.delete(files).where(inArray(files.messageId, msgIds));
        await tx
          .delete(conversationMessageTranslations)
          .where(
            inArray(
              conversationMessageTranslations.conversationMessageId,
              msgIds,
            ),
          );
        await tx
          .update(conversationMessages)
          .set({
            principalId: tombstoneId,
            content: "[Redacted by retention policy]",
            contentJson: null,
            attachments: null,
            metadata: null,
            redactedAt: new Date(),
            redactionReason: "retention_policy",
            updatedAt: new Date(),
          })
          .where(inArray(conversationMessages.id, msgIds));
      }
      await tx
        .delete(conversationSummaries)
        .where(inArray(conversationSummaries.conversationId, ids));
      const updated = await tx
        .update(conversations)
        .set({
          visitorPrincipalId: tombstoneId,
          visitorEmail: null,
          subject: "[Redacted by retention policy]",
          lastMessagePreview: "[Redacted by retention policy]",
          csatComment: null,
          customAttributes: {},
          updatedAt: new Date(),
        })
        .where(
          and(
            inArray(conversations.id, ids),
            ne(conversations.visitorPrincipalId, tombstoneId),
          ),
        )
        .returning({ id: conversations.id });
      affected += updated.length;
    }
  }

  // 2. Spam conversations (uses conversations_spam_resolved_at_idx).
  const spamDays =
    defaultPolicy?.spamAfterDays ??
    policies.find((p) => p.spamAfterDays !== null)?.spamAfterDays ??
    null;
  if (spamDays) {
    const cutoff = new Date(Date.now() - spamDays * 86_400_000);
    const spamRows = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.status, "closed"),
          eq(conversations.endReason, "spam"),
          lt(conversations.resolvedAt, cutoff),
        ),
      )
      .limit(CONVERSATION_BATCH);
    if (spamRows.length > 0) {
      const spamIds = spamRows.map((r) => r.id);
      await scrubCustomerMailboxData(tx, spamIds, []);
      const spamMsgs = await tx
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(inArray(conversationMessages.conversationId, spamIds));
      if (spamMsgs.length > 0) {
        await tx.delete(files).where(
          inArray(
            files.messageId,
            spamMsgs.map((m) => m.id),
          ),
        );
      }
      const deleted = await tx
        .delete(conversations)
        .where(inArray(conversations.id, spamIds))
        .returning({ id: conversations.id });
      affected += deleted.length;
    }
  }

  // 3. Soft-deleted messages, comments, and posts past grace period.
  const softDays =
    defaultPolicy?.softDeletedAfterDays ??
    policies.find((p) => p.softDeletedAfterDays !== null)
      ?.softDeletedAfterDays ??
    null;
  if (softDays) {
    const cutoff = new Date(Date.now() - softDays * 86_400_000);
    const expiredMsgs = await tx
      .select({ id: conversationMessages.id })
      .from(conversationMessages)
      .where(
        and(
          isNotNull(conversationMessages.deletedAt),
          lt(conversationMessages.deletedAt, cutoff),
        ),
      );
    if (expiredMsgs.length > 0) {
      const expiredIds = expiredMsgs.map((m) => m.id);
      await tx.delete(files).where(inArray(files.messageId, expiredIds));
      const delMsgs = await tx
        .delete(conversationMessages)
        .where(inArray(conversationMessages.id, expiredIds))
        .returning({ id: conversationMessages.id });
      affected += delMsgs.length;
    }

    const delComments = await tx
      .delete(postComments)
      .where(
        and(
          isNotNull(postComments.deletedAt),
          lt(postComments.deletedAt, cutoff),
        ),
      )
      .returning({ id: postComments.id });
    affected += delComments.length;

    const delPosts = await tx
      .delete(posts)
      .where(and(isNotNull(posts.deletedAt), lt(posts.deletedAt, cutoff)))
      .returning({ id: posts.id });
    affected += delPosts.length;
  }

  // 4. AI tool calls, assistant events, and message translation caches.
  const aiDays =
    defaultPolicy?.aiLogsAfterDays ??
    policies.find((p) => p.aiLogsAfterDays !== null)?.aiLogsAfterDays ??
    null;
  if (aiDays) {
    const cutoff = new Date(Date.now() - aiDays * 86_400_000);
    const toolRes = await tx.execute(
      sql`DELETE FROM quills.assistant_tool_calls WHERE (workspace_id, id) IN (SELECT workspace_id, id FROM quills.assistant_tool_calls WHERE created_at < ${cutoff} ORDER BY created_at LIMIT ${LOG_BATCH})`,
    );
    affected += toolRes.rowCount ?? 0;

    const eventRes = await tx.execute(
      sql`DELETE FROM quills.assistant_events WHERE (workspace_id, id) IN (SELECT workspace_id, id FROM quills.assistant_events WHERE created_at < ${cutoff} ORDER BY created_at LIMIT ${LOG_BATCH})`,
    );
    affected += eventRes.rowCount ?? 0;

    const transRes = await tx.execute(
      sql`DELETE FROM quills.conversation_message_translations WHERE (workspace_id, id) IN (SELECT workspace_id, id FROM quills.conversation_message_translations WHERE created_at < ${cutoff} ORDER BY created_at LIMIT ${LOG_BATCH})`,
    );
    affected += transRes.rowCount ?? 0;
  }

  return affected;
}

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listPolicies)
  .openapi(...upsertPolicy)
  .openapi(...deletePolicy);
