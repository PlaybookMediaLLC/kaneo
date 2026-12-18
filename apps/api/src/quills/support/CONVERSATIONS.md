# P5a support conversations: final route set

Source rows: `docs/quills-port/ledger/phase-P5.md`, teammate audience, conversation capabilities only.
This file applies the merge rule (`detailed-plan.md` §2) and the action mapping (§3). The format
follows `detailed-plan.md` §5.

All paths are under `/quills/{workspaceId}`. Every route below is for teammates and uses
`defineQuillsRoute`. Each route module has a sibling `*.fixture.ts`, so
`framework/contract.test.ts` checks every route. `support/conversations.test.ts` holds the
feature tests (real PostgreSQL, workspaces A and B).

## Boundary map

```
Tables and owning schema:  quills: conversations, conversation_messages, conversation_message_mentions,
                           conversation_message_reactions, conversation_message_flags,
                           conversation_tags, conversation_tag_assignments, conversation_participants,
                           conversation_attribute_definitions, conversation_views,
                           conversation_view_pins, conversation_summaries, principal, user, teams,
                           segments, user_segments, macros and workflows (read only, tag references),
                           boards, board_projects, posts, post_votes, post_comments, post_activity,
                           post_subscriptions, post_external_links, post_statuses.
                           public (read only, through framework/platform-reads.ts): workspace_member,
                           project and project access.
Actor and workspace:       authenticated context (helper). Never a body or query copy.
Permissions:               workspace:read + quills:<action>. No native permissions.
Persisted relationships:   board_projects (a post route sees only boards whose linked projects the
                           caller can open); post_external_links (conversation to post).
Transaction:               one scoped transaction per request. The member roster and hidden projects
                           are read in `load`, after the permission checks, before the transaction.
                           A bulk update is one transaction: any failure rolls back every row.
External effects:          none in a request. Each mutation records one outbox event. No reply mail,
                           channel delivery or realtime publish runs in the request.
Completion checks:         authenticated endpoint, tenant/object access, mutation or batch,
                           read/search/export, native resource link (post routes).
```

Teammate-only data: `conversation_messages.is_internal` marks internal notes and team-only system
notices. Every message response carries `isInternal`. Message lists leave notes out unless
`includeInternal=true`. Later customer routes must filter on `is_internal = false`.
Reactions, flags and mentions live in their own tables and are read only by these routes.

Test customers: a conversation whose visitor has `test_owner_principal_id` set is a test conversation.
Lists, counts, inbox counts, segment counts, tag counts and attribute value counts leave it out.

Visibility: `quills:read` sees every conversation of the workspace (D2: Kaneo has no
`conversation.view` vs `view_all` split).

## Conversations

| operationId | Route | Action | Tables | Event | Tests |
|---|---|---|---|---|---|
| `listQuillsConversations` | `GET /conversations` (status, priority, assignee `mine`/`unassigned`/principal, teamId, visitorPrincipalId, channel, source, waitingOnly, unreadOnly, tagId, view `all`/`mentions`/`spam`/`created_by_me`/`archived`, search, sort, cursor; `limit` ≤ 100; an archived conversation lists only in `archived`) | read | `conversations`, `principal`, `user`, `conversation_messages`, `conversation_tag_assignments`, `conversation_tags`, `conversation_message_mentions` | - | contract, read-leak, page-bounds |
| `getQuillsConversation` | `GET /conversations/{conversationId}` (with `summary` and `summaryUpdatedAt`) | read | `conversations`, `conversation_summaries`, tags | - | contract |
| `exportQuillsConversationTranscript` | `GET /conversations/{conversationId}/transcript` | read | `conversations`, `conversation_messages`, `principal` | - | contract |
| `listQuillsConversationFiles` | `GET /conversations/{conversationId}/files` | read | `conversation_messages` | - | contract |

Merged: 6. `listQuillsConversationsIndex` (v1, shape) + `listQuillsConversations` +
`listQuillsConversationsForUser` (the `visitorPrincipalId` filter); `getQuillsConversations` (v1) +
`getQuillsConversation`; `exportQuillsConversationTranscript`; `listQuillsConversationFiles`
(conversation target; the ticket target belongs to the tickets slice).

## Messages

| operationId | Route | Action | Tables | Event | Tests |
|---|---|---|---|---|---|
| `listQuillsConversationMessages` | `GET /conversations/{conversationId}/messages` (`includeInternal`, `before`; `limit` ≤ 100) | read | `conversation_messages`, reactions, flags, `principal` | - | contract, read-leak |
| `replyQuillsConversation` | `POST /conversations/{conversationId}/reply` (`attachmentIds` ≤ 10: the caller's unattached teammate uploads) | update | `conversation_messages`, `conversations`, `files` | `message.created` | contract, rollback |
| `addQuillsConversationNote` | `POST /conversations/{conversationId}/note` (`mentionPrincipalIds` ≤ 20, current members; `attachmentIds` as for a reply) | create | `conversation_messages`, `conversation_message_mentions`, `conversations`, `files` | `message.note_created` | contract, rollback |
| `updateQuillsConversationMessage` | `PATCH /conversation-messages/{messageId}` (the caller's own agent message) | update | `conversation_messages`, `conversations` | `message.updated`, `message.note_updated` | contract, rollback |
| `deleteQuillsConversationMessage` | `DELETE /conversation-messages/{messageId}` (soft delete) | delete | `conversation_messages` | `message.deleted`, `message.note_deleted` | contract, rollback |
| `setQuillsMessageReaction`, `removeQuillsMessageReaction` | `PUT` and `DELETE /conversation-messages/{messageId}/reactions?emoji=` | update | `conversation_message_reactions` | `message.reacted`, `message.unreacted` | contract, rollback |
| `setQuillsMessageFlag`, `removeQuillsMessageFlag` | `PUT` and `DELETE /conversation-messages/{messageId}/flag` | update | `conversation_message_flags` | none (a personal marker) | contract, rollback |
| `listQuillsFlaggedMessages` | `GET /conversation-messages/flagged` (`limit` ≤ 100) | read | flags, `conversation_messages` | - | contract |
| `markQuillsConversationRead` | `POST /conversations/{conversationId}/read` | update | `conversations` | `conversation.read` | contract, rollback |
| `markQuillsConversationUnreadFromMessage` | `POST /conversations/{conversationId}/unread` | update | `conversations`, `conversation_messages` | `conversation.read` | contract, rollback |

Merged: 16. `listQuillsConversationsMessages` (v1); `createQuillsConversationsReply` (v1) +
`sendQuillsAgentMessage`; `createQuillsConversationsNote` (v1) + `addQuillsConversationNote`;
`editQuillsConversationMessage` and `deleteQuillsConversationMessage` (teammate branch only; their
customer branch waits for the audience framework); `addQuillsMessageReaction`,
`removeQuillsMessageReaction`, `setQuillsMessageFlag` (split into set and clear),
`listQuillsFlaggedMessages`; `createQuillsConversationsRead` (v1);
`markQuillsConversationUnreadFromMessage`. The teammate branch of `listQuillsConversationMessages`
(portal audience) is served by the list route; its visitor branch stays with the audience wave.
Reply and note take plain text (≤ 10000). Rich content and attachments are not accepted in this slice.

## Conversation state

The authenticated workspace actor needs `update` and write access to the locked
`quills.conversations` row. Private threads require ownership or a direct or team
share with `can_reply`. The state routes check this in the scoped transaction
before changing state, notices or the audit and job outbox. Timed snooze uses an
absolute wake instant. The existing Snoozed filter shows these threads separately
and All shows them alongside active threads. Open excludes them until a customer
reply, manual wake or the scheduled sweep.

| operationId | Route | Action | Tables | Event | Tests |
|---|---|---|---|---|---|
| `setQuillsConversationStatus` | `POST /conversations/{conversationId}/status` (close checks required attributes: 409) | update | `conversations`, `conversation_messages`, attribute definitions | `conversation.status_changed` | contract, rollback |
| `snoozeQuillsConversation` | `POST /conversations/{conversationId}/snooze` | update | same | `conversation.status_changed` | contract, rollback |
| `endQuillsConversation` | `POST /conversations/{conversationId}/end` (reason, note ≤ 2000; close checks required attributes unless the reason is spam: 409) | update | same | `conversation.status_changed` | contract, rollback |
| `restoreQuillsConversationFromSpam` | `POST /conversations/{conversationId}/restore-spam` (409 unless spam) | update | same | `conversation.status_changed` | contract, rollback |
| `archiveQuillsConversation` | `POST /conversations/{conversationId}/archive` (the status stays; a new customer message unarchives) | update | `conversations` | `conversation.updated` | contract, rollback |
| `unarchiveQuillsConversation` | `POST /conversations/{conversationId}/unarchive` | update | `conversations` | `conversation.updated` | contract, rollback |
| `setQuillsConversationPriority` | `POST /conversations/{conversationId}/priority` | update | same | `conversation.priority_changed` | contract, rollback |
| `assignQuillsConversation` | `POST /conversations/{conversationId}/assign` (`assigneePrincipalId`: a current member, `me` or null) | update | `conversations`, `principal`, `conversation_messages`; reads `workspace_member` | `conversation.assigned` | contract, rollback |
| `assignQuillsConversationTeam` | `PUT /conversations/{conversationId}/team` | update | `conversations`, `teams`, `conversation_messages` | `conversation.assigned` | contract, rollback |
| `captureQuillsVisitorContactEmail` | `PUT /conversations/{conversationId}/contact-email` | update | `conversations`, `principal` | `conversation.updated` | contract, rollback |
| `setQuillsInboxTranslationEnabled` | `PUT /conversations/{conversationId}/translation` | update | `conversations` | `conversation.updated` | contract, rollback |
| `dismissQuillsInboxTranslationSuggestion` | `POST /conversations/{conversationId}/translation/dismiss` | update | `conversations` | `conversation.updated` | contract, rollback |
| `setQuillsAgentAvailability` | `PUT /support/availability` (the caller's own) | update | `principal` | `agent.availability_changed` | contract, rollback |

Merged: 15. `createQuillsConversationsStatus` (v1) + `setQuillsConversationStatus`;
`snoozeQuillsConversation`; `endQuillsConversation`; `restoreQuillsConversationFromSpam`;
`createQuillsConversationsPriority` (v1) + `setQuillsConversationPriority`;
`createQuillsConversationsAssign` (v1) + `assignQuillsConversation`; `assignQuillsConversationTeam`;
`captureQuillsVisitorContactEmail`; the two translation toggles; `setQuillsAgentAvailability`.
Every state route returns the conversation with `changed`; a no-op records no event. A conversation
that leaves `closed` (status, snooze, reply, bulk reopen or snooze) loses its end reason, end note and
spam marker, so a reopened spam-ended thread is back in the lists and counts.

Differences from the source, on purpose:

- `/end` with a reason other than spam checks required attributes, like `/status` and the bulk close.
  The source checks only `/status` and the bulk close.
- Reopening clears the end reason. In the source a reopened spam-ended thread stays hidden from every
  list.
- Deleting (or editing) the latest customer-visible message moves the list preview to the latest one
  left. In the source the deleted text stays in the preview.
- A required-attribute close also applies to API-key callers: Kaneo serves session and API key through
  one route.
- `POST /conversations/{conversationId}/posts` records `post.created` or `post.voted` with
  `messageId` in the payload (one event per request). A reply delivery handler must read that
  `messageId` as well as `message.created`.

## Bulk

| operationId | Route | Action | Tables | Event | Tests |
|---|---|---|---|---|---|
| `bulkQuillsUpdateConversations` | `POST /conversations/bulk` (≤ 100 IDs; assign, assign_team, priority, snooze, tag, close, reopen, restore_spam) | update | as the single routes | `conversation.bulk_updated` | contract, rollback, batch |
| `bulkQuillsDeleteConversations` | `POST /conversations/bulk-delete` (≤ 100 spam-ended IDs, hard delete) | delete and manage_settings | `conversations` and its cascades | `conversation.deleted` | contract, rollback, batch |

The default batch is atomic. The optional `allowPartial` mode reports missing required close attributes or invalid spam restores in `failures`. Unchanged rows are successful. Every ID must pass workspace, visibility and write checks before any mutation. Missing targets, denied access and unexpected failures roll back all writes and notices. Permanent deletion always stays atomic.

## Test conversations (RFC 0001, lane M1)

`test-conversations.ts`.

```
Tables and owning schema:  quills: conversations and their cascades (messages, tags, participants,
                           summaries), principal (read), ticket_conversations (read), tickets
                           (the pair tickets of the deleted threads). public: none.
Actor and workspace:       authenticated context (helper).
Permissions:               workspace:read + quills:delete. No native permissions.
Persisted relationships:   principal.test_owner_principal_id marks a test customer;
                           ticket_conversations finds the pair ticket of a thread.
Transaction:               one scoped transaction: the pair tickets, the conversations and the
                           outbox event commit together or not at all.
External effects:          none. Attachment cleanup is queued by the storage triggers.
Completion checks:         authenticated endpoint, tenant/object access, mutation or batch.
```

| operationId | Route | Action | Tables | Event | Tests |
|---|---|---|---|---|---|
| `deleteQuillsTestConversations` | `DELETE /test-conversations` | delete | `conversations`, `principal`, `ticket_conversations`, `tickets` | `conversation.test_deleted` (entity `workspace`, `count`) when one or more were deleted | contract, rollback, `test-conversations.test.ts` |

Merged: `test-customer.ts#deleteTestConversationsFn`.

- Only a conversation whose visitor is a test customer is deleted. Workspace row security keeps
  the delete in the caller's workspace.
- The pair ticket of a deleted thread goes with it when a test customer requested it, as in the
  source. Another ticket of a test customer stays.
- Differences from the source: the route is `DELETE` (the source is a server function), and it
  records an outbox event so caches refresh. Every teammate sees every conversation (D2), so
  every test customer's threads go, not only the caller's.

## Tags

| operationId | Route | Action | Tables | Event |
|---|---|---|---|---|
| `listQuillsConversationTags` | `GET /conversation-tags` (`counts=true`: open real conversations) | read | `conversation_tags`, assignments, `conversations` | - |
| `listQuillsConversationTagUsage` | `GET /conversation-tags/usage` (archived included, total use) | manage_settings | same | - |
| `createQuillsConversationTag` | `POST /conversation-tags` (find or create by name) | manage_settings | `conversation_tags` | `conversation_tag.created` |
| `updateQuillsConversationTag` | `PATCH /conversation-tags/{tagId}` | manage_settings | `conversation_tags` | `conversation_tag.updated` |
| `archiveQuillsConversationTag` | `DELETE /conversation-tags/{tagId}` (409 while a live workflow or macro uses it) | manage_settings | `conversation_tags`; reads `workflows`, `macros` | `conversation_tag.archived` |
| `restoreQuillsConversationTag` | `POST /conversation-tags/{tagId}/restore` | manage_settings | `conversation_tags` | `conversation_tag.restored` |
| `deleteQuillsConversationTag` | `DELETE /conversation-tags/{tagId}/permanent` (archived only) | manage_settings | `conversation_tags`, assignments | `conversation_tag.deleted` |
| `addQuillsConversationTag` | `POST /conversations/{conversationId}/tags` (a live tag) | update | assignments | `conversation.tags_changed` |
| `removeQuillsConversationTag` | `DELETE /conversations/{conversationId}/tags/{tagId}` | update | assignments | `conversation.tags_changed` |

Merged: 12. `fetchQuillsConversationTags` + `fetchQuillsConversationTagsWithCounts`;
`listQuillsConversationTagsForSettings` (own route: it needs the settings action);
`createQuillsConversationTag`; `updateQuillsConversationTag`; `deleteQuillsConversationTag` (archive);
`restoreQuillsConversationTag`; `hardQuillsDeleteConversationTag`; `createQuillsConversationsTags` (v1)
+ `addQuillsConversationTag`; `deleteQuillsConversationsTags` (v1) + `removeQuillsConversationTag`.
The inline "add by name" of `addQuillsConversationTag` mints taxonomy, so it needs the settings action:
call `POST /conversation-tags`, then attach.

## Attributes

| operationId | Route | Action | Tables | Event |
|---|---|---|---|---|
| `listQuillsConversationAttributes` | `GET /conversation-attributes` (`includeArchived`) | read | definitions | - |
| `createQuillsConversationAttribute` | `POST /conversation-attributes` | manage_settings | definitions | `conversation_attribute.created` |
| `updateQuillsConversationAttribute` | `PATCH /conversation-attributes/{attributeId}` (key and type stay fixed; options rename or append) | manage_settings | definitions | `conversation_attribute.updated` |
| `archiveQuillsConversationAttribute`, `restoreQuillsConversationAttribute` | `POST .../{attributeId}/archive`, `POST .../{attributeId}/restore` | manage_settings | definitions | `conversation_attribute.archived`, `.restored` |
| `attributeQuillsValueCounts` | `GET /conversation-attributes/{attributeId}/value-counts` (select only) | read | definitions, `conversations` | - |
| `setQuillsConversationAttributeValue` | `PUT /conversations/{conversationId}/attributes/{key}` | update | `conversations`, definitions | `conversation.attribute_changed` |

Merged: 7. The ticket target of `setQuillsConversationAttributeValue` belongs to the tickets slice.

## Participants, views, inbox, posts

| operationId | Route | Action | Tables | Event |
|---|---|---|---|---|
| `listQuillsConversationParticipants` | `GET /conversations/{conversationId}/participants` | read | `conversation_participants`, `principal`, `user` | - |
| `addQuillsConversationParticipant` | `POST /conversations/{conversationId}/participants` (an existing customer by `principalId` or `email`) | update | `conversation_participants`, `conversation_messages` | `conversation.participant_added` |
| `removeQuillsConversationParticipant` | `DELETE /conversations/{conversationId}/participants/{principalId}` | update | same | `conversation.participant_removed` |
| `listQuillsConversationViews` | `GET /conversation-views` (shared and own private, pinned first with caller-visible inbox counts) | read | `conversation_views`, pins, visible conversations | - |
| `createQuillsConversationView` | `POST /conversation-views` (≤ 15 rules; tag, team and assignee IDs checked; `waiting`, `unread` and `archived` take `true`) | create | `conversation_views` | `conversation_view.created` |
| `updateQuillsConversationView` | `PATCH /conversation-views/{viewId}` | update | `conversation_views` | `conversation_view.updated` |
| `deleteQuillsConversationView` | `DELETE /conversation-views/{viewId}` (soft delete, drops pins) | delete | views, pins | `conversation_view.deleted` |
| `pinQuillsConversationView`, `unpinQuillsConversationView` | `PUT` and `DELETE /conversation-views/{viewId}/pin` | update | pins | none (a personal marker) |
| `listQuillsInboxItems` | `GET /inbox` (facet `open`/`waiting`/`closed`/`all`, `kind`, the list filters, sorts `recent`/`oldest`/`created`/`priority`, opaque `cursor`; `limit` ≤ 100) | read | as the list, `tickets` | - |
| `fetchQuillsInboxCounts` | `GET /inbox/counts` (mine, unassigned: open real conversations; open tickets by type, a pair once; test conversations) | read | `conversations`, `tickets`, `ticket_conversations` | - |
| `fetchQuillsInboxSegmentsWithCounts` | `GET /inbox/segments` | read | `segments`, `user_segments`, `conversations` | - |
| `createQuillsPostFromConversation` | `POST /conversations/{conversationId}/posts` (new post by the visitor, or the visitor's vote on `asUpvoteOfPostId`) | create | `posts`, `post_votes`, `post_subscriptions`, `post_activity`, `post_comments`, `post_external_links`, `conversation_messages`, `conversations` | `post.created` or `post.voted` |
| `shareQuillsPost` | `POST /conversations/{conversationId}/share-post` | update | `conversation_messages`, `conversations`, `posts` | `message.created` |
| `getQuillsLinkedPostsForConversation` | `GET /conversations/{conversationId}/posts` | read | `post_external_links`, `posts`, `boards` | - |
| `unlinkQuillsPostFromConversation` | `DELETE /conversations/{conversationId}/posts/{postId}` (idempotent; the post, the visitor's vote and the shared message stay) | update | `post_external_links` | `conversation.post_unlinked` when changed |
| `getQuillsLinkedConversationsForPost` | `GET /posts/{postId}/conversations` | read | `post_external_links`, `conversations` | - |
| `getQuillsConversationTicketLink` | `GET /conversations/{conversationId}/ticket` (the paired customer ticket or null; RFC 0004 lane C) | read | `conversations`, `ticket_conversations`, `tickets`, `ticket_statuses` | - |

Merged: 19. The inbox is the source's unified inbox: the conversation branch and the ticket branch
(`support/ticket-list.ts`, shared with `listQuillsTickets`), each paged by its own keyset cursor and
merged in order; the opaque cursor carries both. A customer ticket with a linked conversation lists as
that conversation, and test customers' tickets stay out, as their conversations do. `waiting` maps to
the ticket category `pending`. A conversation-only filter (visitor, tag, channel, source, waitingOnly,
a view) lists conversations only. Items are one closed object (`kind`, then `conversation` or `ticket`),
because the contract's strict-response check reads no unions. The `waiting` sort is not offered: tickets
have no wait clock. Post routes use `feedback/visibility.ts`: a board linked to projects the caller
cannot open hides its posts.

## Assistant surface and outbound start (RFC 0001, lane G2)

Module: `support/conversation-assistant.ts`. Feature tests: `support/conversation-assistant.test.ts`.

```
Tables and owning schema:  quills: conversations, conversation_messages, principal, user,
                           assistant_involvements (read), posts and boards (read, for cited posts),
                           events, audit_log, job_queue. public (read only, through
                           framework/platform-reads.ts): project access (`loadProjects`).
Actor and workspace:       authenticated context (helper). The target customer comes from the body
                           and is checked against this workspace (`loadCustomer`: `isCustomer` and
                           row security).
Permissions:               workspace:read + quills:read (counts, activity); quills:update (start, the
                           source's CONVERSATION_REPLY). No native permissions.
Persisted relationships:   assistant_involvements.conversation_id; board_projects for a cited post.
Transaction:               one scoped transaction per request. The start writes the conversation, the
                           first message and two outbox events together; any failure rolls all back.
External effects:          none in a request. The conversation is an email conversation, so its
                           `message.created` makes the existing reply delivery mail the first message
                           (jobs/handlers/support-mail.ts, one send per event through the ledger).
Completion checks:         authenticated endpoint, tenant/object access, mutation, read/search/export.
```

Visibility: the counts use the inbox list's rule before they count: real conversations (no test
customer) that are not spam, in the caller's workspace. The activity of one conversation follows
`getQuillsConversation`: any conversation of the workspace, 404 otherwise. A cited post shows only
when it is on a board that the caller can see (`feedback/visibility.ts`).

| operationId | Route | Action | Tables | Event |
|---|---|---|---|---|
| `startQuillsAgentConversation` | `POST /conversations` (`targetPrincipalId`: an identified customer with a mail address; plain text ≤ 10000) | update | `conversations`, `conversation_messages`, `principal`, `user` | `conversation.agent_started` and `message.created` |
| `fetchQuillsAssistantInboxCounts` | `GET /inbox/assistant-counts` (resolved, escalated, pending) | read | `assistant_involvements`, `conversations`, `principal` | - |
| `getQuillsConversationAssistantActivity` | `GET /conversations/{conversationId}/assistant-activity` | read | `assistant_involvements`, `conversations`, `posts`, `boards` | - |

Differences from the source, on purpose:

- The start takes plain text only, like the reply. It accepts no rich document and no attachments.
- The start refuses a lead (409), a customer with no real mail address (409) and a blocked customer
  (409). The source refuses the first two; a blocked customer would get no mail here, so the start
  fails instead of reporting a delivery that cannot happen.
- A teammate, a test customer or a customer of another workspace is "Person not found" (404). The
  source answers a teammate with a validation error and accepts a test customer.
- The start opens an email conversation, not a messenger one. Kaneo's inbound mail threads only into
  email conversations, and only those mail later replies. The source opens a messenger thread and
  promotes it to email when the customer replies by mail. The first mail therefore uses the reply
  template of an email conversation, not the source's "sent you a message" card.
- The start does not check the `supportInbox` flag. No Kaneo teammate route checks a product flag.
- The start records `conversation.agent_started` (no handler; audit and webhooks) and `message.created`
  (the mail and the customer's live channel), not `conversation.created`. It sends no SLA or workflow
  trigger of its own.
- The counts count distinct conversations, as the list would show them. The source counts involvement
  rows and also counts spam conversations.
- The activity leaves out a cited post on a board that the caller cannot see and a malformed stored
  source, and then returns at most 50 sources. The source returns every stored source.
- Nothing in Kaneo writes `assistant_involvements` yet (the customer agent is not ported). The counts
  and the activity read imported rows and rows that a later agent writes.

## Event catalogue additions

Types: `conversation.status_changed`, `conversation.assigned`, `conversation.priority_changed`,
`conversation.attribute_changed`, `conversation.tags_changed`, `conversation.read`,
`conversation.updated`, `conversation.participant_added`, `conversation.participant_removed`,
`conversation.bulk_updated`, `conversation.deleted`, `message.created`, `message.note_created`,
`message.updated`, `message.note_updated`, `message.deleted`, `message.note_deleted`,
`message.reacted`, `message.unreacted`, `conversation_tag.created`, `conversation_tag.updated`,
`conversation_tag.archived`, `conversation_tag.restored`, `conversation_tag.deleted`,
`conversation_attribute.created`, `conversation_attribute.updated`, `conversation_attribute.archived`,
`conversation_attribute.restored`, `conversation_view.created`, `conversation_view.updated`,
`conversation_view.deleted`, `agent.availability_changed`.
Entities: `conversation`, `conversation_message`, `conversation_tag`, `conversation_attribute`,
`conversation_view`. Payloads carry IDs and enum values only, never message text.

## RFC 0001 lane S1: support extras

Source rows: `embeds.ts#getEmbedPreviewFn`, `link-preview.ts#unfurlLinkFn`, `read-batch.ts#readTogetherFn`,
`settings.ts#getEmailChannelStatusFn`, `support-reporting.ts#attributeBreakdownFn` and
`conversation.ts#getConversationPresenceFn` (RFC 0001, lane S1, decision D8).

### Boundary map

```
Tables and owning schema:  quills: kv_store (presence heartbeats; written by the heartbeat only),
                           principal (chat availability, read), settings (office hours, portal,
                           widget and changelog switches, read), conversations (attribute
                           breakdown, read), boards, board_projects, posts, post_statuses,
                           changelog_entries, changelog_entry_categories, changelog_categories,
                           kb_articles, kb_article_translations, kb_categories, segments,
                           user_segments, tickets, ticket_statuses, ticket_conversations
                           (embed preview, read).
                           public: none. No route reads a platform table.
Actor and workspace:       teammate routes: authenticated context (helper). Portal: the Kaneo session,
                           optional. Widget: the widget session Bearer. Never a body or query copy.
Permissions:               heartbeat quills:update; attribute breakdown quills:read; email channel
                           status quills:manage_settings. Portal and widget routes: none of Kaneo's;
                           the portal switch and private-portal gate, the widget switch, and the
                           customer visibility rule of each record kind.
Persisted relationships:   embed preview: posts.board_id with the board's view tier, and no
                           board_projects row (a board linked to a project never shows to a
                           customer); changelog and article segment gates; tickets.requester_principal_id
                           (a customer sees only an own customer ticket). Presence: the heartbeat
                           key names the caller's own principal.
Transaction:               one scoped transaction per request. The heartbeat upsert is the only write.
External effects:          none. The email channel status reads process configuration, never a
                           credential. The link preview below is the only outbound request.
Completion checks:         authenticated endpoint, tenant/object access, read (aggregate and
                           customer visibility), mutation (heartbeat, no event: expiring marker).
```

Boundary map of the two entry points that the coordinator unblocked (link unfurl and read batch):

```
Tables and owning schema:  unfurl: settings (portal and widget switches, read); no write, no cache.
                           read batch: the tables of each read it runs, through that read's own handler.
                           public: none.
Actor and workspace:       teammate: authenticated context. Portal: the Kaneo session. Widget: the widget
                           session Bearer. Never a body or query copy. A batch element never names a
                           workspace: it runs in the batch request's workspace and transaction.
Permissions:               unfurl: quills:read (teammate); portal and widget: the portal gate and support
                           switch, or the widget and messenger switches. Read batch: quills:read for the
                           batch, then each element's own action, against the caller's role within the
                           API-key scope (callerActions).
Persisted relationships:   none for unfurl. A batch element runs its route's handler, so its object
                           checks are the route's own. Routes with path IDs, native permissions, a
                           project resolver, load, after, prepare, alsoRequires or callerActions are
                           not batchable.
Transaction:               unfurl: prepare runs the permission checks (and the customer gates) in one
                           scoped transaction, call fetches with no transaction open, the handler
                           answers in a second one. Read batch: one scoped transaction; each element
                           in its own savepoint.
External effects:          unfurl: one GET to the URL through support/link-fetch.ts, the module that
                           route modules may import for import/guarded-fetch: every hop and the
                           socket's DNS answer are checked, at most 3 redirects, a 5-second deadline
                           that also covers DNS, 512 KB, at most 2 previews at once. Read batch: none.
Completion checks:         authenticated endpoint, tenant/object access, read, outbound request (SSRF).
```

### Routes

| operationId | Route | Audience | Action | Tables | Event | Tests |
|---|---|---|---|---|---|---|
| `sendQuillsAgentHeartbeat` | `PUT /quills/{workspaceId}/support/presence` | teammate | update | `kv_store` | none: expiring marker (90 s) | contract, `presence.test.ts` |
| `getQuillsConversationPresence` | `GET /quills-public/{workspace}/support/presence` (sign-in optional) | portal | read | `kv_store`, `principal`, `settings` | - | contract, portal off, `presence.test.ts` |
| `getQuillsWidgetPresence` (changed) | `GET /quills-public/{workspace}/widget/presence` | public | read | as above | - | contract, `presence.test.ts` |
| `getQuillsEmbedPreview` | `GET /quills-public/{workspace}/portal/embed-preview?kind&id` (sign-in optional) | portal | read | see the boundary map | - | contract, portal off, `embeds.test.ts` |
| `getQuillsWidgetEmbedPreview` | `GET /quills-public/{workspace}/widget/embed-preview?kind&id` | widget | read | see the boundary map | - | contract, `embeds.test.ts` |
| `getQuillsEmailChannelStatus` | `GET /quills/{workspaceId}/support/email-channel/status` | teammate | manage_settings | none (process configuration) | - | contract, `support-settings.test.ts` |
| `attributeQuillsBreakdown` | `GET /quills/{workspaceId}/support/reporting/attribute-breakdown?key&from&to` (at most 400 days) | teammate | read | `conversations`, `principal` | - | contract, `support-reporting.test.ts` |
| `unfurlQuillsLink` | `GET /quills/{workspaceId}/support/link-preview?url` | teammate | read | none | - | contract, `link-preview.test.ts` |
| `unfurlQuillsPortalLink` | `GET /quills-public/{workspace}/support/link-preview?url` (30 a minute for each client address) | portal | read | `settings` | - | contract, portal off, `link-preview.test.ts` |
| `unfurlQuillsWidgetLink` | `GET /quills-public/{workspace}/widget/link-preview?url` (30 a minute for each client address) | widget | read | `settings` | - | contract, `link-preview.test.ts` |
| `readQuillsTogether` | `POST /quills/{workspaceId}/read-batch` (at most 20 reads) | teammate | read, then each read's own action | each read's own tables | none: read only | contract, `read-batch.test.ts` |

Merged: `getConversationPresenceFn` (the widget twin `widgetGetConversationPresenceFn` was already
`getQuillsWidgetPresence`, which now reports `agentsOnline`), `getEmbedPreviewFn` (one route for each
customer audience), `getEmailChannelStatusFn`, `attributeBreakdownFn`, `unfurlLinkFn` (one route
for each audience), `readTogetherFn`.

- Link preview: route modules reach `import/guarded-fetch.ts` only through `support/link-fetch.ts`.
  `framework/boundaries.test.ts` allows route modules to import it, and `link-preview.test.ts` pins
  its imports to the guard and `utils/assert-public-destination.ts`. The page is fetched in `call`,
  with no transaction open. The guard refuses a private, loopback, link-local or metadata address and
  a redirect to one, at every hop and at the socket's DNS answer. The instance switch
  `KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS` lifts that refusal for the teammate route only, as for
  imports and webhooks; the portal and widget routes answer null while it is on, so a customer never
  reaches the private network. The 5-second deadline also covers the guard's DNS lookups, which take
  no abort signal, and at most 2 previews run at once in the process: a slot frees only when its work
  ends, so stuck lookups cannot fill the libuv thread pool. The body is decoded in the charset that
  the content type names. The parser reads at most 200 KB of the head in linear time: each search
  starts where the last one stopped, a tag with no closing bracket ends the scan, and attributes are
  read in one pass.
- Read batch: `framework/read-batch.ts#runRead` runs each element as its route runs it. The batch
  route declares `callerActions`, so the element's action is checked against the caller's role
  within the API-key scope, as `requireWorkspacePermission` checks one action. Each result has the
  status that the route itself gives this caller. A read whose checks do not all run inside its
  handler and withQuillsRequest is not batchable (404), and neither is a read with `alsoRequires` or
  `callerActions`: its route checks the actions together in one role. An API key spends one request
  of its rate limit and quota on the whole batch (the platform counts requests); charging each read
  needs a hook in `utils/api-key-usage.ts`.

- Presence: the heartbeat writes `support:presence:{principalId}` with a 90-second expiry, one row for
  each teammate. `agentsOnline` is true while one live row names a teammate whose chat availability is
  `online`. A heartbeat in workspace B never counts in A (RLS on `kv_store`). The widget polls the
  read, so it uses two index reads: the teammates by `(workspace_id, kaneo_user_id)`, then their
  exact keys by the `kv_store` primary key. A `LIKE` on the key prefix cannot use that index under
  the database's default collation, and it would read every widget session.
- Embed preview: `kind` is `post`, `changelog`, `article` or `ticket`; `id` is the record ID, or the
  article slug as in the source. The portal and widget switches and the private-portal gate answer
  404 or 403 first, as on every customer route. Then each kind applies its own customer rule:
  `portal/feedback/viewer.ts#postVisible` (board view tier, no project link, published or own
  pending, no test customer), `portal/feedback/changelog.ts#entryVisible`,
  `content/public/help-center/visibility.ts#visibleArticles` and the requester rule of
  `customer/tickets.ts`. A miss of any kind, a closed help center and a closed tickets surface answer
  `{ unavailable: true }`. The answer is one closed object with one card set, because the contract's
  strict-response check reads no unions. Card URLs use `portal/feedback/feeds.ts#portalUrl`.
- Email channel status: `provider`, `fromAddress` (`EMAIL_FROM`), `inboundConfigured` (the inbound
  route's own switch, `framework/signed.ts#resendInbound`) and `inboundDomain`. No credential, key or
  secret is read into the answer. A route module may not import `@kaneo/email`, so `outboundProvider`
  repeats the provider rules; `support-settings.test.ts` compares it with
  `@kaneo/email/quills/provider#resolveEmailProvider` for every combination of the variables.
- Attribute breakdown: the window, the workspace (RLS) and the test-customer rule
  (`conversation-model.ts#notTestConversation`) filter the rows before the counts. A value inside a
  `{ v, src }` envelope and a bare imported value count the same.

### Differences from the source

- Presence: `agentsOnline` stays a boolean, as in the source and in the existing widget answer. The
  heartbeat comes from an HTTP route, not from a live SSE stream, so an agent who closes the inbox
  shows online for up to 90 seconds. The source drops a stream at once on disconnect. There is no
  sign-off route; add one if the inbox needs an immediate offline.
- Presence: the portal route is closed while the portal or its support switch is off (404). The
  source answers every caller.
- Embed preview: a closed portal or widget is 404 and a denied private portal is 403, as on the
  customer feedback routes. The source answers `{ unavailable: true }` for both. On a private portal
  this also refuses an anonymous widget visitor's own ticket card (403), which the widget ticket
  routes still show: stricter, not a leak.
- Embed preview: no teammate route. A teammate reads posts, entries, articles and tickets through
  the teammate routes; on a customer route a teammate is a customer (the contract checks it).
- Embed preview: the post card has no tags, author or avatar, and the ticket card has the public
  stage label but no status color or priority. The excerpt is 140 characters, not 160.
- Email channel status: `customDomains` is left out. Kaneo records a custom sending domain but never
  verifies it with a provider (`TICKETS.md`), so the source's answer would always be "unavailable".
  `provider` is null when more than one provider is configured; the source throws.
- Link preview: no image and no favicon. The source copies them into its object storage; Kaneo would
  need the storage lifecycle for that, and a remote image URL would send the viewer to the site.
- Link preview: no cache. The contract forbids a read to write rows. The portal and widget routes
  have a rate limit for each client address, and the process runs at most 2 previews at once; the
  source also limits each principal. A customer route never previews a private address, whatever
  the instance switch says.
- Link preview: a URL of this instance is unfurled like any other page; the source leaves it to the
  embed preview. No `supportInbox` flag: the portal support switch and the widget messenger tab
  gate the customer routes.
- Read batch: elements are named by operationId with string query values, not by the source's
  client query keys, and a repeated query key is not supported. Each element answers its status
  and its JSON as text (the source answers only ok or not ok). Elements run one at a time in one
  transaction, at most 20 (the source runs 32 in parallel). An unexpected server error fails the
  batch; the source hides it as "not read".
- Attribute breakdown: SQL counts instead of reading every row into memory, at most 100 values with
  `truncated`, and a key that matches the attribute key pattern (`^[a-z0-9_.-]+$`, at most 64).
  A conversation counts once for a value that its multi-select repeats. A conversation with no
  counted value (`null`, `""`, `[]`, or an array of only those) is unset, so `unset` and the values
  cover every conversation of the window. The source counts `[null]` as the value "null".

### Edits outside the lane's own files

- `quills/index.ts`: mounts `support/presence.ts`, `support/link-preview.ts` and
  `support/read-batch.ts` (one line and an import each).
- `framework/read-batch.ts` (new, coordinator ruling): `runRead` and `batchable`. No other framework
  file changes.
- `framework/boundaries.test.ts` (coordinator ruling): two allowlist entries, `support/link-fetch`
  and `framework/read-batch`, each in its own commit.
- `support/index.fixture.ts`: exports the read batch fixture.
- `widget/support/presence.ts`: reads `agentsOnline` and the office hours from `support/presence.ts`.
  `withinOfficeHours` moved there unchanged.
- `widget/support/index.ts`, `support/customer/portal.ts`: mount the embed, presence and link
  preview routes.
- `support/customer/index.fixture.ts`: the embed fixtures and the presence and link preview
  fixture exports, so the contract suite and the portal-off test find them.
- `support/customer/customer.test.ts`: imports `withinOfficeHours` from its new module.
- `support/customer/tickets.ts`: exports `mine`, the requester rule, so the ticket card reuses it.
- `support/customer/ROUTES.md`, `support/TICKETS.md`: rows that pointed at these entry points.

## Not ported in this slice

| Source capability | State | Reason |
|---|---|---|
| `translateQuillsConversationMessages` | deferred (P8) | Needs the AI provider. The toggles are ported. |
| `draftQuillsAttributeDescriptions`, `previewQuillsAttributeDetection` | deferred (P8) | AI authoring. |
| `fetchQuillsCustomerContext` | deferred (P7) | Calls connected integrations. |
| `unfurlQuillsLink`, `readQuillsTogether`, `getQuillsEmbedPreview` | built | See "RFC 0001 lane S1" above. |
| `getQuillsConversationTicketLink` | built | See "Participants, views, inbox, posts" above (RFC 0004 lane C). |
| `supportQuillsReporting` | in `TICKETS.md` | Support reporting, not conversations. `attributeQuillsBreakdown` is built in lane S1 above. |
| `sendQuillsConversationTyping` | in `customer/ROUTES.md` | Typing markers. `getQuillsConversationPresence` is built in lane S1 above. |
| `captureQuillsVisitorContactEmail` changelog auto-subscribe | part | The address is stored; the changelog subscription side effect waits for a handler. |

Partly ported behavior: replies and notes are plain text without attachments; mentions come from
`mentionPrincipalIds`, not a rich document; editing a note keeps its mentions; team assignment never
distributes to a member (round robin and balanced need presence); the list has no `attributeFilters`,
`segmentIds`, `companyId`, `sla` or `relevance` sort and no `quinn` or `test` view; a timed snooze
needs a sweep job to wake it; replies are not mailed or posted to a channel until a delivery handler
consumes `message.created`.

Known limits, as in the source: the list cursor is a conversation ID whose sort values are read again
on the next page, so a conversation that moves between pages (a new message, a reply) can repeat or
skip rows; the search `ILIKE` cannot use the trigram indexes under row security, so a search reads the
workspace's messages; a bulk update runs its statements one conversation at a time.

## Required migrations

None in this wave. Candidates, not generated:

1. `conversation_tags (workspace_id, lower(name))` unique index: the find-or-create by name is not
   race-free without it (two different-case names can both insert).
2. Indexes for the principal foreign keys that have none, for example
   `conversation_participants (workspace_id, added_by_principal_id)`,
   `conversation_views (workspace_id, created_by_principal_id)`,
   `teams (workspace_id, rr_cursor_principal_id)` and `post_activity (workspace_id, principal_id)`.
   Deleting a workspace with many principals checks each of these by a sequential scan. The
   `directory.test.ts` teardown (10,001 principals) passes the 10-second hook limit when it runs right
   after the contract suite, also without this slice.
3. A search path that works under row security (the `ILIKE` operators are not leakproof), if the
   message search proves slow on real workspaces.

The waiting sort does not need an index: `conversations_waiting_since_id_idx` exists, but the sort's
`coalesce` does not use it.
