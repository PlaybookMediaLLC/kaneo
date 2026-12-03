export type AuditProjectionRule = {
  /** Collision-free 2-segment `feedback.<verb>` action name. */
  action: string;
  /** Optional override when event.entityType needs normalization. */
  targetType?: string;
  /** Strict per-event metadata key allowlist (structural IDs, enums, counts only). */
  allowPayload?: readonly string[];
  /** Explicit key renames applied before allowlist check (e.g. apiKeyId -> keyId). */
  renamePayload?: Readonly<Record<string, string>>;
  /** Skip customer/anonymous self-service mutations (e.g. portal user deleting own post). */
  teammateOnly?: boolean;
  /** Static structural kind tag when multiple source events share one action. */
  defaultKind?: string;
};

const rule = (
  action: string,
  allowPayload?: readonly string[],
  options?: Pick<
    AuditProjectionRule,
    "renamePayload" | "teammateOnly" | "defaultKind" | "targetType"
  >,
): AuditProjectionRule => ({
  action,
  ...(allowPayload ? { allowPayload } : {}),
  ...options,
});

const settingsRule = (kind: string) =>
  rule(
    "feedback.settings_updated",
    ["fields", "kind", "status", "requireApproval"],
    { defaultKind: kind },
  );

const KEY_RENAME = { apiKeyId: "keyId" } as const;

/**
 * Declarative projection table for all 7 feedback admin audit categories:
 * moderation, merge, board/status/settings, import, export, API keys/webhooks/secrets,
 * and integrations. Non-listed events (such as noisy `user.lead_merged` or routine votes)
 * are never bridged into `public.admin_audit_log`.
 */
export const QUILLS_ADMIN_AUDIT_RULES: Readonly<
  Record<string, AuditProjectionRule>
> = {
  // 1. Moderation
  "post.approved": rule("feedback.post_approved"),
  "post.rejected": rule("feedback.post_rejected"),
  "post.visibility_changed": rule("feedback.post_visibility_changed", [
    "status",
    "kind",
    "fields",
  ]),
  "post.deleted": rule("feedback.post_deleted", undefined, {
    teammateOnly: true,
  }),
  "comment.approved": rule("feedback.comment_approved"),
  "comment.rejected": rule("feedback.comment_rejected"),
  "comment.deleted": rule("feedback.comment_deleted", undefined, {
    teammateOnly: true,
  }),
  "spam_block.created": rule("feedback.spam_block_created", ["kind"]),
  "spam_block.deleted": rule("feedback.spam_block_deleted", ["kind"]),
  "user.blocked": rule("feedback.user_blocked"),
  "user.unblocked": rule("feedback.user_unblocked"),
  "settings.moderation_updated": rule("feedback.moderation_settings_updated", [
    "requireApproval",
  ]),

  // 2. Merge (intentionally excludes noisy `user.lead_merged`)
  "post.merged": rule("feedback.post_merged", ["canonicalPostId"]),
  "post.unmerged": rule("feedback.post_unmerged", ["canonicalPostId"]),
  "conversation.merged": rule("feedback.conversation_merged", [
    "targetConversationId",
    "count",
  ]),
  "conversation.merge_undone": rule("feedback.conversation_merge_undone", [
    "sourceId",
    "targetId",
  ]),
  "ticket.merged": rule("feedback.ticket_merged", ["targetTicketId", "count"]),
  "ticket.merge_undone": rule("feedback.ticket_merge_undone", [
    "sourceId",
    "targetId",
  ]),
  "user.merged": rule("feedback.user_merged", ["targetPrincipalId", "count"]),
  "user.merge_undone": rule("feedback.user_merge_undone", [
    "sourcePrincipalId",
    "targetPrincipalId",
  ]),

  // 3. Board / status / settings / domains / brands / portal invites
  "board.created": rule("feedback.board_created", ["slug"]),
  "board.updated": rule("feedback.board_updated", ["slug", "fields"]),
  "board.deleted": rule("feedback.board_deleted", ["slug"]),
  "board.settings_updated": rule("feedback.board_settings_updated", ["fields"]),
  "board.project_linked": rule("feedback.board_project_linked", ["projectId"]),
  "board.project_unlinked": rule("feedback.board_project_unlinked", [
    "projectId",
  ]),
  "status.created": rule("feedback.status_created", ["slug"]),
  "status.updated": rule("feedback.status_updated", ["slug", "fields"]),
  "status.deleted": rule("feedback.status_deleted", ["slug"]),
  "settings.portal_updated": settingsRule("portal"),
  "settings.branding_updated": settingsRule("branding"),
  "settings.widget_updated": settingsRule("widget"),
  "settings.developer_updated": settingsRule("developer"),
  "settings.labs_updated": settingsRule("labs"),
  "settings.portal_access_updated": settingsRule("portal_access"),
  "settings.portal_sign_in_updated": settingsRule("portal_sign_in"),
  "settings.powered_by_updated": settingsRule("powered_by"),
  "settings.changelog_updated": settingsRule("changelog"),
  "settings.help_center_updated": settingsRule("help_center"),
  "settings.status_updated": settingsRule("status"),
  "settings.scoring_updated": settingsRule("scoring"),
  "settings.preset_applied": settingsRule("preset"),
  "settings.setup_state_updated": settingsRule("setup_state"),
  "custom_domain.set": rule("feedback.domain_updated", ["kind", "status"], {
    defaultKind: "set",
  }),
  "custom_domain.removed": rule("feedback.domain_updated", ["kind", "status"], {
    defaultKind: "removed",
  }),
  "custom_domain.verification_requested": rule(
    "feedback.domain_updated",
    ["kind", "status"],
    { defaultKind: "verification_requested" },
  ),
  "custom_domain.checked": rule("feedback.domain_updated", ["kind", "status"], {
    defaultKind: "checked",
  }),
  "sending_domain.created": rule(
    "feedback.sending_domain_updated",
    ["kind", "status"],
    { defaultKind: "created" },
  ),
  "sending_domain.checked": rule(
    "feedback.sending_domain_updated",
    ["kind", "status"],
    { defaultKind: "checked" },
  ),
  "sending_domain.deleted": rule(
    "feedback.sending_domain_updated",
    ["kind", "status"],
    { defaultKind: "deleted" },
  ),
  "sending_domain.checks_restarted": rule(
    "feedback.sending_domain_updated",
    ["kind", "status"],
    { defaultKind: "checks_restarted" },
  ),
  "brand.created": rule("feedback.brand_updated", ["slug", "fields"], {
    defaultKind: "created",
  }),
  "brand.updated": rule("feedback.brand_updated", ["slug", "fields"], {
    defaultKind: "updated",
  }),
  "brand.deleted": rule("feedback.brand_updated", ["slug", "fields"], {
    defaultKind: "deleted",
  }),
  "portal.invite_sent": rule("feedback.portal_invite_sent", ["kind"]),
  "portal.invite_resent": rule("feedback.portal_invite_sent", ["kind"], {
    defaultKind: "resent",
  }),
  "portal.invite_link_created": rule("feedback.portal_invite_sent", ["kind"], {
    defaultKind: "link_created",
  }),
  "portal.invite_canceled": rule("feedback.portal_invite_revoked"),

  // 4. Import
  "import.requested": rule("feedback.import_requested", [
    "kind",
    "format",
    "boardId",
  ]),
  "import.finished": rule("feedback.import_completed", [
    "status",
    "kind",
    "format",
  ]),
  "workspace.imported": rule("feedback.workspace_imported", ["runId"]),
  "company.imported": rule("feedback.company_imported", ["created", "updated"]),
  "changelog.subscribers_imported": rule(
    "feedback.subscribers_imported",
    ["imported"],
    { defaultKind: "changelog" },
  ),
  "status.subscribers_imported": rule(
    "feedback.subscribers_imported",
    ["imported"],
    { defaultKind: "status" },
  ),

  // 5. Export
  "export.requested": rule("feedback.export_requested", ["kind", "format"]),
  "export.finished": rule("feedback.export_completed", [
    "status",
    "format",
    "sizeBytes",
    "kind",
  ]),
  "export.downloaded": rule("feedback.export_downloaded", [
    "format",
    "sizeBytes",
    "kind",
  ]),
  "export_schedule.updated": rule("feedback.export_schedule_updated", [
    "kind",
    "status",
  ]),
  "export_schedule.deleted": rule("feedback.export_schedule_deleted"),
  "privacy.access_requested": rule("feedback.privacy_export_requested", [
    "kind",
  ]),
  "privacy.access_completed": rule(
    "feedback.privacy_export_completed",
    ["status", "sizeBytes"],
    { renamePayload: { exportBytes: "sizeBytes" } },
  ),
  "privacy.access_downloaded": rule("feedback.privacy_export_downloaded", [
    "format",
    "sizeBytes",
    "kind",
  ]),
  "privacy.export_downloaded": rule("feedback.privacy_export_downloaded", [
    "format",
    "sizeBytes",
    "kind",
  ]),
  "status.subscribers_exported": rule("feedback.subscribers_exported", [
    "format",
    "sizeBytes",
    "count",
  ]),
  "subscribers.exported": rule("feedback.subscribers_exported", [
    "format",
    "sizeBytes",
    "count",
  ]),

  // 6. API keys / webhooks / secrets / transcripts
  "app.registered": rule(
    "feedback.api_key_created",
    ["keyId", "grantedScopes"],
    { renamePayload: KEY_RENAME },
  ),
  "api_key.created": rule(
    "feedback.api_key_created",
    ["keyId", "grantedScopes"],
    { renamePayload: KEY_RENAME },
  ),
  "app.revoked": rule("feedback.api_key_revoked", ["keyId"], {
    renamePayload: KEY_RENAME,
  }),
  "app.deleted": rule("feedback.api_key_revoked", ["keyId"], {
    renamePayload: KEY_RENAME,
  }),
  "api_key.revoked": rule("feedback.api_key_revoked", ["keyId"], {
    renamePayload: KEY_RENAME,
  }),
  "app.updated": rule(
    "feedback.app_updated",
    ["keyId", "fields", "grantedScopes"],
    { renamePayload: KEY_RENAME },
  ),
  "webhook.created": rule("feedback.webhook_created", ["fields"]),
  "webhook.updated": rule("feedback.webhook_updated", ["fields"]),
  "webhook.deleted": rule("feedback.webhook_deleted"),
  "webhook.secret_rotated": rule("feedback.webhook_secret_rotated"),
  "settings.widget_secret_rotated": rule("feedback.widget_secret_rotated"),
  "settings.widget_secret_viewed": rule("feedback.widget_secret_read"),
  "settings.widget_secret_read": rule("feedback.widget_secret_read"),
  "settings.widget_install_code_minted": rule(
    "feedback.widget_install_code_minted",
  ),
  "settings.widget_install_code_redeemed": rule(
    "feedback.widget_install_code_redeemed",
  ),
  "settings.ai_provider_keys_updated": rule(
    "feedback.ai_provider_keys_updated",
    ["providerName", "status"],
  ),
  "conversation.transcript_exported": rule("feedback.transcript_exported", [
    "format",
    "sizeBytes",
  ]),
  "conversation.transcript_read": rule("feedback.transcript_exported", [
    "format",
    "sizeBytes",
  ]),

  // 7. Integrations & connectors
  "integration.connected": rule("feedback.integration_connected", [
    "integrationType",
    "channel",
  ]),
  "integration.updated": rule("feedback.integration_updated", [
    "integrationType",
    "fields",
  ]),
  "integration.deleted": rule("feedback.integration_deleted", [
    "integrationType",
  ]),
  "integration.channel_added": rule(
    "feedback.integration_channel_changed",
    ["integrationType", "channel"],
    { defaultKind: "added" },
  ),
  "integration.channel_updated": rule(
    "feedback.integration_channel_changed",
    ["integrationType", "channel"],
    { defaultKind: "updated" },
  ),
  "integration.channel_removed": rule(
    "feedback.integration_channel_changed",
    ["integrationType", "channel"],
    { defaultKind: "removed" },
  ),
  "integration.platform_credentials_saved": rule(
    "feedback.integration_credentials_changed",
    ["integrationType", "providerName"],
    { defaultKind: "saved" },
  ),
  "integration.platform_credentials_deleted": rule(
    "feedback.integration_credentials_changed",
    ["integrationType", "providerName"],
    { defaultKind: "deleted" },
  ),
  "integration.status_sync_enabled": rule(
    "feedback.integration_status_sync_changed",
    ["integrationType", "status"],
    { defaultKind: "enabled" },
  ),
  "integration.status_sync_disabled": rule(
    "feedback.integration_status_sync_changed",
    ["integrationType", "status"],
    { defaultKind: "disabled" },
  ),
  "integration.status_mappings_updated": rule(
    "feedback.integration_status_sync_changed",
    ["integrationType", "status"],
    { defaultKind: "mappings_updated" },
  ),
  "integration_sync.recovered": rule("feedback.integration_sync_recovered", [
    "integrationType",
    "status",
  ]),
  "assistant_connector.created": rule(
    "feedback.connector_changed",
    ["providerName", "fields", "status"],
    { defaultKind: "created" },
  ),
  "assistant_connector.updated": rule(
    "feedback.connector_changed",
    ["providerName", "fields", "status"],
    { defaultKind: "updated" },
  ),
  "assistant_connector.refreshed": rule(
    "feedback.connector_changed",
    ["providerName", "fields", "status"],
    { defaultKind: "refreshed" },
  ),
  "assistant_connector.connected": rule(
    "feedback.connector_changed",
    ["providerName", "fields", "status"],
    { defaultKind: "connected" },
  ),
  "assistant_connector.deleted": rule(
    "feedback.connector_changed",
    ["providerName", "fields", "status"],
    { defaultKind: "deleted" },
  ),
};
