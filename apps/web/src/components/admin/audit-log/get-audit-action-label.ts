const ACTION_LABEL_KEYS = new Map([
  ["webhook.created", "settings:adminAuditLog.actions.webhookCreated"],
  ["webhook.updated", "settings:adminAuditLog.actions.webhookUpdated"],
  ["webhook.deleted", "settings:adminAuditLog.actions.webhookDeleted"],
  [
    "webhook.secret_rotated",
    "settings:adminAuditLog.actions.webhookSecretRotated",
  ],
  ["webhook.test", "settings:adminWebhooks.testEvent"],
  ["email.test_sent", "settings:adminAuditLog.actions.emailTestSent"],
  ["user.created", "settings:adminAuditLog.actions.userCreated"],
  ["user.updated", "settings:adminAuditLog.actions.userUpdated"],
  ["user.role_changed", "settings:adminAuditLog.actions.userRoleChanged"],
  ["user.deactivated", "settings:adminAuditLog.actions.userDeactivated"],
  ["user.reactivated", "settings:adminAuditLog.actions.userReactivated"],
  ["user.deleted", "settings:adminAuditLog.actions.userDeleted"],
  ["user.password_set", "settings:adminAuditLog.actions.userPasswordSet"],
  ["user.impersonated", "settings:adminAuditLog.actions.userImpersonated"],
  [
    "user.password_reset_sent",
    "settings:adminAuditLog.actions.userPasswordResetSent",
  ],
  [
    "user.verification_sent",
    "settings:adminAuditLog.actions.userVerificationSent",
  ],
  ["user.email_verified", "settings:adminAuditLog.actions.userEmailVerified"],
  ["user.avatar_changed", "settings:adminAuditLog.actions.userAvatarChanged"],
  ["user.avatar_removed", "settings:adminAuditLog.actions.userAvatarRemoved"],
  ["session.revoked", "settings:adminAuditLog.actions.sessionRevoked"],
  ["session.revoked_all", "settings:adminAuditLog.actions.sessionRevokedAll"],
  ["api_key.created", "settings:adminAuditLog.actions.apiKeyCreated"],
  ["api_key.revoked", "settings:adminAuditLog.actions.apiKeyRevoked"],
  [
    "workspace.member_added",
    "settings:adminAuditLog.actions.workspaceMemberAdded",
  ],
  [
    "workspace.member_removed",
    "settings:adminAuditLog.actions.workspaceMemberRemoved",
  ],
  [
    "workspace.member_role_changed",
    "settings:adminAuditLog.actions.workspaceMemberRoleChanged",
  ],
  [
    "workspace.owner_transferred",
    "settings:adminAuditLog.actions.workspaceOwnerTransferred",
  ],
  [
    "workspace.owner_transfer_initiated",
    "settings:adminAuditLog.actions.workspaceOwnerTransferInitiated",
  ],
  [
    "workspace.owner_transfer_accepted",
    "settings:adminAuditLog.actions.workspaceOwnerTransferAccepted",
  ],
  [
    "workspace.owner_transfer_declined",
    "settings:adminAuditLog.actions.workspaceOwnerTransferDeclined",
  ],
  [
    "workspace.owner_transfer_canceled",
    "settings:adminAuditLog.actions.workspaceOwnerTransferCanceled",
  ],
  ["workspace.archived", "settings:adminAuditLog.actions.workspaceArchived"],
  ["workspace.restored", "settings:adminAuditLog.actions.workspaceRestored"],
  ["workspace.deleted", "settings:adminAuditLog.actions.workspaceDeleted"],
  ["role.created", "settings:adminAuditLog.actions.roleCreated"],
  ["role.updated", "settings:adminAuditLog.actions.roleUpdated"],
  ["role.deleted", "settings:adminAuditLog.actions.roleDeleted"],
  [
    "instance.settings_updated",
    "settings:adminAuditLog.actions.instanceSettingsUpdated",
  ],
  [
    "instance.plugin_data_purged",
    "settings:adminAuditLog.actions.pluginDataPurged",
  ],
  [
    "feedback.post_approved",
    "settings:adminAuditLog.actions.feedbackPostApproved",
  ],
  [
    "feedback.post_rejected",
    "settings:adminAuditLog.actions.feedbackPostRejected",
  ],
  ["feedback.post_merged", "settings:adminAuditLog.actions.feedbackPostMerged"],
  [
    "feedback.post_unmerged",
    "settings:adminAuditLog.actions.feedbackPostUnmerged",
  ],
  [
    "feedback.post_visibility_changed",
    "settings:adminAuditLog.actions.feedbackPostVisibilityChanged",
  ],
  [
    "feedback.post_deleted",
    "settings:adminAuditLog.actions.feedbackPostDeleted",
  ],
  [
    "feedback.comment_approved",
    "settings:adminAuditLog.actions.feedbackCommentApproved",
  ],
  [
    "feedback.comment_rejected",
    "settings:adminAuditLog.actions.feedbackCommentRejected",
  ],
  [
    "feedback.comment_deleted",
    "settings:adminAuditLog.actions.feedbackCommentDeleted",
  ],
  [
    "feedback.spam_block_created",
    "settings:adminAuditLog.actions.feedbackSpamBlockCreated",
  ],
  [
    "feedback.spam_block_deleted",
    "settings:adminAuditLog.actions.feedbackSpamBlockDeleted",
  ],
  [
    "feedback.user_blocked",
    "settings:adminAuditLog.actions.feedbackUserBlocked",
  ],
  [
    "feedback.user_unblocked",
    "settings:adminAuditLog.actions.feedbackUserUnblocked",
  ],
  [
    "feedback.moderation_settings_updated",
    "settings:adminAuditLog.actions.feedbackModerationSettingsUpdated",
  ],
  [
    "feedback.conversation_merged",
    "settings:adminAuditLog.actions.feedbackConversationMerged",
  ],
  [
    "feedback.conversation_merge_undone",
    "settings:adminAuditLog.actions.feedbackConversationMergeUndone",
  ],
  [
    "feedback.ticket_merged",
    "settings:adminAuditLog.actions.feedbackTicketMerged",
  ],
  [
    "feedback.ticket_merge_undone",
    "settings:adminAuditLog.actions.feedbackTicketMergeUndone",
  ],
  ["feedback.user_merged", "settings:adminAuditLog.actions.feedbackUserMerged"],
  [
    "feedback.user_merge_undone",
    "settings:adminAuditLog.actions.feedbackUserMergeUndone",
  ],
  [
    "feedback.board_created",
    "settings:adminAuditLog.actions.feedbackBoardCreated",
  ],
  [
    "feedback.board_updated",
    "settings:adminAuditLog.actions.feedbackBoardUpdated",
  ],
  [
    "feedback.board_deleted",
    "settings:adminAuditLog.actions.feedbackBoardDeleted",
  ],
  [
    "feedback.board_settings_updated",
    "settings:adminAuditLog.actions.feedbackBoardSettingsUpdated",
  ],
  [
    "feedback.board_project_linked",
    "settings:adminAuditLog.actions.feedbackBoardProjectLinked",
  ],
  [
    "feedback.board_project_unlinked",
    "settings:adminAuditLog.actions.feedbackBoardProjectUnlinked",
  ],
  [
    "feedback.status_created",
    "settings:adminAuditLog.actions.feedbackStatusCreated",
  ],
  [
    "feedback.status_updated",
    "settings:adminAuditLog.actions.feedbackStatusUpdated",
  ],
  [
    "feedback.status_deleted",
    "settings:adminAuditLog.actions.feedbackStatusDeleted",
  ],
  [
    "feedback.settings_updated",
    "settings:adminAuditLog.actions.feedbackSettingsUpdated",
  ],
  [
    "feedback.domain_updated",
    "settings:adminAuditLog.actions.feedbackDomainUpdated",
  ],
  [
    "feedback.sending_domain_updated",
    "settings:adminAuditLog.actions.feedbackSendingDomainUpdated",
  ],
  [
    "feedback.brand_updated",
    "settings:adminAuditLog.actions.feedbackBrandUpdated",
  ],
  [
    "feedback.portal_invite_sent",
    "settings:adminAuditLog.actions.feedbackPortalInviteSent",
  ],
  [
    "feedback.portal_invite_revoked",
    "settings:adminAuditLog.actions.feedbackPortalInviteRevoked",
  ],
  [
    "feedback.import_requested",
    "settings:adminAuditLog.actions.feedbackImportRequested",
  ],
  [
    "feedback.import_completed",
    "settings:adminAuditLog.actions.feedbackImportCompleted",
  ],
  [
    "feedback.workspace_imported",
    "settings:adminAuditLog.actions.feedbackWorkspaceImported",
  ],
  [
    "feedback.company_imported",
    "settings:adminAuditLog.actions.feedbackCompanyImported",
  ],
  [
    "feedback.subscribers_imported",
    "settings:adminAuditLog.actions.feedbackSubscribersImported",
  ],
  [
    "feedback.export_requested",
    "settings:adminAuditLog.actions.feedbackExportRequested",
  ],
  [
    "feedback.export_completed",
    "settings:adminAuditLog.actions.feedbackExportCompleted",
  ],
  [
    "feedback.export_downloaded",
    "settings:adminAuditLog.actions.feedbackExportDownloaded",
  ],
  [
    "feedback.export_schedule_updated",
    "settings:adminAuditLog.actions.feedbackExportScheduleUpdated",
  ],
  [
    "feedback.export_schedule_deleted",
    "settings:adminAuditLog.actions.feedbackExportScheduleDeleted",
  ],
  [
    "feedback.privacy_export_requested",
    "settings:adminAuditLog.actions.feedbackPrivacyExportRequested",
  ],
  [
    "feedback.privacy_export_completed",
    "settings:adminAuditLog.actions.feedbackPrivacyExportCompleted",
  ],
  [
    "feedback.privacy_export_downloaded",
    "settings:adminAuditLog.actions.feedbackPrivacyExportDownloaded",
  ],
  [
    "feedback.subscribers_exported",
    "settings:adminAuditLog.actions.feedbackSubscribersExported",
  ],
  [
    "feedback.api_key_created",
    "settings:adminAuditLog.actions.feedbackApiKeyCreated",
  ],
  [
    "feedback.api_key_revoked",
    "settings:adminAuditLog.actions.feedbackApiKeyRevoked",
  ],
  ["feedback.app_updated", "settings:adminAuditLog.actions.feedbackAppUpdated"],
  [
    "feedback.webhook_created",
    "settings:adminAuditLog.actions.feedbackWebhookCreated",
  ],
  [
    "feedback.webhook_updated",
    "settings:adminAuditLog.actions.feedbackWebhookUpdated",
  ],
  [
    "feedback.webhook_deleted",
    "settings:adminAuditLog.actions.feedbackWebhookDeleted",
  ],
  [
    "feedback.webhook_secret_rotated",
    "settings:adminAuditLog.actions.feedbackWebhookSecretRotated",
  ],
  [
    "feedback.widget_secret_rotated",
    "settings:adminAuditLog.actions.feedbackWidgetSecretRotated",
  ],
  [
    "feedback.widget_secret_read",
    "settings:adminAuditLog.actions.feedbackWidgetSecretRead",
  ],
  [
    "feedback.widget_install_code_minted",
    "settings:adminAuditLog.actions.feedbackWidgetInstallCodeMinted",
  ],
  [
    "feedback.widget_install_code_redeemed",
    "settings:adminAuditLog.actions.feedbackWidgetInstallCodeRedeemed",
  ],
  [
    "feedback.ai_provider_keys_updated",
    "settings:adminAuditLog.actions.feedbackAiProviderKeysUpdated",
  ],
  [
    "feedback.transcript_exported",
    "settings:adminAuditLog.actions.feedbackTranscriptExported",
  ],
  [
    "feedback.integration_connected",
    "settings:adminAuditLog.actions.feedbackIntegrationConnected",
  ],
  [
    "feedback.integration_updated",
    "settings:adminAuditLog.actions.feedbackIntegrationUpdated",
  ],
  [
    "feedback.integration_deleted",
    "settings:adminAuditLog.actions.feedbackIntegrationDeleted",
  ],
  [
    "feedback.integration_channel_changed",
    "settings:adminAuditLog.actions.feedbackIntegrationChannelChanged",
  ],
  [
    "feedback.integration_credentials_changed",
    "settings:adminAuditLog.actions.feedbackIntegrationCredentialsChanged",
  ],
  [
    "feedback.integration_status_sync_changed",
    "settings:adminAuditLog.actions.feedbackIntegrationStatusSyncChanged",
  ],
  [
    "feedback.integration_sync_recovered",
    "settings:adminAuditLog.actions.feedbackIntegrationSyncRecovered",
  ],
  [
    "feedback.connector_changed",
    "settings:adminAuditLog.actions.feedbackConnectorChanged",
  ],
]);

/** Human wording for an action; actions this client doesn't know show as-is. */
export function getAuditActionLabel(
  action: string,
  t: (key: string) => string,
) {
  const key = ACTION_LABEL_KEYS.get(action);
  return key ? t(key) : action;
}
