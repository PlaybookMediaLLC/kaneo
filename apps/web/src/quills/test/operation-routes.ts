// Generated from apps/docs/openapi.json by scripts/quills-web/sync-operation-routes.mjs.
export const quillsOperationRoutes = [
  {
    operationId: "acceptQuillsFeedbackSignalAsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/feedback-signals/{signalId}/post",
  },
  {
    operationId: "acceptQuillsFeedbackSignalAsVote",
    method: "POST",
    path: "/api/quills/{workspaceId}/feedback-signals/{signalId}/vote",
  },
  {
    operationId: "acceptQuillsPortalInvite",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/invites/{inviteId}/accept",
  },
  {
    operationId: "acceptQuillsSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/suggestions/{suggestionId}/accept",
  },
  {
    operationId: "acceptQuillsWebsiteBrandingOffer",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/website-branding/accept",
  },
  {
    operationId: "addQuillsContactIdentity",
    method: "POST",
    path: "/api/quills/{workspaceId}/users/{principalId}/identities",
  },
  {
    operationId: "addQuillsConversationNote",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/note",
  },
  {
    operationId: "addQuillsConversationParticipant",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/participants",
  },
  {
    operationId: "addQuillsConversationTag",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/tags",
  },
  {
    operationId: "addQuillsNotificationChannel",
    method: "POST",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/channels",
  },
  {
    operationId: "addQuillsPostProxyVote",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/voters/{principalId}",
  },
  {
    operationId: "addQuillsQaEvaluationToEvalSuite",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/qa/evaluations/{evaluationId}/add-to-eval",
  },
  {
    operationId: "addQuillsSegmentMembers",
    method: "POST",
    path: "/api/quills/{workspaceId}/segments/{segmentId}/members",
  },
  {
    operationId: "addQuillsStatusSubscriber",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/subscribers",
  },
  {
    operationId: "addQuillsTicketNote",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/note",
  },
  {
    operationId: "addQuillsTicketWatcher",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/watchers/{principalId}",
  },
  {
    operationId: "addQuillsWebSource",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/web-sources",
  },
  {
    operationId: "adminDisconnectQuillsMailbox",
    method: "POST",
    path: "/api/quills/{workspaceId}/mailboxes/{mailboxId}/admin-disconnect",
  },
  {
    operationId: "answerQuillsKnowledgeSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/knowledge-suggestions/{suggestionId}/answer",
  },
  {
    operationId: "applyQuillsMacro",
    method: "POST",
    path: "/api/quills/{workspaceId}/macros/{macroId}/apply",
  },
  {
    operationId: "applyQuillsOperatorProposal",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/operator/proposals/{proposalId}/apply",
  },
  {
    operationId: "applyQuillsWorkspacePreset",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/preset",
  },
  {
    operationId: "approveQuillsAssistantAction",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/pending-actions/{actionId}/approve",
  },
  {
    operationId: "approveQuillsAssistantDraft",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant-drafts/{draftId}/approve",
  },
  {
    operationId: "approveQuillsComment",
    method: "POST",
    path: "/api/quills/{workspaceId}/moderation/comments/{commentId}/approve",
  },
  {
    operationId: "approveQuillsKnowledgeSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/knowledge-suggestions/{suggestionId}/approve",
  },
  {
    operationId: "approveQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/moderation/posts/{postId}/approve",
  },
  {
    operationId: "approveQuillsVerifiedRelease",
    method: "POST",
    path: "/api/quills/{workspaceId}/releases/{releaseId}/approve",
  },
  {
    operationId: "archiveQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/archive",
  },
  {
    operationId: "archiveQuillsConversationAttribute",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-attributes/{attributeId}/archive",
  },
  {
    operationId: "archiveQuillsConversationTag",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-tags/{tagId}",
  },
  {
    operationId: "archiveQuillsNotification",
    method: "POST",
    path: "/api/quills/{workspaceId}/notifications/{notificationId}/archive",
  },
  {
    operationId: "archiveQuillsReadNotifications",
    method: "POST",
    path: "/api/quills/{workspaceId}/notifications/archive-read",
  },
  {
    operationId: "archiveQuillsSlaPolicy",
    method: "POST",
    path: "/api/quills/{workspaceId}/sla-policies/{slaPolicyId}/archive",
  },
  {
    operationId: "archiveQuillsTicketType",
    method: "POST",
    path: "/api/quills/{workspaceId}/ticket-types/{ticketTypeId}/archive",
  },
  {
    operationId: "assignQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/assign",
  },
  {
    operationId: "assignQuillsConversationTeam",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/team",
  },
  {
    operationId: "assignQuillsTicket",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/assign",
  },
  {
    operationId: "assignQuillsUserTag",
    method: "PUT",
    path: "/api/quills/{workspaceId}/users/{principalId}/tags",
  },
  {
    operationId: "attributeQuillsBreakdown",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/reporting/attribute-breakdown",
  },
  {
    operationId: "attributeQuillsValueCounts",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-attributes/{attributeId}/value-counts",
  },
  {
    operationId: "bindQuillsTeam",
    method: "POST",
    path: "/api/quills/{workspaceId}/teams",
  },
  {
    operationId: "blockQuillsConversationIp",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/ip-block",
  },
  {
    operationId: "blockQuillsUser",
    method: "PUT",
    path: "/api/quills/{workspaceId}/users/{principalId}/block",
  },
  {
    operationId: "bulkQuillsDeleteConversations",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/bulk-delete",
  },
  {
    operationId: "bulkQuillsUpdateConversations",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/bulk",
  },
  {
    operationId: "bulkUpdateQuillsTickets",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/bulk",
  },
  {
    operationId: "cancelQuillsPortalInvite",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/portal/invites/{inviteId}",
  },
  {
    operationId: "cancelQuillsTaskAgentIntake",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/agent-intake/tasks/{taskId}",
  },
  {
    operationId: "captureQuillsVisitorContactEmail",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/contact-email",
  },
  {
    operationId: "checkQuillsConversationDraft",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/check-draft",
  },
  {
    operationId: "checkQuillsS3Configured",
    method: "GET",
    path: "/api/quills/{workspaceId}/storage",
  },
  {
    operationId: "clearQuillsBoardDelivery",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/boards/{boardId}/delivery",
  },
  {
    operationId: "clearQuillsInboundForwarding",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/support/email-channel/inbound/forwarding",
  },
  {
    operationId: "clearQuillsStatusHistory",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/history/clear",
  },
  {
    operationId: "completeQuillsConnectorOAuth",
    method: "GET",
    path: "/api/quills-public/signed/oauth/connectors/{connectorId}/callback",
  },
  {
    operationId: "completeQuillsMailboxOAuthCallback",
    method: "GET",
    path: "/api/quills-public/signed/mailboxes/{provider}/callback",
  },
  {
    operationId: "completeQuillsOAuthConnect",
    method: "GET",
    path: "/api/quills-public/signed/oauth/{type}/callback",
  },
  {
    operationId: "completeQuillsOAuthFragmentConnect",
    method: "POST",
    path: "/api/quills-public/signed/oauth/{type}/callback",
  },
  {
    operationId: "confirmQuillsEmailChange",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/contact-email/confirm",
  },
  {
    operationId: "confirmQuillsFeedbackCard",
    method: "PUT",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/messages/{messageId}/feedback-card",
  },
  {
    operationId: "confirmQuillsMyConversationResolution",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/confirm-resolution",
  },
  {
    operationId: "confirmQuillsWidgetConversationResolution",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/confirm-resolution",
  },
  {
    operationId: "confirmQuillsWidgetFeedbackCard",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/messages/{messageId}/feedback-card",
  },
  {
    operationId: "connectQuillsImapMailbox",
    method: "POST",
    path: "/api/quills/{workspaceId}/mailboxes/imap",
  },
  {
    operationId: "createQuillsAdminAssistantCopilot",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/copilot",
  },
  {
    operationId: "createQuillsAdminAssistantTransform",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/transform",
  },
  {
    operationId: "createQuillsAppPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/apps/posts",
  },
  {
    operationId: "createQuillsAppRegistration",
    method: "POST",
    path: "/api/quills/{workspaceId}/app-registrations",
  },
  {
    operationId: "createQuillsAssistantDeclineTopic",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/decline-topics",
  },
  {
    operationId: "createQuillsAssistantRelease",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/releases",
  },
  {
    operationId: "createQuillsBoard",
    method: "POST",
    path: "/api/quills/{workspaceId}/boards",
  },
  {
    operationId: "createQuillsBrand",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/brands",
  },
  {
    operationId: "createQuillsChangelogCategory",
    method: "POST",
    path: "/api/quills/{workspaceId}/changelog/categories",
  },
  {
    operationId: "createQuillsChangelogEntry",
    method: "POST",
    path: "/api/quills/{workspaceId}/changelog",
  },
  {
    operationId: "createQuillsComment",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/comments",
  },
  {
    operationId: "createQuillsCompany",
    method: "POST",
    path: "/api/quills/{workspaceId}/companies",
  },
  {
    operationId: "createQuillsCompanyAttribute",
    method: "POST",
    path: "/api/quills/{workspaceId}/company-attributes",
  },
  {
    operationId: "createQuillsConnector",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/connectors",
  },
  {
    operationId: "createQuillsConversationAccessLink",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/access-links",
  },
  {
    operationId: "createQuillsConversationAttribute",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-attributes",
  },
  {
    operationId: "createQuillsConversationTag",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-tags",
  },
  {
    operationId: "createQuillsConversationView",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-views",
  },
  {
    operationId: "createQuillsExportWorkspace",
    method: "POST",
    path: "/api/quills/{workspaceId}/transfer/export-runs",
  },
  {
    operationId: "createQuillsFiles",
    method: "POST",
    path: "/api/quills/{workspaceId}/files",
  },
  {
    operationId: "createQuillsFilesOpened",
    method: "POST",
    path: "/api/quills/{workspaceId}/files/{fileId}/opened",
  },
  {
    operationId: "createQuillsGuidanceRule",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/guidance-rules",
  },
  {
    operationId: "createQuillsHelpCenterArticle",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/articles",
  },
  {
    operationId: "createQuillsHelpCenterCategory",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/categories",
  },
  {
    operationId: "createQuillsHelpCenterRedirectRule",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/redirect-rules",
  },
  {
    operationId: "createQuillsHelpCenterSearchSynonym",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/search-synonyms",
  },
  {
    operationId: "createQuillsImport",
    method: "POST",
    path: "/api/quills/{workspaceId}/transfer/import-runs",
  },
  {
    operationId: "createQuillsItemShare",
    method: "POST",
    path: "/api/quills/{workspaceId}/shares/{entityType}/{entityId}",
  },
  {
    operationId: "createQuillsMacro",
    method: "POST",
    path: "/api/quills/{workspaceId}/macros",
  },
  {
    operationId: "createQuillsMyTicket",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/tickets",
  },
  {
    operationId: "createQuillsOperatorProposal",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/operator/proposals",
  },
  {
    operationId: "createQuillsOperatorThread",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/operator/threads",
  },
  {
    operationId: "createQuillsPortalComment",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}/comments",
  },
  {
    operationId: "createQuillsPortalFiles",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/files",
  },
  {
    operationId: "createQuillsPortalInviteLink",
    method: "POST",
    path: "/api/quills/{workspaceId}/portal/invites/{inviteId}/link",
  },
  {
    operationId: "createQuillsPortalPost",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/posts",
  },
  {
    operationId: "createQuillsPortalUpload",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/uploads",
  },
  {
    operationId: "createQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts",
  },
  {
    operationId: "createQuillsPostFromConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/posts",
  },
  {
    operationId: "createQuillsPostFromTicket",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/posts",
  },
  {
    operationId: "createQuillsPostTask",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/tasks",
  },
  {
    operationId: "createQuillsPostView",
    method: "POST",
    path: "/api/quills/{workspaceId}/post-views",
  },
  {
    operationId: "createQuillsPrivacyAccessRequest",
    method: "POST",
    path: "/api/quills/{workspaceId}/privacy/access-requests",
  },
  {
    operationId: "createQuillsQaEvaluation",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/qa/evaluations",
  },
  {
    operationId: "createQuillsQaScorecard",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/qa/scorecards",
  },
  {
    operationId: "createQuillsRoadmap",
    method: "POST",
    path: "/api/quills/{workspaceId}/roadmaps",
  },
  {
    operationId: "createQuillsRoadmapColumn",
    method: "POST",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}/columns",
  },
  {
    operationId: "createQuillsSegment",
    method: "POST",
    path: "/api/quills/{workspaceId}/segments",
  },
  {
    operationId: "createQuillsSendingAddress",
    method: "POST",
    path: "/api/quills/{workspaceId}/support/email-channel/sending-addresses",
  },
  {
    operationId: "createQuillsSendingDomain",
    method: "POST",
    path: "/api/quills/{workspaceId}/support/email-channel/domains",
  },
  {
    operationId: "createQuillsSettingsReceiptsUndo",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/receipts/{receiptId}/undo",
  },
  {
    operationId: "createQuillsSettingsUpload",
    method: "POST",
    path: "/api/quills/{workspaceId}/files/settings-uploads",
  },
  {
    operationId: "createQuillsSkill",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/skills",
  },
  {
    operationId: "createQuillsSlaPolicy",
    method: "POST",
    path: "/api/quills/{workspaceId}/sla-policies",
  },
  {
    operationId: "createQuillsSnippet",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/snippets",
  },
  {
    operationId: "createQuillsSpamBlock",
    method: "POST",
    path: "/api/quills/{workspaceId}/support/spam-blocks",
  },
  {
    operationId: "createQuillsStatus",
    method: "POST",
    path: "/api/quills/{workspaceId}/statuses",
  },
  {
    operationId: "createQuillsStatusComponent",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/components",
  },
  {
    operationId: "createQuillsStatusGroup",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/groups",
  },
  {
    operationId: "createQuillsStatusIncident",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/incidents",
  },
  {
    operationId: "createQuillsStatusTemplate",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/templates",
  },
  {
    operationId: "createQuillsSupportProduct",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/products",
  },
  {
    operationId: "createQuillsSurvey",
    method: "POST",
    path: "/api/quills/{workspaceId}/surveys",
  },
  {
    operationId: "createQuillsTag",
    method: "POST",
    path: "/api/quills/{workspaceId}/tags",
  },
  {
    operationId: "createQuillsTicket",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets",
  },
  {
    operationId: "createQuillsTicketIssue",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/external-links/issue",
  },
  {
    operationId: "createQuillsTicketStatus",
    method: "POST",
    path: "/api/quills/{workspaceId}/ticket-statuses",
  },
  {
    operationId: "createQuillsTicketType",
    method: "POST",
    path: "/api/quills/{workspaceId}/ticket-types",
  },
  {
    operationId: "createQuillsTrack",
    method: "POST",
    path: "/api/quills-public/{workspace}/track",
  },
  {
    operationId: "createQuillsUnsubscribe",
    method: "POST",
    path: "/api/quills-public/{workspace}/unsubscribe",
  },
  {
    operationId: "createQuillsUpload",
    method: "POST",
    path: "/api/quills/{workspaceId}/files/uploads",
  },
  {
    operationId: "createQuillsUser",
    method: "POST",
    path: "/api/quills/{workspaceId}/users",
  },
  {
    operationId: "createQuillsUserAttribute",
    method: "POST",
    path: "/api/quills/{workspaceId}/user-attributes",
  },
  {
    operationId: "createQuillsVerifiedRelease",
    method: "POST",
    path: "/api/quills/{workspaceId}/releases/verify",
  },
  {
    operationId: "createQuillsVoiceWebrtcToken",
    method: "POST",
    path: "/api/quills/{workspaceId}/channels/voice/webrtc-token",
  },
  {
    operationId: "createQuillsWebhook",
    method: "POST",
    path: "/api/quills/{workspaceId}/webhooks",
  },
  {
    operationId: "createQuillsWidgetAnonymousSession",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/anonymous-session",
  },
  {
    operationId: "createQuillsWidgetChallenge",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/challenge",
  },
  {
    operationId: "createQuillsWidgetComment",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/posts/{postId}/comments",
  },
  {
    operationId: "createQuillsWidgetFiles",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/files",
  },
  {
    operationId: "createQuillsWidgetKbAsk",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/kb-ask",
  },
  {
    operationId: "createQuillsWidgetMyTicket",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/tickets",
  },
  {
    operationId: "createQuillsWidgetPortalSignIn",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/portal-sign-in",
  },
  {
    operationId: "createQuillsWidgetPost",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/posts",
  },
  {
    operationId: "createQuillsWidgetUpload",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/uploads",
  },
  {
    operationId: "createQuillsWorkflow",
    method: "POST",
    path: "/api/quills/{workspaceId}/automation/workflows",
  },
  {
    operationId: "createQuillsWorkItemLink",
    method: "POST",
    path: "/api/quills/{workspaceId}/work-item-links",
  },
  {
    operationId: "decideQuillsAssistantAction",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/pending-actions/{actionId}/decision",
  },
  {
    operationId: "declineQuillsPortalWidgetLink",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/portal/widget-link",
  },
  {
    operationId: "declineQuillsWebsiteBrandingOffer",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/website-branding/decline",
  },
  {
    operationId: "deleteQuillsAssistantDeclineTopic",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/decline-topics/{topicId}",
  },
  {
    operationId: "deleteQuillsAssistantDocument",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/documents/{documentId}",
  },
  {
    operationId: "deleteQuillsAssistantProviderKeys",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/provider-keys",
  },
  {
    operationId: "deleteQuillsBoard",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/boards/{boardId}",
  },
  {
    operationId: "deleteQuillsBrand",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/settings/brands/{brandId}",
  },
  {
    operationId: "deleteQuillsChangelogCategory",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/changelog/categories/{categoryId}",
  },
  {
    operationId: "deleteQuillsChangelogEntry",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/changelog/{entryId}",
  },
  {
    operationId: "deleteQuillsChangelogTranslation",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/changelog/{entryId}/translations/{locale}",
  },
  {
    operationId: "deleteQuillsChannelAccount",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/support/email-channel/sending-addresses/{channelAccountId}",
  },
  {
    operationId: "deleteQuillsComment",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/comments/{commentId}",
  },
  {
    operationId: "deleteQuillsCompany",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/companies/{companyId}",
  },
  {
    operationId: "deleteQuillsCompanyAttribute",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/company-attributes/{attributeId}",
  },
  {
    operationId: "deleteQuillsConnector",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/connectors/{connectorId}",
  },
  {
    operationId: "deleteQuillsConversationDraft",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/drafts",
  },
  {
    operationId: "deleteQuillsConversationMessage",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}",
  },
  {
    operationId: "deleteQuillsConversationTag",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-tags/{tagId}/permanent",
  },
  {
    operationId: "deleteQuillsConversationView",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-views/{viewId}",
  },
  {
    operationId: "deleteQuillsCustomerAvatar",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/user/avatar",
  },
  {
    operationId: "deleteQuillsExportSchedule",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/transfer/export-schedule",
  },
  {
    operationId: "deleteQuillsFavicon",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/settings/favicon",
  },
  {
    operationId: "deleteQuillsGuidanceRule",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/guidance-rules/{ruleId}",
  },
  {
    operationId: "deleteQuillsHeaderLogo",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/settings/header-logo",
  },
  {
    operationId: "deleteQuillsHelpCenterArticle",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}",
  },
  {
    operationId: "deleteQuillsHelpCenterArticleTranslation",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/translations",
  },
  {
    operationId: "deleteQuillsHelpCenterCategory",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}",
  },
  {
    operationId: "deleteQuillsHelpCenterCategoryTranslation",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}/translations",
  },
  {
    operationId: "deleteQuillsHelpCenterRedirectRule",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/redirect-rules/{ruleId}",
  },
  {
    operationId: "deleteQuillsHelpCenterSearchSynonym",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/search-synonyms/{synonymId}",
  },
  {
    operationId: "deleteQuillsIntegration",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}",
  },
  {
    operationId: "deleteQuillsItemShare",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/shares/{entityType}/{entityId}/{userId}",
  },
  {
    operationId: "deleteQuillsLogo",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/settings/logo",
  },
  {
    operationId: "deleteQuillsMacro",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/macros/{macroId}",
  },
  {
    operationId: "deleteQuillsMessagingChannel",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/channels/messaging/{channel}",
  },
  {
    operationId: "deleteQuillsMyPostSubscription",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/posts/{postId}/subscription",
  },
  {
    operationId: "deleteQuillsPlatformCredentials",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/integration-platform-credentials",
  },
  {
    operationId: "deleteQuillsPortalOwnComment",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/portal/comments/{commentId}",
  },
  {
    operationId: "deleteQuillsPortalOwnPost",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}",
  },
  {
    operationId: "deleteQuillsPost",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/posts/{postId}",
  },
  {
    operationId: "deleteQuillsPostSubscription",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/posts/{postId}/subscription",
  },
  {
    operationId: "deleteQuillsPostView",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/post-views/{viewId}",
  },
  {
    operationId: "deleteQuillsQaScorecard",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/qa/scorecards/{scorecardId}",
  },
  {
    operationId: "deleteQuillsRetentionPolicy",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/privacy/retention-policies/{policyId}",
  },
  {
    operationId: "deleteQuillsRoadmap",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}",
  },
  {
    operationId: "deleteQuillsRoadmapColumn",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}/columns/{columnId}",
  },
  {
    operationId: "deleteQuillsSegment",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/segments/{segmentId}",
  },
  {
    operationId: "deleteQuillsSendingDomain",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/support/email-channel/domains/{sendingDomainId}",
  },
  {
    operationId: "deleteQuillsSkill",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/skills/{skillId}",
  },
  {
    operationId: "deleteQuillsSnippet",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/snippets/{snippetId}",
  },
  {
    operationId: "deleteQuillsSpamBlock",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/support/spam-blocks/{blockId}",
  },
  {
    operationId: "deleteQuillsStatus",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/statuses/{statusId}",
  },
  {
    operationId: "deleteQuillsStatusComponent",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/status/components/{componentId}",
  },
  {
    operationId: "deleteQuillsStatusGroup",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/status/groups/{groupId}",
  },
  {
    operationId: "deleteQuillsStatusIncident",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/status/incidents/{incidentId}",
  },
  {
    operationId: "deleteQuillsStatusTemplate",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/status/templates/{templateId}",
  },
  {
    operationId: "deleteQuillsSurvey",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/surveys/{surveyId}",
  },
  {
    operationId: "deleteQuillsTag",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/tags/{tagId}",
  },
  {
    operationId: "deleteQuillsTeam",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/teams/{teamId}",
  },
  {
    operationId: "deleteQuillsTestConversations",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/test-conversations",
  },
  {
    operationId: "deleteQuillsTicketStatus",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/ticket-statuses/{statusId}",
  },
  {
    operationId: "deleteQuillsUser",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/users/{principalId}",
  },
  {
    operationId: "deleteQuillsUserAttribute",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/user-attributes/{attributeId}",
  },
  {
    operationId: "deleteQuillsWebhook",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}",
  },
  {
    operationId: "deleteQuillsWebSource",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/assistant/web-sources/{webSourceId}",
  },
  {
    operationId: "deleteQuillsWidgetAvatar",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/widget/avatar",
  },
  {
    operationId: "deleteQuillsWidgetHeroImage",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/settings/widget/hero-image",
  },
  {
    operationId: "deleteQuillsWidgetIcon",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/settings/widget/icon",
  },
  {
    operationId: "deleteQuillsWorkflow",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}",
  },
  {
    operationId: "deleteQuillsWorkItemLink",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/work-item-links/{linkId}",
  },
  {
    operationId: "diffQuillsAssistantRelease",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/releases/{releaseId}/diff",
  },
  {
    operationId: "disableQuillsHelpCenterLocale",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/help-center/settings/locales",
  },
  {
    operationId: "disableQuillsStatusSync",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/status-sync",
  },
  {
    operationId: "discardQuillsPortalFile",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/portal/files/{fileId}",
  },
  {
    operationId: "disconnectQuillsMailbox",
    method: "POST",
    path: "/api/quills/{workspaceId}/mailboxes/{mailboxId}/disconnect",
  },
  {
    operationId: "dismissQuillsAssistantDraft",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant-drafts/{draftId}/dismiss",
  },
  {
    operationId: "dismissQuillsFeedbackSignal",
    method: "POST",
    path: "/api/quills/{workspaceId}/feedback-signals/{signalId}/dismiss",
  },
  {
    operationId: "dismissQuillsInboxTranslationSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/translation/dismiss",
  },
  {
    operationId: "dismissQuillsKnowledgeSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/knowledge-suggestions/{suggestionId}/dismiss",
  },
  {
    operationId: "dismissQuillsSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/suggestions/{suggestionId}/dismiss",
  },
  {
    operationId: "downloadQuillsPrivacyAccessRequest",
    method: "GET",
    path: "/api/quills/{workspaceId}/privacy/requests/{requestId}/download",
  },
  {
    operationId: "downloadQuillsRequestLinkFile",
    method: "GET",
    path: "/api/quills-public/{workspace}/request-link/{token}/files/{fileId}",
  },
  {
    operationId: "draftQuillsAttributeDescriptions",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-attributes/description-draft",
  },
  {
    operationId: "draftQuillsChangelogFromPosts",
    method: "POST",
    path: "/api/quills/{workspaceId}/changelog/drafts",
  },
  {
    operationId: "editQuillsPortalOwnComment",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/comments/{commentId}",
  },
  {
    operationId: "editQuillsPortalOwnPost",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}",
  },
  {
    operationId: "enableQuillsHelpCenterLocale",
    method: "PUT",
    path: "/api/quills/{workspaceId}/help-center/settings/locales",
  },
  {
    operationId: "enableQuillsStatusSync",
    method: "POST",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/status-sync",
  },
  {
    operationId: "endQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/end",
  },
  {
    operationId: "eraseQuillsCustomer",
    method: "POST",
    path: "/api/quills/{workspaceId}/privacy/erasure",
  },
  {
    operationId: "eraseQuillsCustomerByExternalId",
    method: "POST",
    path: "/api/quills/{workspaceId}/privacy/erasure/by-external-id",
  },
  {
    operationId: "evaluateQuillsAllSegments",
    method: "POST",
    path: "/api/quills/{workspaceId}/segments/evaluate",
  },
  {
    operationId: "evaluateQuillsMyPortalAccess",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/access",
  },
  {
    operationId: "evaluateQuillsSegment",
    method: "POST",
    path: "/api/quills/{workspaceId}/segments/{segmentId}/evaluate",
  },
  {
    operationId: "exportQuillsConversationTranscript",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/transcript",
  },
  {
    operationId: "exportQuillsStatusSubscribers",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/subscribers/export",
  },
  {
    operationId: "exportQuillsWorkspaceZip",
    method: "POST",
    path: "/api/quills/{workspaceId}/transfer/full-export",
  },
  {
    operationId: "fetchQuillsAdminOverview",
    method: "GET",
    path: "/api/quills/{workspaceId}/reporting/admin-overview",
  },
  {
    operationId: "fetchQuillsAssistantInboxCounts",
    method: "GET",
    path: "/api/quills/{workspaceId}/inbox/assistant-counts",
  },
  {
    operationId: "fetchQuillsInboxCounts",
    method: "GET",
    path: "/api/quills/{workspaceId}/inbox/counts",
  },
  {
    operationId: "fetchQuillsInboxSegmentsWithCounts",
    method: "GET",
    path: "/api/quills/{workspaceId}/inbox/segments",
  },
  {
    operationId: "fetchQuillsMergeSuggestionCountsForPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/merge-suggestions/counts",
  },
  {
    operationId: "fetchQuillsMergeSuggestionSummary",
    method: "GET",
    path: "/api/quills/{workspaceId}/merge-suggestions/summary",
  },
  {
    operationId: "findQuillsPortalSimilarPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/posts/similar",
  },
  {
    operationId: "findQuillsSimilarPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/similar",
  },
  {
    operationId: "findQuillsUserByExternalId",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/by-external-id",
  },
  {
    operationId: "findQuillsUsersByEmail",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/by-email",
  },
  {
    operationId: "findQuillsWidgetSimilarPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/posts/similar",
  },
  {
    operationId: "flagQuillsHelpCenterArticleStale",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/flag-stale",
  },
  {
    operationId: "getQuillsAgentIntakeConfig",
    method: "GET",
    path: "/api/quills/{workspaceId}/agent-intake/projects/{projectId}",
  },
  {
    operationId: "getQuillsAnalyticsData",
    method: "GET",
    path: "/api/quills/{workspaceId}/reporting/analytics",
  },
  {
    operationId: "getQuillsAssistantBudget",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/budget",
  },
  {
    operationId: "getQuillsAssistantChannels",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/channels",
  },
  {
    operationId: "getQuillsAssistantPendingAction",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/pending-actions/{actionId}",
  },
  {
    operationId: "getQuillsAssistantRelease",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/releases/{releaseId}",
  },
  {
    operationId: "getQuillsAssistantRun",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/runs/{runId}",
  },
  {
    operationId: "getQuillsAssistantSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/settings",
  },
  {
    operationId: "getQuillsAutomaticWebsiteBrandingStatus",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/website-branding",
  },
  {
    operationId: "getQuillsAvatarImage",
    method: "GET",
    path: "/api/quills-public/{workspace}/avatars/{principalId}",
  },
  {
    operationId: "getQuillsAwayReply",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/away-reply",
  },
  {
    operationId: "getQuillsBoard",
    method: "GET",
    path: "/api/quills/{workspaceId}/boards/{boardId}",
  },
  {
    operationId: "getQuillsBoardSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/boards/{boardId}/settings",
  },
  {
    operationId: "getQuillsBrandingFavicon",
    method: "GET",
    path: "/api/quills-public/{workspace}/branding/favicon",
  },
  {
    operationId: "getQuillsBrandingHeaderLogo",
    method: "GET",
    path: "/api/quills-public/{workspace}/branding/header-logo",
  },
  {
    operationId: "getQuillsBrandingLogo",
    method: "GET",
    path: "/api/quills-public/{workspace}/branding/logo",
  },
  {
    operationId: "getQuillsBrandingSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/branding",
  },
  {
    operationId: "getQuillsChangelogEntry",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog/{entryId}",
  },
  {
    operationId: "getQuillsChangelogSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog/settings",
  },
  {
    operationId: "getQuillsChangelogSubscriber",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog-subscribers/{principalId}",
  },
  {
    operationId: "getQuillsComment",
    method: "GET",
    path: "/api/quills/{workspaceId}/comments/{commentId}",
  },
  {
    operationId: "getQuillsCompany",
    method: "GET",
    path: "/api/quills/{workspaceId}/companies/{companyId}",
  },
  {
    operationId: "getQuillsCompanyActivity",
    method: "GET",
    path: "/api/quills/{workspaceId}/companies/{companyId}/activity",
  },
  {
    operationId: "getQuillsConnector",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/connectors/{connectorId}",
  },
  {
    operationId: "getQuillsConversation",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}",
  },
  {
    operationId: "getQuillsConversationAssistantActivity",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/assistant-activity",
  },
  {
    operationId: "getQuillsConversationDraft",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/drafts",
  },
  {
    operationId: "getQuillsConversationIpBlock",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/ip-block",
  },
  {
    operationId: "getQuillsConversationLinkedTicket",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/ticket",
  },
  {
    operationId: "getQuillsConversationMessageRaw",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/raw",
  },
  {
    operationId: "getQuillsConversationPresence",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/presence",
  },
  {
    operationId: "getQuillsConversationRouting",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/routing",
  },
  {
    operationId: "getQuillsConversationTicketLink",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/ticket",
  },
  {
    operationId: "getQuillsConversationTyping",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/typing",
  },
  {
    operationId: "getQuillsCopilotUsageMetrics",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/analytics/copilot",
  },
  {
    operationId: "getQuillsCsatReport",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/reporting/csat",
  },
  {
    operationId: "getQuillsCsatSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/csat-settings",
  },
  {
    operationId: "getQuillsCustomerAvatar",
    method: "GET",
    path: "/api/quills-public/{workspace}/user/avatar/{customerId}",
  },
  {
    operationId: "getQuillsCustomerContext",
    method: "GET",
    path: "/api/quills/{workspaceId}/people/{principalId}/context",
  },
  {
    operationId: "getQuillsCustomerProfile",
    method: "GET",
    path: "/api/quills-public/{workspace}/user/profile",
  },
  {
    operationId: "getQuillsDefaultSlaPolicy",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/default-sla-policy",
  },
  {
    operationId: "getQuillsDeveloperSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/developer",
  },
  {
    operationId: "getQuillsEmailAutoAck",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/email-auto-ack",
  },
  {
    operationId: "getQuillsEmailChangeState",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/contact-email",
  },
  {
    operationId: "getQuillsEmailChannelConfig",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/email-channel",
  },
  {
    operationId: "getQuillsEmailChannelStatus",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/email-channel/status",
  },
  {
    operationId: "getQuillsEmbedPreview",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/embed-preview",
  },
  {
    operationId: "getQuillsExportRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/transfer/export-runs/{runId}",
  },
  {
    operationId: "getQuillsExportSchedule",
    method: "GET",
    path: "/api/quills/{workspaceId}/transfer/export-schedule",
  },
  {
    operationId: "getQuillsFeatureFlagSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/labs",
  },
  {
    operationId: "getQuillsFeedbackHygiene",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/hygiene",
  },
  {
    operationId: "getQuillsFeedbackInsights",
    method: "GET",
    path: "/api/quills/{workspaceId}/feedback/insights",
  },
  {
    operationId: "getQuillsFile",
    method: "GET",
    path: "/api/quills/{workspaceId}/files/{fileId}",
  },
  {
    operationId: "getQuillsGitHubChannelStatus",
    method: "GET",
    path: "/api/quills/{workspaceId}/channels/github",
  },
  {
    operationId: "getQuillsGuidanceRuleStats",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/guidance-rules/stats",
  },
  {
    operationId: "getQuillsHelpCenterArticle",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}",
  },
  {
    operationId: "getQuillsHelpCenterCategory",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}",
  },
  {
    operationId: "getQuillsHelpCenterSearchInsights",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/search-insights",
  },
  {
    operationId: "getQuillsHelpCenterSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/settings",
  },
  {
    operationId: "getQuillsImportRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/transfer/import-runs/{runId}",
  },
  {
    operationId: "getQuillsIntegration",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}",
  },
  {
    operationId: "getQuillsKnowledgeSuggestion",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/knowledge-suggestions/{suggestionId}",
  },
  {
    operationId: "getQuillsLinkedConversationsForPost",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/conversations",
  },
  {
    operationId: "getQuillsLinkedPostsForConversation",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/posts",
  },
  {
    operationId: "getQuillsMergeSuggestionsForPost",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/merge-suggestions",
  },
  {
    operationId: "getQuillsModerationStatus",
    method: "GET",
    path: "/api/quills/{workspaceId}/moderation/status",
  },
  {
    operationId: "getQuillsMyChangelogSubscription",
    method: "GET",
    path: "/api/quills-public/{workspace}/changelog/subscription",
  },
  {
    operationId: "getQuillsMyConversation",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}",
  },
  {
    operationId: "getQuillsMyConversationFile",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/files/{fileId}",
  },
  {
    operationId: "getQuillsMyLanguagePreference",
    method: "GET",
    path: "/api/quills-public/{workspace}/user/language",
  },
  {
    operationId: "getQuillsMyPostSubscription",
    method: "GET",
    path: "/api/quills-public/{workspace}/posts/{postId}/subscription",
  },
  {
    operationId: "getQuillsMyStatusSubscription",
    method: "GET",
    path: "/api/quills-public/{workspace}/status/subscription",
  },
  {
    operationId: "getQuillsMyTicketForm",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/ticket-form",
  },
  {
    operationId: "getQuillsMyTickets",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/tickets",
  },
  {
    operationId: "getQuillsMyTicketStageLabels",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/ticket-stage-labels",
  },
  {
    operationId: "getQuillsMyTicketWatchStatus",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/tickets/{ticketId}/watch",
  },
  {
    operationId: "getQuillsMyUnreadCount",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/unread",
  },
  {
    operationId: "getQuillsMyWeeklyDigestPreference",
    method: "GET",
    path: "/api/quills-public/{workspace}/user/weekly-digest",
  },
  {
    operationId: "getQuillsNotificationDefaults",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/notification-defaults",
  },
  {
    operationId: "getQuillsNotificationPreferences",
    method: "GET",
    path: "/api/quills/{workspaceId}/notification-preferences",
  },
  {
    operationId: "getQuillsNotificationUnreadCount",
    method: "GET",
    path: "/api/quills/{workspaceId}/notifications/unread-count",
  },
  {
    operationId: "getQuillsOfficeHours",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/office-hours",
  },
  {
    operationId: "getQuillsOperatorOverview",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/operator/overview",
  },
  {
    operationId: "getQuillsOperatorThread",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/operator/threads/{threadId}",
  },
  {
    operationId: "getQuillsPlatformCredentials",
    method: "GET",
    path: "/api/quills/{workspaceId}/integration-platform-credentials",
  },
  {
    operationId: "getQuillsPortalActiveSurvey",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/surveys/active",
  },
  {
    operationId: "getQuillsPortalChangelogEntry",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/changelog/{entryId}",
  },
  {
    operationId: "getQuillsPortalChangelogUnread",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/changelog/unread",
  },
  {
    operationId: "getQuillsPortalFile",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/files/{fileId}",
  },
  {
    operationId: "getQuillsPortalPost",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}",
  },
  {
    operationId: "getQuillsPortalPrivacyExport",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/privacy/exports/{requestId}",
  },
  {
    operationId: "getQuillsPortalProduct",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/products/{product}",
  },
  {
    operationId: "getQuillsPortalSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/portal",
  },
  {
    operationId: "getQuillsPortalUserStats",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/user/stats",
  },
  {
    operationId: "getQuillsPortalWidgetLink",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/widget-link",
  },
  {
    operationId: "getQuillsPost",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}",
  },
  {
    operationId: "getQuillsPostDemand",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/demand",
  },
  {
    operationId: "getQuillsPostFilterCounts",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/counts",
  },
  {
    operationId: "getQuillsPostMergePreview",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/merge-preview",
  },
  {
    operationId: "getQuillsPostSentiment",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/sentiment",
  },
  {
    operationId: "getQuillsPostSubscription",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/subscription",
  },
  {
    operationId: "getQuillsPoweredBy",
    method: "GET",
    path: "/api/quills/{workspaceId}/operations/powered-by",
  },
  {
    operationId: "getQuillsPrincipal",
    method: "GET",
    path: "/api/quills/{workspaceId}/principals/{principalId}",
  },
  {
    operationId: "getQuillsPrivacyRequest",
    method: "GET",
    path: "/api/quills/{workspaceId}/privacy/requests/{requestId}",
  },
  {
    operationId: "getQuillsProfileTeamContext",
    method: "GET",
    path: "/api/quills/{workspaceId}/profiles/{principalId}/team-context",
  },
  {
    operationId: "getQuillsProjectStatusMap",
    method: "GET",
    path: "/api/quills/{workspaceId}/projects/{projectId}/status-map",
  },
  {
    operationId: "getQuillsPublicChangelogFeed",
    method: "GET",
    path: "/api/quills-public/{workspace}/changelog/rss.xml",
  },
  {
    operationId: "getQuillsPublicHelpCenter",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc",
  },
  {
    operationId: "getQuillsPublicHelpCenterArticle",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/articles/{idSlug}",
  },
  {
    operationId: "getQuillsPublicHelpCenterCategory",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/categories/{categorySlug}",
  },
  {
    operationId: "getQuillsPublicHelpCenterCollection",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/collections/{idSlug}",
  },
  {
    operationId: "getQuillsPublicHelpCenterScript",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/script",
  },
  {
    operationId: "getQuillsPublicHelpCenterSitemap",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/sitemap.xml",
  },
  {
    operationId: "getQuillsPublicMedia",
    method: "GET",
    path: "/api/quills-public/{workspace}/media/{token}",
  },
  {
    operationId: "getQuillsPublicPortalConfig",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/config",
  },
  {
    operationId: "getQuillsPublicSitemap",
    method: "GET",
    path: "/api/quills-public/{workspace}/sitemap.xml",
  },
  {
    operationId: "getQuillsPublicStatusIncident",
    method: "GET",
    path: "/api/quills-public/{workspace}/status/incidents/{incidentId}",
  },
  {
    operationId: "getQuillsPublicStatusPage",
    method: "GET",
    path: "/api/quills-public/{workspace}/status",
  },
  {
    operationId: "getQuillsPublicStatusUptime",
    method: "GET",
    path: "/api/quills-public/{workspace}/status/uptime",
  },
  {
    operationId: "getQuillsPublicUserProfile",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/profiles/{principalId}",
  },
  {
    operationId: "getQuillsQaMetrics",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/qa/metrics",
  },
  {
    operationId: "getQuillsQuinnPerformance",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/analytics/performance",
  },
  {
    operationId: "getQuillsQuinnToolMetrics",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/analytics/tools",
  },
  {
    operationId: "getQuillsReopenPolicy",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/reopen-policy",
  },
  {
    operationId: "getQuillsReopenReport",
    method: "GET",
    path: "/api/quills/{workspaceId}/reporting/support/reopens",
  },
  {
    operationId: "getQuillsReplyFollowUps",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/reply-follow-ups",
  },
  {
    operationId: "getQuillsRequestByMagicLink",
    method: "GET",
    path: "/api/quills-public/{workspace}/request-link/{token}",
  },
  {
    operationId: "getQuillsRevenueAtRisk",
    method: "GET",
    path: "/api/quills/{workspaceId}/feedback/revenue-at-risk",
  },
  {
    operationId: "getQuillsRoadmap",
    method: "GET",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}",
  },
  {
    operationId: "getQuillsScoringFactors",
    method: "GET",
    path: "/api/quills/{workspaceId}/feedback/scoring-factors",
  },
  {
    operationId: "getQuillsSetupState",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/setup-state",
  },
  {
    operationId: "getQuillsSlackAgentSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/slack",
  },
  {
    operationId: "getQuillsSlaOfficeHours",
    method: "GET",
    path: "/api/quills/{workspaceId}/sla-policies/office-hours",
  },
  {
    operationId: "getQuillsSpamFilterConfig",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/spam-filter",
  },
  {
    operationId: "getQuillsStatus",
    method: "GET",
    path: "/api/quills/{workspaceId}/statuses/{statusId}",
  },
  {
    operationId: "getQuillsStatusComponent",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/components/{componentId}",
  },
  {
    operationId: "getQuillsStatusIncident",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/incidents/{incidentId}",
  },
  {
    operationId: "getQuillsStatusSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/settings",
  },
  {
    operationId: "getQuillsStatusSummary",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/summary",
  },
  {
    operationId: "getQuillsStatusSync",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/status-sync",
  },
  {
    operationId: "getQuillsStatusUptime",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/uptime",
  },
  {
    operationId: "getQuillsSupportReporting",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/reporting",
  },
  {
    operationId: "getQuillsSurveyResults",
    method: "GET",
    path: "/api/quills/{workspaceId}/surveys/{surveyId}/results",
  },
  {
    operationId: "getQuillsTag",
    method: "GET",
    path: "/api/quills/{workspaceId}/tags/{tagId}",
  },
  {
    operationId: "getQuillsTaskCustomerContext",
    method: "GET",
    path: "/api/quills/{workspaceId}/tasks/{taskId}/customer-context",
  },
  {
    operationId: "getQuillsTeamCounts",
    method: "GET",
    path: "/api/quills/{workspaceId}/reporting/team-counts",
  },
  {
    operationId: "getQuillsTicket",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}",
  },
  {
    operationId: "getQuillsTicketLinks",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/links",
  },
  {
    operationId: "getQuillsTicketStageLabels",
    method: "GET",
    path: "/api/quills/{workspaceId}/ticket-stage-labels",
  },
  {
    operationId: "getQuillsTicketSummary",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/summary",
  },
  {
    operationId: "getQuillsTicketWatchStatus",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/watch",
  },
  {
    operationId: "getQuillsUndoSendSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/undo-send",
  },
  {
    operationId: "getQuillsUsage",
    method: "GET",
    path: "/api/quills/{workspaceId}/operations/usage",
  },
  {
    operationId: "getQuillsUser",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}",
  },
  {
    operationId: "getQuillsUserBlock",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/block",
  },
  {
    operationId: "getQuillsUserCompany",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/company",
  },
  {
    operationId: "getQuillsUserTimeline",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/timeline",
  },
  {
    operationId: "getQuillsVerifiedRelease",
    method: "GET",
    path: "/api/quills/{workspaceId}/releases/{releaseId}",
  },
  {
    operationId: "getQuillsVisitorAnalyticsData",
    method: "GET",
    path: "/api/quills/{workspaceId}/reporting/visitor-analytics",
  },
  {
    operationId: "getQuillsVoiceConfig",
    method: "GET",
    path: "/api/quills/{workspaceId}/channels/voice/config",
  },
  {
    operationId: "getQuillsVoiceSession",
    method: "GET",
    path: "/api/quills/{workspaceId}/channels/voice/sessions/{sessionId}",
  },
  {
    operationId: "getQuillsWebhook",
    method: "GET",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}",
  },
  {
    operationId: "getQuillsWidgetActiveSurvey",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/surveys/active",
  },
  {
    operationId: "getQuillsWidgetCapabilities",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/capabilities",
  },
  {
    operationId: "getQuillsWidgetChangelogEntry",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/changelog/{entryId}",
  },
  {
    operationId: "getQuillsWidgetChangelogSubscription",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/changelog/subscription",
  },
  {
    operationId: "getQuillsWidgetChangelogUnread",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/changelog/unread",
  },
  {
    operationId: "getQuillsWidgetConfig",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/config.json",
  },
  {
    operationId: "getQuillsWidgetConversation",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}",
  },
  {
    operationId: "getQuillsWidgetConversationFile",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/files/{fileId}",
  },
  {
    operationId: "getQuillsWidgetConversationLinkedTicket",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/ticket",
  },
  {
    operationId: "getQuillsWidgetDiagnostics",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/widget/diagnostics",
  },
  {
    operationId: "getQuillsWidgetEmbedPreview",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/embed-preview",
  },
  {
    operationId: "getQuillsWidgetHelpArticle",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/help/articles/{ref}",
  },
  {
    operationId: "getQuillsWidgetKbAsk",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/kb-ask/{runId}",
  },
  {
    operationId: "getQuillsWidgetLauncherIcon",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/launcher-icon",
  },
  {
    operationId: "getQuillsWidgetLocale",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/locale",
  },
  {
    operationId: "getQuillsWidgetMyTicketForm",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/ticket-form",
  },
  {
    operationId: "getQuillsWidgetMyTickets",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/tickets",
  },
  {
    operationId: "getQuillsWidgetMyTicketStageLabels",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/ticket-stage-labels",
  },
  {
    operationId: "getQuillsWidgetMyTicketWatchStatus",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/tickets/{ticketId}/watch",
  },
  {
    operationId: "getQuillsWidgetPost",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/posts/{postId}",
  },
  {
    operationId: "getQuillsWidgetPresence",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/presence",
  },
  {
    operationId: "getQuillsWidgetProduct",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/products/{product}",
  },
  {
    operationId: "getQuillsWidgetSecret",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/widget/secret",
  },
  {
    operationId: "getQuillsWidgetSession",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/session",
  },
  {
    operationId: "getQuillsWidgetSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/widget",
  },
  {
    operationId: "getQuillsWidgetUnreadCount",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/unread",
  },
  {
    operationId: "getQuillsWidgetUserStats",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/user/stats",
  },
  {
    operationId: "getQuillsWorkflow",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}",
  },
  {
    operationId: "getQuillsWorkflowAbandonedAutoClose",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/settings/abandoned-auto-close",
  },
  {
    operationId: "getQuillsWorkflowCloseSpam",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/settings/close-spam",
  },
  {
    operationId: "getQuillsWorkflowEffectiveness",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/effectiveness",
  },
  {
    operationId: "getQuillsWorkspaceContext",
    method: "GET",
    path: "/api/quills/{workspaceId}/context",
  },
  {
    operationId: "handoffQuillsPortalConversation",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/handoff",
  },
  {
    operationId: "handoffQuillsVoiceSession",
    method: "POST",
    path: "/api/quills/{workspaceId}/channels/voice/sessions/{sessionId}/handoff",
  },
  {
    operationId: "handoffQuillsWidgetConversation",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/handoff",
  },
  {
    operationId: "heartbeatQuillsWidgetPresence",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/presence",
  },
  {
    operationId: "identifyQuillsUser",
    method: "POST",
    path: "/api/quills/{workspaceId}/users/identify",
  },
  {
    operationId: "identifyQuillsWidgetVisitor",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/identify",
  },
  {
    operationId: "importQuillsChangelogSubscribers",
    method: "POST",
    path: "/api/quills/{workspaceId}/changelog-subscribers/import",
  },
  {
    operationId: "importQuillsCompanies",
    method: "POST",
    path: "/api/quills/{workspaceId}/companies/import",
  },
  {
    operationId: "importQuillsStatusSubscribers",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/subscribers/import",
  },
  {
    operationId: "improveQuillsPortalPostDraft",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/post-draft/improve",
  },
  {
    operationId: "improveQuillsWidgetPostDraft",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/post-draft/improve",
  },
  {
    operationId: "inspectQuillsIntegrationSync",
    method: "GET",
    path: "/api/quills/{workspaceId}/integration-syncs/{syncId}",
  },
  {
    operationId: "linkQuillsAppPost",
    method: "PUT",
    path: "/api/quills/{workspaceId}/apps/links",
  },
  {
    operationId: "linkQuillsBoardToProject",
    method: "PUT",
    path: "/api/quills/{workspaceId}/boards/{boardId}/projects/{projectId}",
  },
  {
    operationId: "linkQuillsPortalWidgetProfile",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/widget-link",
  },
  {
    operationId: "linkQuillsPostToTask",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/tasks/{taskId}",
  },
  {
    operationId: "linkQuillsTicketIssue",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/external-links",
  },
  {
    operationId: "linkQuillsTicketToConversation",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/conversations/{conversationId}",
  },
  {
    operationId: "linkQuillsTicketToTracker",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/tracker/{trackerTicketId}",
  },
  {
    operationId: "linkQuillsWidgetDevice",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/device",
  },
  {
    operationId: "listQuillsAppBoards",
    method: "GET",
    path: "/api/quills/{workspaceId}/apps/boards",
  },
  {
    operationId: "listQuillsAppLinkedPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/apps/links",
  },
  {
    operationId: "listQuillsAppRegistrations",
    method: "GET",
    path: "/api/quills/{workspaceId}/app-registrations",
  },
  {
    operationId: "listQuillsAssistantDeclineTopics",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/decline-topics",
  },
  {
    operationId: "listQuillsAssistantDocuments",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/documents",
  },
  {
    operationId: "listQuillsAssistantEvalRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/eval-runs",
  },
  {
    operationId: "listQuillsAssistantPendingActions",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/pending-actions",
  },
  {
    operationId: "listQuillsAssistantReleases",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/releases",
  },
  {
    operationId: "listQuillsAssistantTools",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/tools",
  },
  {
    operationId: "listQuillsAuditEvents",
    method: "GET",
    path: "/api/quills/{workspaceId}/audit-events",
  },
  {
    operationId: "listQuillsBoards",
    method: "GET",
    path: "/api/quills/{workspaceId}/boards",
  },
  {
    operationId: "listQuillsBrands",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/brands",
  },
  {
    operationId: "listQuillsChangelog",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog",
  },
  {
    operationId: "listQuillsChangelogCategories",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog/categories",
  },
  {
    operationId: "listQuillsChangelogEngagement",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog-engagement",
  },
  {
    operationId: "listQuillsChangelogTranslations",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog/{entryId}/translations",
  },
  {
    operationId: "listQuillsCompanies",
    method: "GET",
    path: "/api/quills/{workspaceId}/companies",
  },
  {
    operationId: "listQuillsCompanyAttributes",
    method: "GET",
    path: "/api/quills/{workspaceId}/company-attributes",
  },
  {
    operationId: "listQuillsCompanyMembers",
    method: "GET",
    path: "/api/quills/{workspaceId}/companies/{companyId}/members",
  },
  {
    operationId: "listQuillsConnectors",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/connectors",
  },
  {
    operationId: "listQuillsContactIdentities",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/identities",
  },
  {
    operationId: "listQuillsContactMerges",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/merges",
  },
  {
    operationId: "listQuillsConversationAccessLinks",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/access-links",
  },
  {
    operationId: "listQuillsConversationAssistantDrafts",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/assistant-drafts",
  },
  {
    operationId: "listQuillsConversationAttributes",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-attributes",
  },
  {
    operationId: "listQuillsConversationFiles",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/files",
  },
  {
    operationId: "listQuillsConversationFollowers",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/followers",
  },
  {
    operationId: "listQuillsConversationMessages",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/messages",
  },
  {
    operationId: "listQuillsConversationParticipants",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/participants",
  },
  {
    operationId: "listQuillsConversations",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations",
  },
  {
    operationId: "listQuillsConversationShares",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/shares",
  },
  {
    operationId: "listQuillsConversationTags",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-tags",
  },
  {
    operationId: "listQuillsConversationTagUsage",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-tags/usage",
  },
  {
    operationId: "listQuillsConversationViewers",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/presence",
  },
  {
    operationId: "listQuillsConversationViews",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-views",
  },
  {
    operationId: "listQuillsCsatResponses",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/reporting/csat/responses",
  },
  {
    operationId: "listQuillsCustomDomains",
    method: "GET",
    path: "/api/quills/{workspaceId}/operations/domains",
  },
  {
    operationId: "listQuillsDuplicateContacts",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/duplicates",
  },
  {
    operationId: "listQuillsEmailTemplates",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/brands/{brandId}/email-templates",
  },
  {
    operationId: "listQuillsEvents",
    method: "GET",
    path: "/api/quills/{workspaceId}/events",
  },
  {
    operationId: "listQuillsExportRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/transfer/export-runs",
  },
  {
    operationId: "listQuillsExportRunsDownload",
    method: "GET",
    path: "/api/quills/{workspaceId}/transfer/export-runs/{runId}/download",
  },
  {
    operationId: "listQuillsFeedbackSignals",
    method: "GET",
    path: "/api/quills/{workspaceId}/feedback-signals",
  },
  {
    operationId: "listQuillsFlaggedMessages",
    method: "GET",
    path: "/api/quills/{workspaceId}/conversation-messages/flagged",
  },
  {
    operationId: "listQuillsGuidanceRules",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/guidance-rules",
  },
  {
    operationId: "listQuillsHelpCenterArticleFeedbackReasons",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/feedback-reasons",
  },
  {
    operationId: "listQuillsHelpCenterArticlePerformance",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/analytics/articles",
  },
  {
    operationId: "listQuillsHelpCenterArticles",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/articles",
  },
  {
    operationId: "listQuillsHelpCenterArticleTranslations",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/translations",
  },
  {
    operationId: "listQuillsHelpCenterCategories",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/categories",
  },
  {
    operationId: "listQuillsHelpCenterCategoryTranslations",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}/translations",
  },
  {
    operationId: "listQuillsHelpCenterRedirectRules",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/redirect-rules",
  },
  {
    operationId: "listQuillsHelpCenterReviewQueue",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/review-queue",
  },
  {
    operationId: "listQuillsHelpCenterSearchSynonyms",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/search-synonyms",
  },
  {
    operationId: "listQuillsHelpCenterSearchTerms",
    method: "GET",
    path: "/api/quills/{workspaceId}/help-center/analytics/search-terms",
  },
  {
    operationId: "listQuillsImportRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/transfer/import-runs",
  },
  {
    operationId: "listQuillsInboxItems",
    method: "GET",
    path: "/api/quills/{workspaceId}/inbox",
  },
  {
    operationId: "listQuillsIntegrationCatalog",
    method: "GET",
    path: "/api/quills/{workspaceId}/integration-catalog",
  },
  {
    operationId: "listQuillsIntegrationDestinations",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/destinations",
  },
  {
    operationId: "listQuillsIntegrations",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations",
  },
  {
    operationId: "listQuillsIntegrationSyncHistory",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/syncs",
  },
  {
    operationId: "listQuillsItemShares",
    method: "GET",
    path: "/api/quills/{workspaceId}/shares/{entityType}/{entityId}",
  },
  {
    operationId: "listQuillsJobs",
    method: "GET",
    path: "/api/quills/{workspaceId}/jobs",
  },
  {
    operationId: "listQuillsKnowledgeSuggestions",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/knowledge-suggestions",
  },
  {
    operationId: "listQuillsLinks",
    method: "GET",
    path: "/api/quills/{workspaceId}/links",
  },
  {
    operationId: "listQuillsMacros",
    method: "GET",
    path: "/api/quills/{workspaceId}/macros",
  },
  {
    operationId: "listQuillsMailboxes",
    method: "GET",
    path: "/api/quills/{workspaceId}/mailboxes",
  },
  {
    operationId: "listQuillsMentionSuggestions",
    method: "GET",
    path: "/api/quills/{workspaceId}/mentions/suggest",
  },
  {
    operationId: "listQuillsMergedPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/merged",
  },
  {
    operationId: "listQuillsMergeSuggestions",
    method: "GET",
    path: "/api/quills/{workspaceId}/merge-suggestions",
  },
  {
    operationId: "listQuillsMessagingChannels",
    method: "GET",
    path: "/api/quills/{workspaceId}/channels/messaging",
  },
  {
    operationId: "listQuillsMyConversationMessages",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/messages",
  },
  {
    operationId: "listQuillsMyConversations",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/conversations",
  },
  {
    operationId: "listQuillsNotifications",
    method: "GET",
    path: "/api/quills/{workspaceId}/notifications",
  },
  {
    operationId: "listQuillsOffboardingMailboxes",
    method: "GET",
    path: "/api/quills/{workspaceId}/mailboxes/offboarding",
  },
  {
    operationId: "listQuillsOperatorProposals",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/operator/proposals",
  },
  {
    operationId: "listQuillsOperatorThreads",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/operator/threads",
  },
  {
    operationId: "listQuillsPendingModeration",
    method: "GET",
    path: "/api/quills/{workspaceId}/moderation/pending",
  },
  {
    operationId: "listQuillsPortalBoards",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/boards",
  },
  {
    operationId: "listQuillsPortalChangelog",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/changelog",
  },
  {
    operationId: "listQuillsPortalInvites",
    method: "GET",
    path: "/api/quills/{workspaceId}/portal/invites",
  },
  {
    operationId: "listQuillsPortalMentionSuggestions",
    method: "GET",
    path: "/api/quills-public/{workspace}/mentions/suggest",
  },
  {
    operationId: "listQuillsPortalMyFeedback",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/my-feedback",
  },
  {
    operationId: "listQuillsPortalPostComments",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}/comments",
  },
  {
    operationId: "listQuillsPortalPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/posts",
  },
  {
    operationId: "listQuillsPortalRoadmapPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/roadmaps/{roadmapId}/posts",
  },
  {
    operationId: "listQuillsPortalRoadmaps",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/roadmaps",
  },
  {
    operationId: "listQuillsPortalStatuses",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/statuses",
  },
  {
    operationId: "listQuillsPortalTags",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/tags",
  },
  {
    operationId: "listQuillsPortalVotedPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/portal/voted-posts",
  },
  {
    operationId: "listQuillsPostActivity",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/activity",
  },
  {
    operationId: "listQuillsPostComments",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/comments",
  },
  {
    operationId: "listQuillsPostExternalLinks",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/external-links",
  },
  {
    operationId: "listQuillsPostOwnerCandidates",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/owner-candidates",
  },
  {
    operationId: "listQuillsPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts",
  },
  {
    operationId: "listQuillsPostTasks",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/tasks",
  },
  {
    operationId: "listQuillsPostViews",
    method: "GET",
    path: "/api/quills/{workspaceId}/post-views",
  },
  {
    operationId: "listQuillsPostVoters",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/voters",
  },
  {
    operationId: "listQuillsPrincipals",
    method: "GET",
    path: "/api/quills/{workspaceId}/principals",
  },
  {
    operationId: "listQuillsPrivacyRequests",
    method: "GET",
    path: "/api/quills/{workspaceId}/privacy/requests",
  },
  {
    operationId: "listQuillsPublicHelpCenterCategoryArticles",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/categories/{categoryId}/articles",
  },
  {
    operationId: "listQuillsPublicHelpCenterEditors",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/editors",
  },
  {
    operationId: "listQuillsPublicStatusFeed",
    method: "GET",
    path: "/api/quills-public/{workspace}/status/rss.xml",
  },
  {
    operationId: "listQuillsPublicStatusHistory",
    method: "GET",
    path: "/api/quills-public/{workspace}/status/history",
  },
  {
    operationId: "listQuillsQaEvaluations",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/qa/evaluations",
  },
  {
    operationId: "listQuillsQaScorecards",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/qa/scorecards",
  },
  {
    operationId: "listQuillsRecentEmailLog",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/email-log",
  },
  {
    operationId: "listQuillsRetentionPolicies",
    method: "GET",
    path: "/api/quills/{workspaceId}/privacy/retention-policies",
  },
  {
    operationId: "listQuillsRoadmapColumns",
    method: "GET",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}/columns",
  },
  {
    operationId: "listQuillsRoadmapPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}/posts",
  },
  {
    operationId: "listQuillsRoadmaps",
    method: "GET",
    path: "/api/quills/{workspaceId}/roadmaps",
  },
  {
    operationId: "listQuillsRunnableWorkflows",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/runnable-workflows",
  },
  {
    operationId: "listQuillsSegmentAttributeValues",
    method: "GET",
    path: "/api/quills/{workspaceId}/segments/attribute-values",
  },
  {
    operationId: "listQuillsSegments",
    method: "GET",
    path: "/api/quills/{workspaceId}/segments",
  },
  {
    operationId: "listQuillsSendingDomains",
    method: "GET",
    path: "/api/quills/{workspaceId}/operations/domains/sending",
  },
  {
    operationId: "listQuillsSettings",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings",
  },
  {
    operationId: "listQuillsSharedWithMe",
    method: "GET",
    path: "/api/quills/{workspaceId}/shared-with-me",
  },
  {
    operationId: "listQuillsSimilarPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/posts/{postId}/similar",
  },
  {
    operationId: "listQuillsSkills",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/skills",
  },
  {
    operationId: "listQuillsSlaPolicies",
    method: "GET",
    path: "/api/quills/{workspaceId}/sla-policies",
  },
  {
    operationId: "listQuillsSlaPolicyOptions",
    method: "GET",
    path: "/api/quills/{workspaceId}/sla-policies/options",
  },
  {
    operationId: "listQuillsSnippets",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/snippets",
  },
  {
    operationId: "listQuillsSpamBlocks",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/spam-blocks",
  },
  {
    operationId: "listQuillsStatusComponents",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/components",
  },
  {
    operationId: "listQuillsStatuses",
    method: "GET",
    path: "/api/quills/{workspaceId}/statuses",
  },
  {
    operationId: "listQuillsStatusIncidents",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/incidents",
  },
  {
    operationId: "listQuillsStatusSubscribers",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/subscribers",
  },
  {
    operationId: "listQuillsStatusTemplates",
    method: "GET",
    path: "/api/quills/{workspaceId}/status/templates",
  },
  {
    operationId: "listQuillsSupportProducts",
    method: "GET",
    path: "/api/quills/{workspaceId}/settings/products",
  },
  {
    operationId: "listQuillsSurveys",
    method: "GET",
    path: "/api/quills/{workspaceId}/surveys",
  },
  {
    operationId: "listQuillsSyncLedger",
    method: "GET",
    path: "/api/quills/{workspaceId}/sync-ledger",
  },
  {
    operationId: "listQuillsTags",
    method: "GET",
    path: "/api/quills/{workspaceId}/tags",
  },
  {
    operationId: "listQuillsTaskAgentIntakeRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/agent-intake/tasks/{taskId}",
  },
  {
    operationId: "listQuillsTeams",
    method: "GET",
    path: "/api/quills/{workspaceId}/teams",
  },
  {
    operationId: "listQuillsTicketActivity",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/activity",
  },
  {
    operationId: "listQuillsTicketConversations",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/conversations",
  },
  {
    operationId: "listQuillsTicketExternalLinks",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/external-links",
  },
  {
    operationId: "listQuillsTicketMessages",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/messages",
  },
  {
    operationId: "listQuillsTickets",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets",
  },
  {
    operationId: "listQuillsTicketStatuses",
    method: "GET",
    path: "/api/quills/{workspaceId}/ticket-statuses",
  },
  {
    operationId: "listQuillsTicketTypes",
    method: "GET",
    path: "/api/quills/{workspaceId}/ticket-types",
  },
  {
    operationId: "listQuillsTicketViewers",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/presence",
  },
  {
    operationId: "listQuillsTicketWatchers",
    method: "GET",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/watchers",
  },
  {
    operationId: "listQuillsUserAttributes",
    method: "GET",
    path: "/api/quills/{workspaceId}/user-attributes",
  },
  {
    operationId: "listQuillsUserComments",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/comments",
  },
  {
    operationId: "listQuillsUserDuplicates",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/duplicates",
  },
  {
    operationId: "listQuillsUsers",
    method: "GET",
    path: "/api/quills/{workspaceId}/users",
  },
  {
    operationId: "listQuillsUserTags",
    method: "GET",
    path: "/api/quills/{workspaceId}/user-tags",
  },
  {
    operationId: "listQuillsUserTagsForPrincipal",
    method: "GET",
    path: "/api/quills/{workspaceId}/users/{principalId}/tags",
  },
  {
    operationId: "listQuillsVerifiedReleases",
    method: "GET",
    path: "/api/quills/{workspaceId}/releases",
  },
  {
    operationId: "listQuillsVoiceSessions",
    method: "GET",
    path: "/api/quills/{workspaceId}/channels/voice/sessions",
  },
  {
    operationId: "listQuillsWebhookDeliveries",
    method: "GET",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}/deliveries",
  },
  {
    operationId: "listQuillsWebhooks",
    method: "GET",
    path: "/api/quills/{workspaceId}/webhooks",
  },
  {
    operationId: "listQuillsWebSources",
    method: "GET",
    path: "/api/quills/{workspaceId}/assistant/web-sources",
  },
  {
    operationId: "listQuillsWidgetActivity",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/activity",
  },
  {
    operationId: "listQuillsWidgetBoards",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/boards",
  },
  {
    operationId: "listQuillsWidgetChangelog",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/changelog",
  },
  {
    operationId: "listQuillsWidgetConversationMessages",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/messages",
  },
  {
    operationId: "listQuillsWidgetConversations",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/conversations",
  },
  {
    operationId: "listQuillsWidgetHelpArticles",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/help/articles",
  },
  {
    operationId: "listQuillsWidgetHelpCategories",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/help/categories",
  },
  {
    operationId: "listQuillsWidgetMyRequests",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/my-requests",
  },
  {
    operationId: "listQuillsWidgetPostComments",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/posts/{postId}/comments",
  },
  {
    operationId: "listQuillsWidgetPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/posts",
  },
  {
    operationId: "listQuillsWidgetTeamAvatars",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/team-avatars",
  },
  {
    operationId: "listQuillsWidgetVotedPosts",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/voted-posts",
  },
  {
    operationId: "listQuillsWorkflowRunEvents",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/runs/{runId}/events",
  },
  {
    operationId: "listQuillsWorkflowRuns",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/runs",
  },
  {
    operationId: "listQuillsWorkflows",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/workflows",
  },
  {
    operationId: "listQuillsWorkflowVersions",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/versions",
  },
  {
    operationId: "listQuillsWorkItemLinks",
    method: "GET",
    path: "/api/quills/{workspaceId}/work-item-links",
  },
  {
    operationId: "lookupQuillsWebsiteBranding",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/website-branding/lookup",
  },
  {
    operationId: "markQuillsAllNotificationsRead",
    method: "POST",
    path: "/api/quills/{workspaceId}/notifications/read-all",
  },
  {
    operationId: "markQuillsConversationRead",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/read",
  },
  {
    operationId: "markQuillsConversationUnreadFromMessage",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/unread",
  },
  {
    operationId: "markQuillsHelpCenterArticleReviewed",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/mark-reviewed",
  },
  {
    operationId: "markQuillsMyConversationRead",
    method: "PUT",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/read",
  },
  {
    operationId: "markQuillsNotificationRead",
    method: "POST",
    path: "/api/quills/{workspaceId}/notifications/{notificationId}/read",
  },
  {
    operationId: "markQuillsPortalChangelogAnnounced",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/changelog/announced",
  },
  {
    operationId: "markQuillsPortalChangelogRead",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/changelog/read",
  },
  {
    operationId: "markQuillsTicketRead",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/read",
  },
  {
    operationId: "markQuillsTicketUnread",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/unread",
  },
  {
    operationId: "markQuillsWidgetActivityRead",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/activity/{activityId}/read",
  },
  {
    operationId: "markQuillsWidgetChangelogAnnounced",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/changelog/announced",
  },
  {
    operationId: "markQuillsWidgetChangelogRead",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/changelog/read",
  },
  {
    operationId: "markQuillsWidgetConversationRead",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/read",
  },
  {
    operationId: "mergeQuillsContacts",
    method: "POST",
    path: "/api/quills/{workspaceId}/users/merge",
  },
  {
    operationId: "mergeQuillsConversations",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/merge",
  },
  {
    operationId: "mergeQuillsLeadIntoUser",
    method: "POST",
    path: "/api/quills/{workspaceId}/users/{principalId}/merge",
  },
  {
    operationId: "mergeQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/merge",
  },
  {
    operationId: "mergeQuillsTickets",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/merge",
  },
  {
    operationId: "mintQuillsWidgetInstallCode",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/widget/install-code",
  },
  {
    operationId: "moveQuillsConversationFolder",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/move",
  },
  {
    operationId: "muteQuillsTicket",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/mute",
  },
  {
    operationId: "offerQuillsConversationSolution",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/offer-solution",
  },
  {
    operationId: "openQuillsOAuthBridge",
    method: "GET",
    path: "/api/quills-public/signed/oauth/{type}/bridge",
  },
  {
    operationId: "patchQuillsPostTags",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/posts/{postId}/tags",
  },
  {
    operationId: "pauseQuillsWorkflow",
    method: "POST",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/pause",
  },
  {
    operationId: "pinQuillsConversationView",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversation-views/{viewId}/pin",
  },
  {
    operationId: "postQuillsOperatorMessage",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/operator/threads/{threadId}/messages",
  },
  {
    operationId: "postQuillsStatusIncidentUpdate",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/incidents/{incidentId}/updates",
  },
  {
    operationId: "prepareQuillsPortalUpload",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/uploads/prepare",
  },
  {
    operationId: "previewQuillsAttributeDetection",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-attributes/{attributeId}/detection-preview",
  },
  {
    operationId: "previewQuillsConversationMerge",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/merge/preview",
  },
  {
    operationId: "previewQuillsEmailTemplate",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/email-templates/preview",
  },
  {
    operationId: "previewQuillsPostUpdate",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/updates/preview",
  },
  {
    operationId: "previewQuillsTicketMerge",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/merge/preview",
  },
  {
    operationId: "previewQuillsUnsubscribeToken",
    method: "GET",
    path: "/api/quills-public/{workspace}/unsubscribe",
  },
  {
    operationId: "previewQuillsWorkflow",
    method: "GET",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/preview",
  },
  {
    operationId: "processQuillsUnsubscribeToken",
    method: "POST",
    path: "/api/quills-public/{workspace}/unsubscribe/confirm",
  },
  {
    operationId: "promoteQuillsAssistantRelease",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/releases/{releaseId}/promote",
  },
  {
    operationId: "publishQuillsWorkflow",
    method: "POST",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/publish",
  },
  {
    operationId: "putQuillsProjectStatusMap",
    method: "PUT",
    path: "/api/quills/{workspaceId}/projects/{projectId}/status-map",
  },
  {
    operationId: "quickSetupQuillsWidget",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/widget/quick-setup",
  },
  {
    operationId: "readQuillsTogether",
    method: "POST",
    path: "/api/quills/{workspaceId}/read-batch",
  },
  {
    operationId: "recallQuillsScheduledMessage",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/recall",
  },
  {
    operationId: "receiveQuillsAppHook",
    method: "POST",
    path: "/api/quills-public/signed/integrations/{type}/{integrationId}/hooks/{kind}",
  },
  {
    operationId: "receiveQuillsDiscordWebhook",
    method: "POST",
    path: "/api/quills-public/signed/channels/discord/{integrationId}/interactions",
  },
  {
    operationId: "receiveQuillsEmailDeliveryEvent",
    method: "POST",
    path: "/api/quills-public/signed/chat/email/events",
  },
  {
    operationId: "receiveQuillsIdentify",
    method: "POST",
    path: "/api/quills-public/signed/integrations/{type}/{integrationId}/identify",
  },
  {
    operationId: "receiveQuillsInboundEmail",
    method: "POST",
    path: "/api/quills-public/signed/chat/email/inbound",
  },
  {
    operationId: "receiveQuillsIntegrationWebhook",
    method: "POST",
    path: "/api/quills-public/signed/integrations/{type}/{integrationId}/webhook",
  },
  {
    operationId: "receiveQuillsMetaWebhook",
    method: "POST",
    path: "/api/quills-public/signed/channels/meta/{integrationId}/webhook",
  },
  {
    operationId: "receiveQuillsTwilioSmsWebhook",
    method: "POST",
    path: "/api/quills-public/signed/channels/twilio-sms/{integrationId}/webhook",
  },
  {
    operationId: "receiveQuillsTwilioVoiceWebhook",
    method: "POST",
    path: "/api/quills-public/signed/channels/voice/{integrationId}/twilio",
  },
  {
    operationId: "reconnectQuillsMailbox",
    method: "POST",
    path: "/api/quills/{workspaceId}/mailboxes/{mailboxId}/reconnect",
  },
  {
    operationId: "recordQuillsCopilotEvent",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/copilot-events",
  },
  {
    operationId: "recordQuillsCsatViaToken",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/csat-email",
  },
  {
    operationId: "recordQuillsHelpCenterArticleFeedback",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/feedback",
  },
  {
    operationId: "recordQuillsPortalAccessDenied",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/access-denied",
  },
  {
    operationId: "recordQuillsPublicArticleFeedback",
    method: "POST",
    path: "/api/quills-public/{workspace}/hc/articles/{articleId}/feedback",
  },
  {
    operationId: "recordQuillsPublicHelpCenterSearchClick",
    method: "POST",
    path: "/api/quills-public/{workspace}/hc/search/{queryId}/click",
  },
  {
    operationId: "recordQuillsWidgetHelpSearchClick",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/kb-search/{queryId}/click",
  },
  {
    operationId: "recoverQuillsIntegrationSync",
    method: "POST",
    path: "/api/quills/{workspaceId}/integration-syncs/{syncId}/actions",
  },
  {
    operationId: "redactQuillsConversationMessage",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/messages/{messageId}/redact",
  },
  {
    operationId: "redeemQuillsWidgetInstallCode",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/install-context",
  },
  {
    operationId: "refreshQuillsConnector",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/connectors/{connectorId}/refresh",
  },
  {
    operationId: "refreshQuillsWebSource",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/web-sources/{webSourceId}/refresh",
  },
  {
    operationId: "registerQuillsPushDevice",
    method: "POST",
    path: "/api/quills/{workspaceId}/devices",
  },
  {
    operationId: "rejectQuillsAssistantAction",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/pending-actions/{actionId}/reject",
  },
  {
    operationId: "rejectQuillsComment",
    method: "POST",
    path: "/api/quills/{workspaceId}/moderation/comments/{commentId}/reject",
  },
  {
    operationId: "rejectQuillsOperatorProposal",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/operator/proposals/{proposalId}/reject",
  },
  {
    operationId: "rejectQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/moderation/posts/{postId}/reject",
  },
  {
    operationId: "removeQuillsCommentPin",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/posts/{postId}/pinned-comment/{commentId}",
  },
  {
    operationId: "removeQuillsCommentReaction",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/comments/{commentId}/reactions",
  },
  {
    operationId: "removeQuillsContactIdentity",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/users/{principalId}/identities/{identityId}",
  },
  {
    operationId: "removeQuillsConversationParticipant",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/participants/{principalId}",
  },
  {
    operationId: "removeQuillsConversationTag",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/tags/{tagId}",
  },
  {
    operationId: "removeQuillsHelpCenterDomain",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/operations/domains/help-center",
  },
  {
    operationId: "removeQuillsMessageFlag",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/flag",
  },
  {
    operationId: "removeQuillsMessageReaction",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/reactions",
  },
  {
    operationId: "removeQuillsNotificationChannel",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/channels/{channel}",
  },
  {
    operationId: "removeQuillsPortalDomain",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/operations/domains/portal",
  },
  {
    operationId: "removeQuillsPostVote",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/posts/{postId}/voters/{principalId}",
  },
  {
    operationId: "removeQuillsSegmentMembers",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/segments/{segmentId}/members",
  },
  {
    operationId: "removeQuillsStatusSubscriber",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/status/subscribers/{principalId}",
  },
  {
    operationId: "removeQuillsTicketWatcher",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/watchers/{principalId}",
  },
  {
    operationId: "removeQuillsUserCompany",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/users/{principalId}/company",
  },
  {
    operationId: "removeQuillsUserTag",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/users/{principalId}/tags/{tagId}",
  },
  {
    operationId: "removeQuillsWidgetDomain",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/operations/domains/widget",
  },
  {
    operationId: "reorderQuillsChangelogCategories",
    method: "PUT",
    path: "/api/quills/{workspaceId}/changelog/categories/order",
  },
  {
    operationId: "reorderQuillsGuidanceRules",
    method: "PUT",
    path: "/api/quills/{workspaceId}/assistant/guidance-rules/order",
  },
  {
    operationId: "reorderQuillsHelpCenterArticles",
    method: "PUT",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}/articles/order",
  },
  {
    operationId: "reorderQuillsHelpCenterCategories",
    method: "PUT",
    path: "/api/quills/{workspaceId}/help-center/categories/order",
  },
  {
    operationId: "reorderQuillsRoadmaps",
    method: "PUT",
    path: "/api/quills/{workspaceId}/roadmaps/order",
  },
  {
    operationId: "reorderQuillsStatusComponents",
    method: "PUT",
    path: "/api/quills/{workspaceId}/status/components/order",
  },
  {
    operationId: "reorderQuillsStatuses",
    method: "PUT",
    path: "/api/quills/{workspaceId}/statuses/order",
  },
  {
    operationId: "reorderQuillsStatusGroups",
    method: "PUT",
    path: "/api/quills/{workspaceId}/status/groups/order",
  },
  {
    operationId: "reorderQuillsTicketStatuses",
    method: "PUT",
    path: "/api/quills/{workspaceId}/ticket-statuses/order",
  },
  {
    operationId: "reorderQuillsWorkflows",
    method: "PUT",
    path: "/api/quills/{workspaceId}/automation/workflows/order",
  },
  {
    operationId: "replayQuillsFailedWebhookDeliveries",
    method: "POST",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}/deliveries/replay-failed",
  },
  {
    operationId: "replayQuillsWebhookDelivery",
    method: "POST",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}/deliveries/{deliveryId}/replay",
  },
  {
    operationId: "replyQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/reply",
  },
  {
    operationId: "replyQuillsRequestByMagicLink",
    method: "POST",
    path: "/api/quills-public/{workspace}/request-link/{token}/reply",
  },
  {
    operationId: "replyQuillsTicket",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/reply",
  },
  {
    operationId: "reprocessQuillsConversationMessage",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/reprocess",
  },
  {
    operationId: "requestQuillsArticleTranslation",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/auto-translate",
  },
  {
    operationId: "requestQuillsConversationSummary",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/summary",
  },
  {
    operationId: "requestQuillsEmailChange",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/contact-email",
  },
  {
    operationId: "requestQuillsEmbeddingBackfill",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/embeddings/backfill",
  },
  {
    operationId: "requestQuillsPortalPrivacyExport",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/privacy/export",
  },
  {
    operationId: "requestQuillsPostSentiment",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/sentiment",
  },
  {
    operationId: "requestQuillsPostTagBackfill",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/ai-tags/backfill",
  },
  {
    operationId: "requestQuillsTicketSummary",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/summary",
  },
  {
    operationId: "resendQuillsPortalInvite",
    method: "POST",
    path: "/api/quills/{workspaceId}/portal/invites/{inviteId}/resend",
  },
  {
    operationId: "resolveQuillsPublicHelpCenterRedirect",
    method: "GET",
    path: "/api/quills-public/{workspace}/hc/redirect",
  },
  {
    operationId: "restartQuillsSendingDomainChecks",
    method: "POST",
    path: "/api/quills/{workspaceId}/support/email-channel/domains/{sendingDomainId}/checks",
  },
  {
    operationId: "restoreQuillsComment",
    method: "POST",
    path: "/api/quills/{workspaceId}/comments/{commentId}/restore",
  },
  {
    operationId: "restoreQuillsConversationAttribute",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-attributes/{attributeId}/restore",
  },
  {
    operationId: "restoreQuillsConversationFromSpam",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/restore-spam",
  },
  {
    operationId: "restoreQuillsConversationTag",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-tags/{tagId}/restore",
  },
  {
    operationId: "restoreQuillsFeedbackSignal",
    method: "POST",
    path: "/api/quills/{workspaceId}/feedback-signals/{signalId}/restore",
  },
  {
    operationId: "restoreQuillsHelpCenterArticle",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/restore",
  },
  {
    operationId: "restoreQuillsHelpCenterCategory",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}/restore",
  },
  {
    operationId: "restoreQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/restore",
  },
  {
    operationId: "restoreQuillsSlaPolicy",
    method: "POST",
    path: "/api/quills/{workspaceId}/sla-policies/{slaPolicyId}/restore",
  },
  {
    operationId: "restoreQuillsSuggestion",
    method: "POST",
    path: "/api/quills/{workspaceId}/suggestions/{suggestionId}/restore",
  },
  {
    operationId: "restoreQuillsTicketType",
    method: "POST",
    path: "/api/quills/{workspaceId}/ticket-types/{ticketTypeId}/restore",
  },
  {
    operationId: "restoreQuillsWorkflowVersion",
    method: "POST",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/versions/{versionId}/restore",
  },
  {
    operationId: "resumeQuillsWidgetConversation",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/resume",
  },
  {
    operationId: "retryQuillsConversationMessageSend",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/messages/{messageId}/retry",
  },
  {
    operationId: "retryQuillsGitHubAgentMessage",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/github-retry",
  },
  {
    operationId: "retryQuillsJob",
    method: "POST",
    path: "/api/quills/{workspaceId}/jobs/{jobId}/retry",
  },
  {
    operationId: "retryQuillsPostIntegrationSync",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/integration-sync",
  },
  {
    operationId: "retryQuillsPostMergeCheck",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/merge-check",
  },
  {
    operationId: "reviewQuillsQaEvaluation",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/qa/evaluations/{evaluationId}/review",
  },
  {
    operationId: "revokeAllQuillsConversationAccessLinks",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/access-links/revoke-all",
  },
  {
    operationId: "revokeQuillsAccessLink",
    method: "POST",
    path: "/api/quills/{workspaceId}/access-links/{linkId}/revoke",
  },
  {
    operationId: "revokeQuillsConversationShare",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/shares/{shareId}",
  },
  {
    operationId: "revokeQuillsWidgetSession",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/widget/session",
  },
  {
    operationId: "rollbackQuillsAssistantRelease",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/releases/{releaseId}/rollback",
  },
  {
    operationId: "rotateQuillsWebhookSecret",
    method: "POST",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}/rotate",
  },
  {
    operationId: "rotateQuillsWidgetSecret",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/widget/secret",
  },
  {
    operationId: "runQuillsAssistantEval",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/eval-runs",
  },
  {
    operationId: "runQuillsAssistantReleaseEval",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/releases/{releaseId}/eval",
  },
  {
    operationId: "runQuillsWorkflowManually",
    method: "POST",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}/run",
  },
  {
    operationId: "saveQuillsAzureDevopsKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/azure-devops/connection",
  },
  {
    operationId: "saveQuillsChangelogTranslation",
    method: "PUT",
    path: "/api/quills/{workspaceId}/changelog/{entryId}/translations",
  },
  {
    operationId: "saveQuillsConversationDraft",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/drafts",
  },
  {
    operationId: "saveQuillsCustomerAvatar",
    method: "PUT",
    path: "/api/quills-public/{workspace}/user/avatar",
  },
  {
    operationId: "saveQuillsFaviconKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/favicon",
  },
  {
    operationId: "saveQuillsFreshdeskKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/freshdesk/connection",
  },
  {
    operationId: "saveQuillsHeaderLogoKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/header-logo",
  },
  {
    operationId: "saveQuillsHelpCenterArticleTranslation",
    method: "PUT",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/translations",
  },
  {
    operationId: "saveQuillsHelpCenterCategoryTranslation",
    method: "PUT",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}/translations",
  },
  {
    operationId: "saveQuillsLogoKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/logo",
  },
  {
    operationId: "saveQuillsMakeWebhook",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/make/connection",
  },
  {
    operationId: "saveQuillsN8nWebhook",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/n8n/connection",
  },
  {
    operationId: "saveQuillsNtfy",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/ntfy/connection",
  },
  {
    operationId: "saveQuillsPlatformCredentials",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integration-platform-credentials",
  },
  {
    operationId: "saveQuillsSegmentConnection",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/segment/connection",
  },
  {
    operationId: "saveQuillsShortcutToken",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/shortcut/connection",
  },
  {
    operationId: "saveQuillsStripeKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/stripe/connection",
  },
  {
    operationId: "saveQuillsWidgetAvatar",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/avatar",
  },
  {
    operationId: "saveQuillsWidgetHeroImageKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/widget/hero-image",
  },
  {
    operationId: "saveQuillsWidgetIconKey",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/widget/icon",
  },
  {
    operationId: "saveQuillsZapierWebhook",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/zapier/connection",
  },
  {
    operationId: "searchQuillsAppPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/apps/search",
  },
  {
    operationId: "searchQuillsExternalItems",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/external-items",
  },
  {
    operationId: "searchQuillsHelpCenterSemantic",
    method: "POST",
    path: "/api/quills/{workspaceId}/help-center/semantic-search",
  },
  {
    operationId: "searchQuillsIntegrationContact",
    method: "GET",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/contacts",
  },
  {
    operationId: "searchQuillsPublicHelpCenter",
    method: "POST",
    path: "/api/quills-public/{workspace}/hc/search",
  },
  {
    operationId: "searchQuillsShippedPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/changelog/shipped-posts",
  },
  {
    operationId: "searchQuillsWidgetHelp",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/kb-search",
  },
  {
    operationId: "searchQuillsWorkspace",
    method: "GET",
    path: "/api/quills/{workspaceId}/search",
  },
  {
    operationId: "sendQuillsAgentHeartbeat",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/presence",
  },
  {
    operationId: "sendQuillsConversationTyping",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/typing",
  },
  {
    operationId: "sendQuillsCurrentAddressCode",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/contact-email/current-code",
  },
  {
    operationId: "sendQuillsMyConversationMessage",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/messages",
  },
  {
    operationId: "sendQuillsMyConversationTyping",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/typing",
  },
  {
    operationId: "sendQuillsPortalInvite",
    method: "POST",
    path: "/api/quills/{workspaceId}/portal/invites",
  },
  {
    operationId: "sendQuillsPostUpdate",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/updates",
  },
  {
    operationId: "sendQuillsScheduledMessageNow",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/send-now",
  },
  {
    operationId: "sendQuillsTestEmail",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/email-templates/send-test",
  },
  {
    operationId: "sendQuillsWidgetConversationMessage",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/messages",
  },
  {
    operationId: "sendQuillsWidgetConversationTyping",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/typing",
  },
  {
    operationId: "sendQuillsWidgetPortalLink",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/portal-link",
  },
  {
    operationId: "setQuillsAgentAvailability",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/availability",
  },
  {
    operationId: "setQuillsAssistantProviderKeys",
    method: "PUT",
    path: "/api/quills/{workspaceId}/assistant/provider-keys",
  },
  {
    operationId: "setQuillsAwayReply",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/away-reply",
  },
  {
    operationId: "setQuillsBoardDelivery",
    method: "PUT",
    path: "/api/quills/{workspaceId}/boards/{boardId}/delivery",
  },
  {
    operationId: "setQuillsChangelogSubscriber",
    method: "PUT",
    path: "/api/quills/{workspaceId}/changelog-subscribers/{principalId}",
  },
  {
    operationId: "setQuillsCommentPin",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/pinned-comment/{commentId}",
  },
  {
    operationId: "setQuillsCommentReaction",
    method: "PUT",
    path: "/api/quills/{workspaceId}/comments/{commentId}/reactions",
  },
  {
    operationId: "setQuillsConversationAttributeValue",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/attributes/{key}",
  },
  {
    operationId: "setQuillsConversationPriority",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/priority",
  },
  {
    operationId: "setQuillsConversationRequester",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/requester",
  },
  {
    operationId: "setQuillsConversationRouting",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/routing",
  },
  {
    operationId: "setQuillsConversationStatus",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/status",
  },
  {
    operationId: "setQuillsConversationViewer",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/presence",
  },
  {
    operationId: "setQuillsCsatSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/csat-settings",
  },
  {
    operationId: "setQuillsDefaultSlaPolicy",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/default-sla-policy",
  },
  {
    operationId: "setQuillsEmailAutoAck",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/email-auto-ack",
  },
  {
    operationId: "setQuillsExportSchedule",
    method: "PUT",
    path: "/api/quills/{workspaceId}/transfer/export-schedule",
  },
  {
    operationId: "setQuillsGitHubInboxEnabled",
    method: "PUT",
    path: "/api/quills/{workspaceId}/channels/github/inbox",
  },
  {
    operationId: "setQuillsHelpCenterArticleTranslationStatus",
    method: "PUT",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/translations/status",
  },
  {
    operationId: "setQuillsHelpCenterDomain",
    method: "PUT",
    path: "/api/quills/{workspaceId}/operations/domains/help-center",
  },
  {
    operationId: "setQuillsInboundForwarding",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/email-channel/inbound",
  },
  {
    operationId: "setQuillsInboundTrust",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/email-channel/inbound/trust",
  },
  {
    operationId: "setQuillsInboxTranslationEnabled",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/translation",
  },
  {
    operationId: "setQuillsMessageFlag",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/flag",
  },
  {
    operationId: "setQuillsMessageReaction",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}/reactions",
  },
  {
    operationId: "setQuillsModerationDefault",
    method: "PUT",
    path: "/api/quills/{workspaceId}/moderation/default",
  },
  {
    operationId: "setQuillsMyLanguagePreference",
    method: "PUT",
    path: "/api/quills-public/{workspace}/user/language",
  },
  {
    operationId: "setQuillsMyPostSubscription",
    method: "PUT",
    path: "/api/quills-public/{workspace}/posts/{postId}/subscription",
  },
  {
    operationId: "setQuillsMyWeeklyDigestPreference",
    method: "PUT",
    path: "/api/quills-public/{workspace}/user/weekly-digest",
  },
  {
    operationId: "setQuillsNotificationDefaults",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/notification-defaults",
  },
  {
    operationId: "setQuillsOfficeHours",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/office-hours",
  },
  {
    operationId: "setQuillsPortalChangelogReaction",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/changelog/{entryId}/reactions",
  },
  {
    operationId: "setQuillsPortalCommentReaction",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/comments/{commentId}/reactions",
  },
  {
    operationId: "setQuillsPortalDomain",
    method: "PUT",
    path: "/api/quills/{workspaceId}/operations/domains/portal",
  },
  {
    operationId: "setQuillsPortalFollow",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}/follow",
  },
  {
    operationId: "setQuillsPortalVote",
    method: "PUT",
    path: "/api/quills-public/{workspace}/portal/posts/{postId}/vote",
  },
  {
    operationId: "setQuillsPostBoard",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/board",
  },
  {
    operationId: "setQuillsPostFactorScores",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/factor-scores",
  },
  {
    operationId: "setQuillsPostOwner",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/owner",
  },
  {
    operationId: "setQuillsPostScore",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/score",
  },
  {
    operationId: "setQuillsPostStatus",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/status",
  },
  {
    operationId: "setQuillsPostSubscription",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/subscription",
  },
  {
    operationId: "setQuillsPostTags",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/tags",
  },
  {
    operationId: "setQuillsPostVisibility",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/visibility",
  },
  {
    operationId: "setQuillsPoweredBy",
    method: "PUT",
    path: "/api/quills/{workspaceId}/operations/powered-by",
  },
  {
    operationId: "setQuillsReopenPolicy",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/reopen-policy",
  },
  {
    operationId: "setQuillsScoringFactors",
    method: "PUT",
    path: "/api/quills/{workspaceId}/feedback/scoring-factors",
  },
  {
    operationId: "setQuillsSendingAddressSmtp",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/email-channel/sending-addresses/{channelAccountId}/smtp",
  },
  {
    operationId: "setQuillsSlackAssistantEnabled",
    method: "PUT",
    path: "/api/quills/{workspaceId}/assistant/slack",
  },
  {
    operationId: "setQuillsSurveyStatus",
    method: "PUT",
    path: "/api/quills/{workspaceId}/surveys/{surveyId}/status",
  },
  {
    operationId: "setQuillsTicketPriority",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/priority",
  },
  {
    operationId: "setQuillsTicketStageLabels",
    method: "PUT",
    path: "/api/quills/{workspaceId}/ticket-stage-labels",
  },
  {
    operationId: "setQuillsTicketStatus",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/status",
  },
  {
    operationId: "setQuillsTicketViewer",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/presence",
  },
  {
    operationId: "setQuillsUndoSendSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/support/undo-send",
  },
  {
    operationId: "setQuillsUserCompany",
    method: "PUT",
    path: "/api/quills/{workspaceId}/users/{principalId}/company",
  },
  {
    operationId: "setQuillsVoterSubscription",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/subscribers/{principalId}",
  },
  {
    operationId: "setQuillsWebSourceEnabled",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/web-sources/{webSourceId}",
  },
  {
    operationId: "setQuillsWidgetChangelogReaction",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/changelog/{entryId}/reactions",
  },
  {
    operationId: "setQuillsWidgetCommentReaction",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/comments/{commentId}/reactions",
  },
  {
    operationId: "setQuillsWidgetDomain",
    method: "PUT",
    path: "/api/quills/{workspaceId}/operations/domains/widget",
  },
  {
    operationId: "setQuillsWidgetFollow",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/posts/{postId}/follow",
  },
  {
    operationId: "setQuillsWidgetHelpArticleFeedback",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/help/articles/{articleId}/feedback",
  },
  {
    operationId: "setQuillsWidgetVote",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/posts/{postId}/vote",
  },
  {
    operationId: "setQuillsWorkflowAbandonedAutoClose",
    method: "PUT",
    path: "/api/quills/{workspaceId}/automation/settings/abandoned-auto-close",
  },
  {
    operationId: "setQuillsWorkflowCloseSpam",
    method: "PUT",
    path: "/api/quills/{workspaceId}/automation/settings/close-spam",
  },
  {
    operationId: "shareQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/shares",
  },
  {
    operationId: "shareQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/share-post",
  },
  {
    operationId: "snoozeQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/snooze",
  },
  {
    operationId: "starQuillsConversation",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/star",
  },
  {
    operationId: "startQuillsAgentConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations",
  },
  {
    operationId: "startQuillsAsanaOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/asana/connect",
  },
  {
    operationId: "startQuillsAutomaticWebsiteBranding",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/website-branding/start",
  },
  {
    operationId: "startQuillsClickupOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/clickup/connect",
  },
  {
    operationId: "startQuillsConnectorOAuth",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/connectors/{connectorId}/oauth",
  },
  {
    operationId: "startQuillsDiscordOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/discord/connect",
  },
  {
    operationId: "startQuillsGithubOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/github/connect",
  },
  {
    operationId: "startQuillsGitlabOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/gitlab/connect",
  },
  {
    operationId: "startQuillsHubspotOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/hubspot/connect",
  },
  {
    operationId: "startQuillsIntercomOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/intercom/connect",
  },
  {
    operationId: "startQuillsJiraOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/jira/connect",
  },
  {
    operationId: "startQuillsLinearOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/linear/connect",
  },
  {
    operationId: "startQuillsMailboxOAuth",
    method: "POST",
    path: "/api/quills/{workspaceId}/mailboxes/oauth/start",
  },
  {
    operationId: "startQuillsMondayOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/monday/connect",
  },
  {
    operationId: "startQuillsMyConversation",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations",
  },
  {
    operationId: "startQuillsNotionOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/notion/connect",
  },
  {
    operationId: "startQuillsPortalTokenSignIn",
    method: "GET",
    path: "/api/quills-public/signed/portal-sign-in",
  },
  {
    operationId: "startQuillsSalesforceOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/salesforce/connect",
  },
  {
    operationId: "startQuillsSlackOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/slack/connect",
  },
  {
    operationId: "startQuillsStatusMaintenance",
    method: "POST",
    path: "/api/quills/{workspaceId}/status/incidents/{incidentId}/start",
  },
  {
    operationId: "startQuillsTeamsOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/teams/connect",
  },
  {
    operationId: "startQuillsTrelloOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/trello/connect",
  },
  {
    operationId: "startQuillsWidgetConversation",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations",
  },
  {
    operationId: "startQuillsZendeskOAuthConnect",
    method: "GET",
    path: "/api/quills/{workspaceId}/oauth/zendesk/connect",
  },
  {
    operationId: "submitQuillsCsat",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/csat",
  },
  {
    operationId: "submitQuillsPortalSurveyResponse",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/surveys/{surveyId}/responses",
  },
  {
    operationId: "submitQuillsPublicArticleFeedbackReason",
    method: "POST",
    path: "/api/quills-public/{workspace}/hc/feedback/{feedbackId}/reason",
  },
  {
    operationId: "submitQuillsResolutionFeedback",
    method: "POST",
    path: "/api/quills-public/{workspace}/support/conversations/{conversationId}/resolution-feedback",
  },
  {
    operationId: "submitQuillsWidgetCsat",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/csat",
  },
  {
    operationId: "submitQuillsWidgetItem",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/submit",
  },
  {
    operationId: "submitQuillsWidgetResolutionFeedback",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/conversations/{conversationId}/resolution-feedback",
  },
  {
    operationId: "submitQuillsWidgetSurveyResponse",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/surveys/{surveyId}/responses",
  },
  {
    operationId: "subscribeQuillsMyChangelog",
    method: "PUT",
    path: "/api/quills-public/{workspace}/changelog/subscription",
  },
  {
    operationId: "subscribeQuillsStatus",
    method: "PUT",
    path: "/api/quills-public/{workspace}/status/subscription",
  },
  {
    operationId: "subscribeQuillsWidgetChangelog",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/changelog/subscription",
  },
  {
    operationId: "suggestQuillsAppPosts",
    method: "GET",
    path: "/api/quills/{workspaceId}/apps/suggest",
  },
  {
    operationId: "suggestQuillsConversationReply",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/reply-suggestion",
  },
  {
    operationId: "suggestQuillsTicketFieldValues",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/field-suggestions",
  },
  {
    operationId: "summarizeQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/summary",
  },
  {
    operationId: "testQuillsWebhook",
    method: "POST",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}/test",
  },
  {
    operationId: "translateQuillsConversationMessages",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/messages/{messageId}/translate",
  },
  {
    operationId: "translateQuillsPortalContent",
    method: "POST",
    path: "/api/quills-public/{workspace}/portal/translations",
  },
  {
    operationId: "triggerQuillsMailboxSync",
    method: "POST",
    path: "/api/quills/{workspaceId}/mailboxes/{mailboxId}/sync",
  },
  {
    operationId: "triggerQuillsTaskAgentIntake",
    method: "POST",
    path: "/api/quills/{workspaceId}/agent-intake/tasks/{taskId}",
  },
  {
    operationId: "unarchiveQuillsConversation",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/unarchive",
  },
  {
    operationId: "unblockQuillsConversationIp",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/ip-block",
  },
  {
    operationId: "unblockQuillsUser",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/users/{principalId}/block",
  },
  {
    operationId: "undoQuillsAutomaticWebsiteBranding",
    method: "POST",
    path: "/api/quills/{workspaceId}/settings/website-branding/undo",
  },
  {
    operationId: "undoQuillsContactMerge",
    method: "POST",
    path: "/api/quills/{workspaceId}/users/merges/{mergeId}/undo",
  },
  {
    operationId: "undoQuillsConversationMerge",
    method: "POST",
    path: "/api/quills/{workspaceId}/conversations/merges/{mergeId}/undo",
  },
  {
    operationId: "undoQuillsTicketMerge",
    method: "POST",
    path: "/api/quills/{workspaceId}/tickets/merges/{mergeId}/undo",
  },
  {
    operationId: "unfurlQuillsLink",
    method: "GET",
    path: "/api/quills/{workspaceId}/support/link-preview",
  },
  {
    operationId: "unfurlQuillsPortalLink",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/link-preview",
  },
  {
    operationId: "unfurlQuillsWidgetLink",
    method: "GET",
    path: "/api/quills-public/{workspace}/widget/link-preview",
  },
  {
    operationId: "unlinkQuillsAppPost",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/apps/links",
  },
  {
    operationId: "unlinkQuillsBoardFromProject",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/boards/{boardId}/projects/{projectId}",
  },
  {
    operationId: "unlinkQuillsCustomerProfile",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/user/profile",
  },
  {
    operationId: "unlinkQuillsPostFromConversation",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversations/{conversationId}/posts/{postId}",
  },
  {
    operationId: "unlinkQuillsPostFromTask",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/posts/{postId}/tasks/{taskId}",
  },
  {
    operationId: "unlinkQuillsTicketFromTracker",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/tracker/{trackerTicketId}",
  },
  {
    operationId: "unlinkQuillsTicketIssue",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/external-links/{linkId}",
  },
  {
    operationId: "unmergeQuillsPost",
    method: "POST",
    path: "/api/quills/{workspaceId}/posts/{postId}/unmerge",
  },
  {
    operationId: "unmuteQuillsTicket",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/mute",
  },
  {
    operationId: "unpinQuillsConversationView",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/conversation-views/{viewId}/pin",
  },
  {
    operationId: "unregisterQuillsPushDevice",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/devices",
  },
  {
    operationId: "unsubscribeQuillsMyChangelog",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/changelog/subscription",
  },
  {
    operationId: "unsubscribeQuillsStatus",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/status/subscription",
  },
  {
    operationId: "unsubscribeQuillsStatusByToken",
    method: "POST",
    path: "/api/quills-public/{workspace}/status/unsubscribe",
  },
  {
    operationId: "unsubscribeQuillsWidgetChangelog",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/widget/changelog/subscription",
  },
  {
    operationId: "unwatchQuillsMyTicket",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/support/tickets/{ticketId}/watch",
  },
  {
    operationId: "unwatchQuillsTicket",
    method: "DELETE",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/watch",
  },
  {
    operationId: "unwatchQuillsWidgetMyTicket",
    method: "DELETE",
    path: "/api/quills-public/{workspace}/widget/tickets/{ticketId}/watch",
  },
  {
    operationId: "updateQuillsAgentIntakeConfig",
    method: "PUT",
    path: "/api/quills/{workspaceId}/agent-intake/projects/{projectId}",
  },
  {
    operationId: "updateQuillsAppRegistration",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/app-registrations/{appId}",
  },
  {
    operationId: "updateQuillsAssistantBudget",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/budget",
  },
  {
    operationId: "updateQuillsAssistantChannelMode",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/channels",
  },
  {
    operationId: "updateQuillsAssistantDeclineTopic",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/decline-topics/{topicId}",
  },
  {
    operationId: "updateQuillsAssistantSettings",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/settings",
  },
  {
    operationId: "updateQuillsBoard",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/boards/{boardId}",
  },
  {
    operationId: "updateQuillsBoardSettings",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/boards/{boardId}/settings",
  },
  {
    operationId: "updateQuillsBrand",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/settings/brands/{brandId}",
  },
  {
    operationId: "updateQuillsBrandingSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/branding",
  },
  {
    operationId: "updateQuillsChangelogCategory",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/changelog/categories/{categoryId}",
  },
  {
    operationId: "updateQuillsChangelogEntry",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/changelog/{entryId}",
  },
  {
    operationId: "updateQuillsChangelogSettings",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/changelog/settings",
  },
  {
    operationId: "updateQuillsComment",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/comments/{commentId}",
  },
  {
    operationId: "updateQuillsCompany",
    method: "PUT",
    path: "/api/quills/{workspaceId}/companies/{companyId}",
  },
  {
    operationId: "updateQuillsCompanyAttribute",
    method: "PUT",
    path: "/api/quills/{workspaceId}/company-attributes/{attributeId}",
  },
  {
    operationId: "updateQuillsConnector",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/connectors/{connectorId}",
  },
  {
    operationId: "updateQuillsConversationAttribute",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/conversation-attributes/{attributeId}",
  },
  {
    operationId: "updateQuillsConversationMessage",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/conversation-messages/{messageId}",
  },
  {
    operationId: "updateQuillsConversationTag",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/conversation-tags/{tagId}",
  },
  {
    operationId: "updateQuillsConversationView",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/conversation-views/{viewId}",
  },
  {
    operationId: "updateQuillsCustomerProfile",
    method: "PUT",
    path: "/api/quills-public/{workspace}/user/profile",
  },
  {
    operationId: "updateQuillsDeveloperSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/developer",
  },
  {
    operationId: "updateQuillsFeatureFlagSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/labs",
  },
  {
    operationId: "updateQuillsGuidanceRule",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/guidance-rules/{ruleId}",
  },
  {
    operationId: "updateQuillsHelpCenterArticle",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}",
  },
  {
    operationId: "updateQuillsHelpCenterArticleFreshness",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/help-center/articles/{articleId}/freshness",
  },
  {
    operationId: "updateQuillsHelpCenterCategory",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/help-center/categories/{categoryId}",
  },
  {
    operationId: "updateQuillsHelpCenterLocaleChrome",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/help-center/settings/locales",
  },
  {
    operationId: "updateQuillsHelpCenterSettings",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/help-center/settings",
  },
  {
    operationId: "updateQuillsIntegration",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}",
  },
  {
    operationId: "updateQuillsKnowledgeSuggestion",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/knowledge-suggestions/{suggestionId}",
  },
  {
    operationId: "updateQuillsMacro",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/macros/{macroId}",
  },
  {
    operationId: "updateQuillsMailbox",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/mailboxes/{mailboxId}",
  },
  {
    operationId: "updateQuillsNotificationChannel",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/channels/{channel}",
  },
  {
    operationId: "updateQuillsNotificationPreferences",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/notification-preferences",
  },
  {
    operationId: "updateQuillsPortalAccess",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/portal/access",
  },
  {
    operationId: "updateQuillsPortalSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/portal",
  },
  {
    operationId: "updateQuillsPortalSignIn",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/portal/sign-in",
  },
  {
    operationId: "updateQuillsPost",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/posts/{postId}",
  },
  {
    operationId: "updateQuillsQaScorecard",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/qa/scorecards/{scorecardId}",
  },
  {
    operationId: "updateQuillsReplyFollowUps",
    method: "PUT",
    path: "/api/quills/{workspaceId}/conversations/reply-follow-ups",
  },
  {
    operationId: "updateQuillsRoadmap",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}",
  },
  {
    operationId: "updateQuillsRoadmapColumn",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/roadmaps/{roadmapId}/columns/{columnId}",
  },
  {
    operationId: "updateQuillsSegment",
    method: "PUT",
    path: "/api/quills/{workspaceId}/segments/{segmentId}",
  },
  {
    operationId: "updateQuillsSetupState",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/settings/setup-state",
  },
  {
    operationId: "updateQuillsSkill",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/skills/{skillId}",
  },
  {
    operationId: "updateQuillsSlaPolicy",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/sla-policies/{slaPolicyId}",
  },
  {
    operationId: "updateQuillsSnippet",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/assistant/snippets/{snippetId}",
  },
  {
    operationId: "updateQuillsSpamFilterConfig",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/support/spam-filter",
  },
  {
    operationId: "updateQuillsStatus",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/statuses/{statusId}",
  },
  {
    operationId: "updateQuillsStatusComponent",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/status/components/{componentId}",
  },
  {
    operationId: "updateQuillsStatusGroup",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/status/groups/{groupId}",
  },
  {
    operationId: "updateQuillsStatusIncident",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/status/incidents/{incidentId}",
  },
  {
    operationId: "updateQuillsStatusMappings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/integrations/{integrationId}/status-mappings",
  },
  {
    operationId: "updateQuillsStatusSettings",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/status/settings",
  },
  {
    operationId: "updateQuillsStatusTemplate",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/status/templates/{templateId}",
  },
  {
    operationId: "updateQuillsSupportProduct",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/settings/products/{productId}",
  },
  {
    operationId: "updateQuillsSurvey",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/surveys/{surveyId}",
  },
  {
    operationId: "updateQuillsTag",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/tags/{tagId}",
  },
  {
    operationId: "updateQuillsTeam",
    method: "PUT",
    path: "/api/quills/{workspaceId}/teams/{teamId}",
  },
  {
    operationId: "updateQuillsTeamBinding",
    method: "PUT",
    path: "/api/quills/{workspaceId}/teams/{teamId}/binding",
  },
  {
    operationId: "updateQuillsTicketStatus",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/ticket-statuses/{statusId}",
  },
  {
    operationId: "updateQuillsTicketType",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/ticket-types/{ticketTypeId}",
  },
  {
    operationId: "updateQuillsUser",
    method: "PUT",
    path: "/api/quills/{workspaceId}/users/{principalId}",
  },
  {
    operationId: "updateQuillsUserAttribute",
    method: "PUT",
    path: "/api/quills/{workspaceId}/user-attributes/{attributeId}",
  },
  {
    operationId: "updateQuillsVoiceConfig",
    method: "PUT",
    path: "/api/quills/{workspaceId}/channels/voice/config",
  },
  {
    operationId: "updateQuillsWebhook",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/webhooks/{webhookId}",
  },
  {
    operationId: "updateQuillsWidgetSettings",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/widget",
  },
  {
    operationId: "updateQuillsWorkflow",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/automation/workflows/{workflowId}",
  },
  {
    operationId: "updateQuillsWorkItemLink",
    method: "PATCH",
    path: "/api/quills/{workspaceId}/work-item-links/{linkId}",
  },
  {
    operationId: "uploadQuillsAssistantDocument",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/documents",
  },
  {
    operationId: "uploadQuillsAssistantPdfDocument",
    method: "POST",
    path: "/api/quills/{workspaceId}/assistant/documents/pdf",
  },
  {
    operationId: "upsertQuillsEmailTemplate",
    method: "PUT",
    path: "/api/quills/{workspaceId}/settings/brands/{brandId}/email-templates/{templateKey}",
  },
  {
    operationId: "upsertQuillsMessagingChannel",
    method: "PUT",
    path: "/api/quills/{workspaceId}/channels/messaging/{channel}",
  },
  {
    operationId: "upsertQuillsRetentionPolicy",
    method: "PUT",
    path: "/api/quills/{workspaceId}/privacy/retention-policies",
  },
  {
    operationId: "validateQuillsCsatEmailToken",
    method: "GET",
    path: "/api/quills-public/{workspace}/support/csat-email",
  },
  {
    operationId: "verifyQuillsHelpCenterDomain",
    method: "POST",
    path: "/api/quills/{workspaceId}/operations/domains/help-center/verify",
  },
  {
    operationId: "verifyQuillsPortalDomain",
    method: "POST",
    path: "/api/quills/{workspaceId}/operations/domains/portal/verify",
  },
  {
    operationId: "verifyQuillsWidgetDomain",
    method: "POST",
    path: "/api/quills/{workspaceId}/operations/domains/widget/verify",
  },
  {
    operationId: "verifyQuillsWidgetToken",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/verify-token",
  },
  {
    operationId: "voteQuillsPost",
    method: "PUT",
    path: "/api/quills/{workspaceId}/posts/{postId}/vote",
  },
  {
    operationId: "watchQuillsMyTicket",
    method: "PUT",
    path: "/api/quills-public/{workspace}/support/tickets/{ticketId}/watch",
  },
  {
    operationId: "watchQuillsTicket",
    method: "PUT",
    path: "/api/quills/{workspaceId}/tickets/{ticketId}/watch",
  },
  {
    operationId: "watchQuillsWidgetMyTicket",
    method: "PUT",
    path: "/api/quills-public/{workspace}/widget/tickets/{ticketId}/watch",
  },
  {
    operationId: "wipeQuillsWorkspaceData",
    method: "POST",
    path: "/api/quills/{workspaceId}/operations/wipe",
  },
  {
    operationId: "writeQuillsWidgetMessage",
    method: "POST",
    path: "/api/quills-public/{workspace}/widget/write",
  },
] as const;
