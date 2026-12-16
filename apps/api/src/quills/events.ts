import { createId, isValidTypeId, type AuditLogId } from "@kaneo/ids";
import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Database, QuillsActor } from "../database/quills/client";
import { auditLog } from "../database/quills/schema/audit-log";
import { events } from "../database/quills/schema/events";
import { jobQueue } from "../database/quills/schema/job-queue";
import { enqueueQuillsEvent } from "./jobs/queue";

/**
 * The largest serialized receipt: the largest allowlisted settings area is custom CSS (up to 50 KB)
 * before and after, with room for the theme and other small fields.
 */
export const RECEIPT_MAX_BYTES = 128 * 1024;
/**
 * A settings receipt (decision D11): the before and after values of one settings write. The caller
 * allowlists the fields; a secret, a token or a credential never enters a receipt. It goes only into
 * the audit row's metadata (`metadata.receipt`), never into the outbox event, its jobs or a webhook.
 * Settings undo parses `metadata.receipt` with this schema.
 */
export const receiptSchema = z
  .object({
    area: z.string().min(1).max(64),
    before: z.record(z.string().max(100), z.json()),
    after: z.record(z.string().max(100), z.json()),
  })
  .refine(
    (receipt) =>
      Buffer.byteLength(JSON.stringify(receipt)) <= RECEIPT_MAX_BYTES,
    "The settings receipt is too large.",
  );

export const changeSchema = z.object({
  type: z.enum([
    "board.project_linked",
    "board.project_unlinked",
    "post.task_linked",
    "post.task_unlinked",
    // RFC 0005: the board rule made no task; the payload names the teammate to tell and the reason.
    "post.task_create_failed",
    // #92: one update to the request's followers on every chosen channel; the payload names the update.
    "post.update_sent",
    "team.bound",
    "team.unbound",
    "workspace.imported",
    "user.created",
    "user.identified",
    "user.contact_email_code_requested",
    "user.updated",
    "user.deleted",
    "user.lead_merged",
    "user.merged",
    "user.merge_undone",
    "contact_identity.added",
    "contact_identity.removed",
    "user.tagged",
    "user.untagged",
    "user.blocked",
    "conversation.ip_blocked",
    "conversation.ip_unblocked",
    "spam_block.created",
    "spam_block.deleted",
    "conversation.requester_changed",
    "conversation.breach_update_sent",
    "conversation.solution_offered",
    "request_link.revoked",
    "settings.reopen_policy_updated",
    "settings.csat_updated",
    "settings.notification_defaults_updated",
    "csat.low",
    "webhook.failing",
    "webhook.replay_requested",
    "brand.created",
    "brand.updated",
    "brand.deleted",
    "email_template.updated",
    "notification.digest_sent",
    "user.unblocked",
    "user.company_set",
    "user.company_removed",
    "company.created",
    "company.updated",
    "company.deleted",
    // #79: a company CSV import (counts only, never revenue).
    "company.imported",
    "user_attribute.created",
    "user_attribute.updated",
    "user_attribute.deleted",
    "company_attribute.created",
    "company_attribute.updated",
    "company_attribute.deleted",
    "segment.created",
    "segment.updated",
    "segment.deleted",
    "segment.members_added",
    "segment.members_removed",
    "segment.evaluated",
    "segment.evaluated_all",
    "team.updated",
    "team.deleted",
    "settings.portal_updated",
    "settings.branding_updated",
    "settings.widget_updated",
    "settings.widget_secret_rotated",
    "settings.widget_install_code_minted",
    "settings.developer_updated",
    "settings.labs_updated",
    "file.created",
    "file.deleted",
    "settings.logo_updated",
    "settings.logo_removed",
    "settings.favicon_updated",
    "settings.favicon_removed",
    "settings.header_logo_updated",
    "settings.header_logo_removed",
    "board.created",
    "board.updated",
    "board.deleted",
    "post.created",
    "post.updated",
    "post.status_changed",
    "post.moved",
    "post.owner_changed",
    "post.tags_changed",
    "post.deleted",
    "post.restored",
    "post.voted",
    "post.unvoted",
    "comment.created",
    "comment.updated",
    "comment.deleted",
    "comment.restored",
    "comment.pinned",
    "comment.unpinned",
    "comment.reacted",
    "comment.unreacted",
    "webhook.created",
    "webhook.updated",
    "webhook.deleted",
    "webhook.secret_rotated",
    "post.subscription_changed",
    "changelog.subscription_changed",
    "changelog.subscribers_imported",
    "tag.created",
    "tag.updated",
    "tag.deleted",
    "status.created",
    "status.updated",
    "status.deleted",
    "status.reordered",
    "roadmap.created",
    "roadmap.updated",
    "roadmap.deleted",
    "roadmap.reordered",
    "roadmap.column_created",
    "roadmap.column_updated",
    "roadmap.column_deleted",
    "changelog.created",
    "changelog.updated",
    "changelog.published",
    "changelog.deleted",
    // Issue #76: a teammate wrote or removed an entry's version in one language.
    "changelog.translation_saved",
    "changelog.translation_deleted",
    "changelog.category_created",
    "changelog.category_updated",
    "changelog.category_deleted",
    "changelog.category_reordered",
    "settings.changelog_updated",
    "settings.moderation_updated",
    "post.approved",
    "post.rejected",
    "comment.approved",
    "comment.rejected",
    "post.merged",
    "post.unmerged",
    "post_view.created",
    "post_view.deleted",
    "settings.portal_access_updated",
    "settings.portal_sign_in_updated",
    "settings.widget_install_code_redeemed",
    "portal.access_denied",
    "customer.profile_updated",
    "customer.profile_unlinked",
    "help_center.category_created",
    "help_center.category_updated",
    "help_center.category_deleted",
    "help_center.category_restored",
    "help_center.categories_reordered",
    "help_center.category_translation_saved",
    "help_center.category_translation_deleted",
    "help_center.article_created",
    "help_center.article_updated",
    "help_center.article_published",
    "help_center.article_unpublished",
    "help_center.article_deleted",
    "help_center.article_restored",
    "help_center.articles_reordered",
    "help_center.article_feedback_recorded",
    "help_center.article_feedback_reason_added",
    "help_center.article_translation_saved",
    "help_center.article_translation_status_changed",
    "help_center.article_translation_deleted",
    "help_center.redirect_rule_created",
    "help_center.redirect_rule_deleted",
    "settings.help_center_updated",
    "settings.status_updated",
    "status.component_created",
    "status.component_updated",
    "status.component_changed",
    "status.component_deleted",
    "status.components_reordered",
    "status.group_created",
    "status.group_updated",
    "status.group_deleted",
    "status.groups_reordered",
    "status.history_cleared",
    "status.incident_published",
    "status.incident_created",
    "status.incident_updated",
    "status.incident_update_posted",
    "status.incident_resolved",
    "status.incident_deleted",
    "status.maintenance_started",
    "status.template_created",
    "status.template_updated",
    "status.template_deleted",
    "status.subscriber_added",
    "status.subscribers_imported",
    "status.subscriber_removed",
    "status.subscribed",
    "status.unsubscribed",
    "integration.connected",
    "integration.updated",
    "integration.deleted",
    "integration.channel_added",
    "integration.channel_updated",
    "integration.channel_removed",
    "integration_sync.recovered",
    "post.integration_sync_requested",
    "custom_domain.set",
    "custom_domain.removed",
    "custom_domain.verification_requested",
    "settings.powered_by_updated",
    "custom_domain.checked",
    "workspace.wipe_requested",
    "workspace.wiped",
    "ticket.created",
    "ticket.status_changed",
    "ticket.priority_changed",
    "ticket.assigned",
    "ticket.bulk_updated",
    "ticket.note_added",
    "ticket.replied",
    "ticket.watcher_added",
    "ticket.watcher_removed",
    "ticket.tracker_linked",
    "ticket.tracker_unlinked",
    "ticket.conversation_linked",
    "ticket.external_linked",
    "ticket.external_unlinked",
    "ticket.issue_requested",
    "ticket_status.created",
    "ticket_status.updated",
    "ticket_status.deleted",
    "ticket_status.reordered",
    "ticket_type.created",
    "ticket_type.updated",
    "ticket_type.archived",
    "ticket_type.restored",
    "macro.created",
    "macro.updated",
    "macro.deleted",
    "macro.applied",
    "sla_policy.created",
    "sla_policy.updated",
    "sla_policy.archived",
    "sla_policy.restored",
    "settings.ticket_stage_labels_updated",
    "settings.default_sla_policy_updated",
    "settings.office_hours_updated",
    "settings.conversation_routing_updated",
    "settings.email_auto_ack_updated",
    "settings.away_reply_updated",
    "settings.spam_filter_updated",
    "settings.undo_send_updated",
    "channel_account.inbound_updated",
    "channel_account.sending_address_saved",
    "channel_account.smtp_updated",
    "channel_account.deleted",
    "sending_domain.created",
    "sending_domain.checked",
    "sending_domain.deleted",
    "sending_domain.checks_restarted",
    "conversation.status_changed",
    "conversation.assigned",
    "conversation.priority_changed",
    "conversation.attribute_changed",
    "conversation.tags_changed",
    "conversation.read",
    "conversation.updated",
    "conversation.participant_added",
    "conversation.participant_removed",
    "conversation.bulk_updated",
    "conversation.merged",
    "conversation.merge_undone",
    "conversation.deleted",
    "ticket.merged",
    "ticket.merge_undone",
    "message.created",
    "message.send_scheduled",
    "message.send_recalled",
    "message.note_created",
    "message.updated",
    "message.note_updated",
    "message.deleted",
    "message.note_deleted",
    "message.reacted",
    "message.unreacted",
    "conversation_tag.created",
    "conversation_tag.updated",
    "conversation_tag.archived",
    "conversation_tag.restored",
    "conversation_tag.deleted",
    "conversation_attribute.created",
    "conversation_attribute.updated",
    "conversation_attribute.archived",
    "conversation_attribute.restored",
    "conversation_view.created",
    "conversation_view.updated",
    "conversation_view.deleted",
    "agent.availability_changed",
    "portal.invite_sent",
    "portal.invite_resent",
    "portal.invite_canceled",
    "portal.invite_link_created",
    "portal.invite_accepted",
    "settings.widget_hero_image_updated",
    "settings.widget_hero_image_removed",
    "settings.widget_icon_updated",
    "settings.widget_icon_removed",
    "export.requested",
    "export.finished",
    "import.requested",
    "import.finished",
    "workflow.created",
    "workflow.updated",
    "workflow.deleted",
    "workflow.reordered",
    "workflow.published",
    "workflow.paused",
    "workflow.version_restored",
    "workflow.run_requested",
    "settings.workflow_abandoned_auto_close_updated",
    "settings.workflow_close_spam_updated",
    "settings.assistant_updated",
    "assistant_guidance.created",
    "assistant_guidance.updated",
    "assistant_guidance.deleted",
    "assistant_guidance.reordered",
    "assistant_snippet.created",
    "assistant_snippet.updated",
    "assistant_snippet.deleted",
    "assistant_skill.created",
    "assistant_skill.updated",
    "assistant_skill.deleted",
    "assistant_web_source.added",
    "assistant_web_source.updated",
    "assistant_web_source.deleted",
    "assistant_web_source.fetched",
    "assistant_document.created",
    "assistant_document.deleted",
    "assistant_connector.deleted",
    "assistant.turn_failed",
    "assistant.turn_requested",
    "assistant_run.requested",
    "assistant_run.completed",
    "assistant_action.proposed",
    "assistant_action.approved",
    "assistant_action.rejected",
    "assistant_action.completed",
    "assistant.embeddings_requested",
    "merge_suggestion.dismissed",
    "merge_suggestion.restored",
    "knowledge_suggestion.created",
    "knowledge_suggestion.attached",
    "knowledge_suggestion.answered",
    "knowledge_suggestion.drafted",
    "knowledge_suggestion.updated",
    "knowledge_suggestion.approved",
    "knowledge_suggestion.dismissed",
    "post.merge_check_requested",
    "post.sentiment_requested",
    "post.tags_backfill_requested",
    "conversation.summary_requested",
    "conversation.summarized",
    "conversation.post_unlinked",
    "ticket.summary_requested",
    "ticket.summarized",
    "help_center.article_translation_requested",
    "conversation.created",
    "conversation.csat_submitted",
    // P7b: OAuth integrations, status sync and inbound mail.
    "integration.platform_credentials_saved",
    "integration.platform_credentials_deleted",
    "integration.status_sync_enabled",
    "integration.status_sync_disabled",
    "integration.status_mappings_updated",
    "conversation.email_received",
    // RFC 0001 (#131), by lane: C1, G1, G2, X1, B1, M1. Lane G1 also uses "user.identified" (above).
    "assistant_connector.created",
    "assistant_connector.updated",
    "assistant_connector.refreshed",
    "assistant_connector.connected",
    "slack_agent.settings_updated",
    "github_inbox.settings_updated",
    "github_inbox.message_retried",
    "integration.hook_received",
    "conversation.agent_started",
    "app.post_linked",
    "app.post_unlinked",
    "app.post_created",
    "app.registered",
    "app.updated",
    "branding.auto_started",
    "branding.offer_accepted",
    "branding.offer_declined",
    "branding.auto_undone",
    "settings.undone",
    "conversation.test_deleted",
    // RFC 0003 (feedback value). "changelog.published" (above) is reused.
    "signal.created",
    "signal.accepted",
    "signal.dismissed",
    // Lane L1: a dismissed signal goes back to the review queue.
    "signal.restored",
    "survey.created",
    "survey.updated",
    "survey.closed",
    "survey.responded",
    "post.scored",
    // #79: the team's scoring factors.
    "settings.scoring_updated",
    "post.vote_importance_set",
    "changelog.reacted",
    "changelog.unreacted",
    "board.settings_updated",
    // RFC 0003 lane L2: a deleted draft survey.
    "survey.deleted",
    // Wave 3 (#302, #314, #315): AI budgets, honest resolutions, KB freshness & search synonyms.
    "settings.ai_budget_updated",
    "settings.ai_provider_keys_updated",
    "assistant.resolution_feedback_recorded",
    "help_center.article_freshness_updated",
    "help_center.article_reviewed",
    "help_center.article_stale_flagged",
    "help_center.search_synonym_created",
    "help_center.search_synonym_deleted",
    // Wave 4 (#327, #307): scheduled workspace backups, lean presets and setup state.
    "export_schedule.updated",
    "export_schedule.deleted",
    "settings.preset_applied",
    "settings.setup_state_updated",
    // #329: Privacy built in (erasure, redaction, retention schedules, access requests).
    "privacy.customer_erased",
    "privacy.access_requested",
    "privacy.access_completed",
    "privacy.retention_updated",
    "message.redacted",
    // #299: AI customer agent guardrails, drafts, evals, and deterministic handoff.
    "assistant_decline_topic.created",
    "assistant_decline_topic.updated",
    "assistant_decline_topic.deleted",
    "assistant_eval.recorded",
    "assistant_draft.created",
    "assistant_draft.sent",
    "assistant_draft.dismissed",
    "conversation.handed_off",
    // #298: Verified release loop and ticket-post linking.
    "release.verified",
    "release.shipped",
    "ticket.post_linked",
    // #94: Item-level shares for limited_collaborator seats.
    "item_share.created",
    "item_share.revoked",
    // #126: Dedicated visibility event & sensitive-read audit events.
    "post.visibility_changed",
    "export.downloaded",
    "privacy.export_downloaded",
    "status.subscribers_exported",
    "conversation.transcript_exported",
    "settings.widget_secret_viewed",
    // #12: GitHub agent intake events.
    "agent_intake.config_updated",
    "agent_intake.run_recorded",
    "agent_intake.triggered",
    "agent_intake.canceled",
    // #297: Unified work-item link graph, sync ledger, and per-project status map.
    "link.created",
    "link.deleted",
    "link.state_changed",
    "project_status_map.updated",
    // #301: Shared & collaborative email mailboxes, two-way sync, shares, drafts, reprocess.
    "mailbox.connected",
    "mailbox.updated",
    "mailbox.disconnected",
    "mailbox.sync_stalled",
    "mailbox.no_inbound_alert",
    "mailbox.auth_error",
    "conversation.message_synced",
    "conversation.share_added",
    "conversation.share_revoked",
    "conversation.draft_updated",
    "conversation.draft_deleted",
    "conversation.message_reprocessed",
    "conversation.starred",
    "conversation.moved",
    // Track C: QA monitors, AI releases, Operator, Voice & Channels.
    "qa_scorecard.created",
    "qa_scorecard.updated",
    "qa_scorecard.deleted",
    "qa_evaluation.created",
    "qa_evaluation.updated",
    "assistant_release.created",
    "assistant_release.promoted",
    "assistant_release.rolled_back",
    "operator_thread.created",
    "operator_proposal.created",
    "operator_proposal.applied",
    "operator_proposal.rejected",
    "voice_call.started",
    "voice_call.updated",
    "voice_call.ended",
    "channel_account.updated",
  ]),
  entityType: z.enum([
    "board",
    "post",
    "team",
    "workspace",
    "principal",
    "company",
    "user_attribute",
    "company_attribute",
    "segment",
    "file",
    "settings",
    "comment",
    "webhook",
    "tag",
    "status",
    "roadmap",
    "changelog",
    "post_view",
    "article",
    "help_center_category",
    "redirect_rule",
    "status_component",
    "status_group",
    "status_incident",
    "status_template",
    "integration",
    "integration_sync",
    "custom_domain",
    "ticket",
    "ticket_status",
    "ticket_type",
    "macro",
    "sla_policy",
    "channel_account",
    "sending_domain",
    "conversation",
    "conversation_message",
    "conversation_tag",
    "conversation_attribute",
    "conversation_view",
    "spam_block",
    "contact_identity",
    "contact_merge",
    "support_merge",
    "portal_invite",
    "export_run",
    "export_schedule",
    "import_run",
    "workflow",
    "assistant_guidance",
    "assistant_snippet",
    "knowledge_suggestion",
    "assistant_skill",
    "assistant_web_source",
    "assistant_document",
    "assistant_connector",
    "assistant_run",
    "assistant_action",
    "assistant_involvement",
    "kb_synonym",
    "merge_suggestion",
    // RFC 0001: the sidebar app of lane X1.
    "app",
    // RFC 0003.
    "feedback_signal",
    "survey",
    "brand",
    "email_template",
    "notification",
    // #329.
    "privacy_request",
    "retention_policy",
    // #299.
    "agent_decline_topic",
    "ai_eval_run",
    "assistant_draft_reply",
    // #298.
    "verified_release",
    // #94 & #12.
    "item_share",
    "agent_intake_config",
    "agent_intake_run",
    // #297.
    "work_item_link",
    "project_status_map",
    // #301.
    "email_mailbox",
    "conversation_share",
    "conversation_draft",
    // Track C: QA monitors, AI releases, Operator & Voice.
    "qa_scorecard",
    "qa_evaluation",
    "assistant_release",
    "operator_thread",
    "operator_proposal",
    "voice_call",
  ]),
  entityId: z.string().min(1).max(200),
  payload: z.record(z.string(), z.string().max(500)).default({}),
  context: z
    .object({
      correlationId: z.string().max(200).optional(),
      causationId: z.string().max(200).optional(),
      depth: z.number().int().min(0).max(10).optional(),
      origin: z.string().max(200).optional(),
      private: z.boolean().optional(),
    })
    .optional(),
  receipt: receiptSchema.optional(),
  /**
   * The audit row ID of a receipt. The caller mints it (`createId("audit_log")`), so the response of
   * the write can name the receipt that undo takes. Only with a receipt; the outbox event never holds it.
   */
  receiptId: z
    .string()
    .refine((id) => isValidTypeId(id, "audit"), "Not an audit row ID")
    .optional(),
});
/** "user" is a teammate; portal and widget callers are customers or anonymous visitors. */
export const actorTypeSchema = z.enum(["user", "customer", "anonymous"]);
export type ChangeActor = {
  principalId: QuillsActor["principalId"] | null;
  actorType?: z.infer<typeof actorTypeSchema>;
};
export type ChangeRequestContext = {
  ipAddress?: string | null;
  userAgent?: string | null;
};
/**
 * Writes the audit row, the outbox event and its job in the caller's transaction.
 * `actor` null records a change that a worker made, with no teammate or customer actor.
 * A `receipt` goes only into the audit row's metadata (see receiptSchema).
 */
function buildEventContext(requestContext?: ChangeRequestContext) {
  const context: {
    deliver: true;
    ipAddress?: string;
    userAgent?: string;
  } = { deliver: true };
  if (requestContext?.ipAddress) context.ipAddress = requestContext.ipAddress;
  if (requestContext?.userAgent) context.userAgent = requestContext.userAgent;
  return context;
}

function buildAuditRow(input: {
  actor: ChangeActor | null;
  actorType: "user" | "customer" | "anonymous" | "system";
  change: Omit<z.output<typeof changeSchema>, "receipt" | "receiptId">;
  receipt: z.output<typeof receiptSchema> | undefined;
  receiptId: string | undefined;
  requestContext?: ChangeRequestContext;
}) {
  const { actor, actorType, change, receipt, receiptId, requestContext } =
    input;
  return {
    ...(receiptId && { id: receiptId as AuditLogId }),
    ...(receipt && { occurredAt: sql`clock_timestamp()` }),
    actorPrincipalId: actor?.principalId ?? null,
    actorType,
    ...(requestContext?.ipAddress && { actorIp: requestContext.ipAddress }),
    ...(requestContext?.userAgent && {
      actorUserAgent: requestContext.userAgent,
    }),
    eventType: change.type,
    targetType: change.entityType,
    targetId: change.entityId,
    metadata: receipt ? { ...change.payload, receipt } : change.payload,
    channel: actor ? ("api" as const) : ("system" as const),
  };
}

export async function recordQuillsChange(
  db: Database,
  actor: ChangeActor | null,
  input: z.input<typeof changeSchema>,
  requestContext?: ChangeRequestContext,
) {
  const { receipt, receiptId, context, ...change } = changeSchema.parse(input);
  if (receiptId && !receipt) throw new Error("A receipt ID needs a receipt");
  const actorType = actor
    ? actorTypeSchema.parse(actor.actorType ?? "user")
    : "system";
  const eventId = createId("event");
  await db.insert(auditLog).values(
    buildAuditRow({
      actor,
      actorType,
      change,
      receipt,
      receiptId,
      requestContext,
    }),
  );
  await db.insert(events).values({
    eventId,
    ...change,
    actorType,
    actorId: actor?.principalId ?? null,
    // Marks events recorded after delivery was enabled, so the worker never replays an older backlog.
    context: { ...buildEventContext(requestContext), ...context },
  });
  await enqueueQuillsEvent(db, eventId);
  return eventId;
}

/**
 * Batched variant of `recordQuillsChange` that inserts all audit rows, outbox events, and
 * job-queue rows without per-item DB loops (satisfies n-plus-one-db-loop guardrails).
 */
export type QuillsChange = z.input<typeof changeSchema>;

export async function recordQuillsChanges(
  db: Database,
  actor: ChangeActor | null,
  inputs: readonly z.input<typeof changeSchema>[],
): Promise<string[]> {
  if (!inputs.length) return [];
  const actorType = actor
    ? actorTypeSchema.parse(actor.actorType ?? "user")
    : "system";
  const parsed = inputs.map((input) => {
    const { receipt, receiptId, context, ...change } =
      changeSchema.parse(input);
    if (receiptId && !receipt) throw new Error("A receipt ID needs a receipt");
    return {
      eventId: createId("event"),
      receipt,
      receiptId,
      context,
      change,
    };
  });
  await db.insert(auditLog).values(
    parsed.map(({ receipt, receiptId, change }) => ({
      ...(receiptId && { id: receiptId as AuditLogId }),
      ...(receipt && { occurredAt: sql`clock_timestamp()` }),
      actorPrincipalId: actor?.principalId ?? null,
      actorType,
      eventType: change.type,
      targetType: change.entityType,
      targetId: change.entityId,
      metadata: receipt ? { ...change.payload, receipt } : change.payload,
      channel: actor ? "api" : "system",
    })),
  );
  await db.insert(events).values(
    parsed.map(({ eventId, context, change }) => ({
      eventId,
      ...change,
      actorType,
      actorId: actor?.principalId ?? null,
      context: { deliver: true, ...context },
    })),
  );
  await db
    .insert(jobQueue)
    .values(
      parsed.map(({ eventId }) => ({
        jobId: createId("job"),
        queue: "quills.event",
        dedupeKey: eventId,
        payload: { eventId },
        maxAttempts: 3,
      })),
    )
    .onConflictDoNothing();
  return parsed.map((entry) => entry.eventId);
}
