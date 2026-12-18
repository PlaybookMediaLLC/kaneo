import { is } from "drizzle-orm";
import { PgTable, getTableConfig } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import type { Client } from "pg";
export interface ConcurrentIndexSpec {
  name: string;
  concurrent: boolean;
  ddl: string;
}
export const CONCURRENT_INDEX_SPECS: readonly ConcurrentIndexSpec[] = [
  {
    name: "support_products_team_id_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS support_products_team_id_idx ON quills.support_products (workspace_id, team_id) WHERE team_id IS NOT NULL",
  },
  {
    name: "support_products_brand_id_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS support_products_brand_id_idx ON quills.support_products (workspace_id, brand_id) WHERE brand_id IS NOT NULL",
  },
  {
    name: "support_products_help_category_id_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS support_products_help_category_id_idx ON quills.support_products (workspace_id, help_category_id) WHERE help_category_id IS NOT NULL",
  },
  {
    name: "conversations_product_recent_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_product_recent_idx ON quills.conversations (workspace_id, product_id, last_message_at, id) WHERE product_id IS NOT NULL",
  },
  {
    name: "segments_next_evaluation_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS segments_next_evaluation_idx ON quills.segments (next_evaluation_at, workspace_id, id) WHERE type = 'dynamic' AND deleted_at IS NULL AND next_evaluation_at IS NOT NULL",
  },
  {
    name: "conversations_csat_submitted_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_csat_submitted_idx ON quills.conversations (workspace_id, csat_submitted_at, id) WHERE csat_rating IS NOT NULL",
  },
  {
    name: "conversations_csat_agent_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_csat_agent_idx ON quills.conversations (workspace_id, csat_agent_principal_id) WHERE csat_agent_principal_id IS NOT NULL",
  },
  {
    name: "conversations_csat_team_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_csat_team_idx ON quills.conversations (workspace_id, csat_team_id) WHERE csat_team_id IS NOT NULL",
  },
  {
    name: "email_log_auto_ack_address_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS email_log_auto_ack_address_idx ON quills.email_log (workspace_id, address, created_at) WHERE email_type = 'ConversationAutoAckEmail' AND status = 'sent'",
  },
  {
    name: "audit_log_post_status_changed_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS audit_log_post_status_changed_idx ON quills.audit_log (workspace_id, occurred_at, target_id) WHERE event_type = 'post.status_changed' AND target_type = 'post'",
  },
  {
    name: "principal_kaneo_user_id_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS principal_kaneo_user_id_lookup_idx ON quills.principal (kaneo_user_id) WHERE kaneo_user_id IS NOT NULL",
  },
  {
    name: "customer_identity_image_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS customer_identity_image_key_lookup_idx ON quills.customer_identity (image_key) WHERE image_key IS NOT NULL",
  },
  {
    name: "principal_avatar_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS principal_avatar_key_lookup_idx ON quills.principal (avatar_key) WHERE avatar_key IS NOT NULL",
  },
  {
    name: "settings_logo_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS settings_logo_key_lookup_idx ON quills.settings (logo_key) WHERE logo_key IS NOT NULL",
  },
  {
    name: "settings_favicon_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS settings_favicon_key_lookup_idx ON quills.settings (favicon_key) WHERE favicon_key IS NOT NULL",
  },
  {
    name: "settings_header_logo_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS settings_header_logo_key_lookup_idx ON quills.settings (header_logo_key) WHERE header_logo_key IS NOT NULL",
  },
  {
    name: "settings_portal_og_image_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS settings_portal_og_image_key_lookup_idx ON quills.settings (portal_og_image_key) WHERE portal_og_image_key IS NOT NULL",
  },
  {
    name: "settings_widget_hero_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS settings_widget_hero_key_lookup_idx ON quills.settings (widget_hero_key) WHERE widget_hero_key IS NOT NULL",
  },
  {
    name: "settings_widget_icon_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS settings_widget_icon_key_lookup_idx ON quills.settings (widget_icon_key) WHERE widget_icon_key IS NOT NULL",
  },
  {
    name: "files_storage_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS files_storage_key_lookup_idx ON quills.files (storage_key) WHERE storage_key IS NOT NULL",
  },
  {
    name: "assistant_documents_storage_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_documents_storage_key_lookup_idx ON quills.assistant_documents (storage_key) WHERE storage_key IS NOT NULL",
  },
  {
    name: "export_runs_s3_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS export_runs_s3_key_lookup_idx ON quills.export_runs (s3_key) WHERE s3_key IS NOT NULL",
  },
  {
    name: "files_thumb_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS files_thumb_key_lookup_idx ON quills.files ((meta->>'thumbKey'))",
  },
  {
    name: "files_rendition_key_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS files_rendition_key_lookup_idx ON quills.files ((meta->>'renditionKey'))",
  },
  {
    name: "conversation_messages_attachments_lookup_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_messages_attachments_lookup_idx ON quills.conversation_messages USING gin (attachments jsonb_path_ops)",
  },
  {
    name: "job_queue_workspace_claim_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS job_queue_workspace_claim_idx ON quills.job_queue (workspace_id, queue, run_at, id) WHERE status='pending'",
  },
  {
    name: "events_workspace_pending_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS events_workspace_pending_idx ON quills.events (workspace_id, id) WHERE published_at IS NULL",
  },
  {
    name: "events_workspace_unsequenced_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS events_workspace_unsequenced_idx ON quills.events (workspace_id, id) WHERE seq IS NULL",
  },
  {
    name: "conversations_shared_inbox_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_shared_inbox_idx ON quills.conversations (workspace_id, last_message_at DESC, id) WHERE visibility = 'shared' AND archived_at IS NULL",
  },
  {
    name: "conversations_private_owner_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_private_owner_idx ON quills.conversations (workspace_id, owner_principal_id, last_message_at DESC, id) WHERE visibility = 'private' AND owner_principal_id IS NOT NULL",
  },
  {
    name: "conversations_mailbox_id_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_mailbox_id_idx ON quills.conversations (workspace_id, mailbox_id) WHERE mailbox_id IS NOT NULL",
  },
  {
    name: "conversations_owner_principal_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_owner_principal_idx ON quills.conversations (workspace_id, owner_principal_id) WHERE owner_principal_id IS NOT NULL",
  },
  {
    name: "conversation_messages_mailbox_id_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_messages_mailbox_id_idx ON quills.conversation_messages (workspace_id, mailbox_id) WHERE mailbox_id IS NOT NULL",
  },
  {
    name: "conversation_messages_mailbox_thread_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_messages_mailbox_thread_idx ON quills.conversation_messages (workspace_id, mailbox_id, external_thread_id) WHERE mailbox_id IS NOT NULL AND external_thread_id IS NOT NULL",
  },
  {
    name: "email_log_workspace_retention_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS email_log_workspace_retention_idx ON quills.email_log (workspace_id, created_at)",
  },
  {
    name: "ai_usage_log_workspace_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ai_usage_log_workspace_created_idx ON quills.ai_usage_log (workspace_id, created_at)",
  },
  {
    name: "job_queue_workspace_terminal_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS job_queue_workspace_terminal_idx ON quills.job_queue (workspace_id, finished_at) WHERE status IN ('failed','succeeded')",
  },
  {
    name: "posts_embedding_hnsw_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_embedding_hnsw_idx ON quills.posts USING hnsw (embedding vector_cosine_ops) WHERE embedding IS NOT NULL",
  },
  {
    name: "kb_articles_embedding_hnsw_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS kb_articles_embedding_hnsw_idx ON quills.kb_articles USING hnsw (embedding vector_cosine_ops) WHERE embedding IS NOT NULL",
  },
  {
    name: "assistant_snippets_embedding_hnsw_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_snippets_embedding_hnsw_idx ON quills.assistant_snippets USING hnsw (embedding vector_cosine_ops) WHERE embedding IS NOT NULL",
  },
  {
    name: "conversation_summaries_embedding_hnsw_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_summaries_embedding_hnsw_idx ON quills.conversation_summaries USING hnsw (embedding vector_cosine_ops) WHERE embedding IS NOT NULL",
  },
  {
    name: "principal_display_name_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS principal_display_name_trgm_idx ON quills.principal USING gin (display_name gin_trgm_ops) WHERE display_name IS NOT NULL",
  },
  {
    name: "conversation_messages_content_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_messages_content_trgm_idx ON quills.conversation_messages USING gin (content gin_trgm_ops) WHERE deleted_at IS NULL",
  },
  {
    // Search's close-spelling fallback on post titles (post.search.ts). posts
    // is a large table, so it is built here rather than in a migration.
    name: "posts_title_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_title_trgm_idx ON quills.posts USING gin (title gin_trgm_ops) WHERE deleted_at IS NULL",
  },
  {
    // The post list's votes sort: workspace, then the full sort key, so the RLS predicate and the
    // cursor are index conditions. posts is a large table, so it is built here.
    name: "posts_workspace_vote_count_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_workspace_vote_count_idx ON quills.posts (workspace_id, vote_count, created_at, id)",
  },
  {
    // The post list's Trending sort counts the voters of the last 7 days per post. post_votes is a
    // large table, so it is built here.
    name: "post_votes_workspace_post_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS post_votes_workspace_post_created_idx ON quills.post_votes (workspace_id, post_id, created_at, principal_id)",
  },
  {
    name: "user_name_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS user_name_trgm_idx ON quills.customer_identity USING gin (name gin_trgm_ops)",
  },
  // Workspace search (ask-search.ts) reads every kind from an index: the text
  // the queries rank (each expression matches the query's, so the planner uses
  // it) and titles, emails, names and domains matched anywhere inside with
  // ILIKE '%query%'. user, conversations and tickets are large, so these are
  // built here rather than in a migration.
  {
    name: "tickets_title_search_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS tickets_title_search_idx ON quills.tickets USING gin (to_tsvector('english', title))",
  },
  {
    name: "conversations_subject_search_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_subject_search_idx ON quills.conversations USING gin (to_tsvector('english', coalesce(subject, '')))",
  },
  {
    name: "changelog_entries_search_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS changelog_entries_search_idx ON quills.changelog_entries USING gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, '')))",
  },
  {
    name: "user_email_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS user_email_trgm_idx ON quills.customer_identity USING gin (email gin_trgm_ops)",
  },
  {
    name: "companies_name_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS companies_name_trgm_idx ON quills.companies USING gin (name gin_trgm_ops)",
  },
  {
    name: "companies_domain_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS companies_domain_trgm_idx ON quills.companies USING gin (domain gin_trgm_ops)",
  },
  {
    name: "kb_articles_title_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS kb_articles_title_trgm_idx ON quills.kb_articles USING gin (title gin_trgm_ops)",
  },
  {
    name: "changelog_entries_title_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS changelog_entries_title_trgm_idx ON quills.changelog_entries USING gin (title gin_trgm_ops)",
  },
  {
    name: "tickets_title_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS tickets_title_trgm_idx ON quills.tickets USING gin (title gin_trgm_ops)",
  },
  {
    name: "conversations_subject_trgm_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_subject_trgm_idx ON quills.conversations USING gin (subject gin_trgm_ops)",
  },
  // Foreign keys to principal, customer_identity and other parents on tables that grow with
  // traffic. Without these, each deleted parent row (a customer delete, a workspace delete with
  // many customers) scans the whole referencing table. Workspace first, as the composite keys.
  // Partial where the column is nullable. customer_identity.kaneo_user_id references a Kaneo user
  // across workspaces, so its index is global, as principal_kaneo_user_id_lookup_idx is.
  // foreign-key-indexes.test.ts fails when a new foreign key has no usable index.
  {
    name: "customer_identity_kaneo_user_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS customer_identity_kaneo_user_id_fk_idx ON quills.customer_identity (kaneo_user_id) WHERE kaneo_user_id IS NOT NULL",
  },
  {
    name: "conversation_participants_added_by_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_participants_added_by_principal_id_fk_idx ON quills.conversation_participants (workspace_id, added_by_principal_id) WHERE added_by_principal_id IS NOT NULL",
  },
  {
    name: "ticket_activity_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ticket_activity_principal_id_fk_idx ON quills.ticket_activity (workspace_id, principal_id) WHERE principal_id IS NOT NULL",
  },
  {
    name: "ticket_conversations_linked_by_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ticket_conversations_linked_by_principal_id_fk_idx ON quills.ticket_conversations (workspace_id, linked_by_principal_id) WHERE linked_by_principal_id IS NOT NULL",
  },
  {
    name: "ticket_links_linked_by_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ticket_links_linked_by_principal_id_fk_idx ON quills.ticket_links (workspace_id, linked_by_principal_id) WHERE linked_by_principal_id IS NOT NULL",
  },
  {
    name: "ticket_links_tracker_ticket_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ticket_links_tracker_ticket_id_fk_idx ON quills.ticket_links (workspace_id, tracker_ticket_id)",
  },
  {
    name: "workflow_runs_subject_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS workflow_runs_subject_principal_id_fk_idx ON quills.workflow_runs (workspace_id, subject_principal_id) WHERE subject_principal_id IS NOT NULL",
  },
  {
    name: "workflow_run_events_subject_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS workflow_run_events_subject_principal_id_fk_idx ON quills.workflow_run_events (workspace_id, subject_principal_id) WHERE subject_principal_id IS NOT NULL",
  },
  {
    name: "post_merge_suggestions_resolved_by_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS post_merge_suggestions_resolved_by_principal_id_fk_idx ON quills.post_merge_suggestions (workspace_id, resolved_by_principal_id) WHERE resolved_by_principal_id IS NOT NULL",
  },
  {
    name: "post_activity_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS post_activity_principal_id_fk_idx ON quills.post_activity (workspace_id, principal_id) WHERE principal_id IS NOT NULL",
  },
  {
    name: "kb_article_feedback_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS kb_article_feedback_principal_id_fk_idx ON quills.kb_article_feedback (workspace_id, principal_id) WHERE principal_id IS NOT NULL",
  },
  {
    name: "files_uploaded_by_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS files_uploaded_by_id_fk_idx ON quills.files (workspace_id, uploaded_by_id) WHERE uploaded_by_id IS NOT NULL",
  },
  {
    name: "assistant_pending_actions_on_behalf_of_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_pending_actions_on_behalf_of_principal_id_fk_idx ON quills.assistant_pending_actions (workspace_id, on_behalf_of_principal_id) WHERE on_behalf_of_principal_id IS NOT NULL",
  },
  {
    name: "assistant_pending_actions_decided_by_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_pending_actions_decided_by_id_fk_idx ON quills.assistant_pending_actions (workspace_id, decided_by_id) WHERE decided_by_id IS NOT NULL",
  },
  {
    name: "assistant_pending_actions_requested_by_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_pending_actions_requested_by_id_fk_idx ON quills.assistant_pending_actions (workspace_id, requested_by_id) WHERE requested_by_id IS NOT NULL",
  },
  {
    name: "assistant_pending_actions_involvement_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_pending_actions_involvement_id_fk_idx ON quills.assistant_pending_actions (workspace_id, involvement_id) WHERE involvement_id IS NOT NULL",
  },
  {
    name: "assistant_tool_calls_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_tool_calls_principal_id_fk_idx ON quills.assistant_tool_calls (workspace_id, principal_id) WHERE principal_id IS NOT NULL",
  },
  {
    name: "assistant_tool_calls_involvement_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_tool_calls_involvement_id_fk_idx ON quills.assistant_tool_calls (workspace_id, involvement_id) WHERE involvement_id IS NOT NULL",
  },
  {
    name: "assistant_tool_calls_pending_action_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_tool_calls_pending_action_id_fk_idx ON quills.assistant_tool_calls (workspace_id, pending_action_id) WHERE pending_action_id IS NOT NULL",
  },
  {
    name: "assistant_events_principal_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_events_principal_id_fk_idx ON quills.assistant_events (workspace_id, principal_id) WHERE principal_id IS NOT NULL",
  },
  {
    name: "post_comments_status_change_from_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS post_comments_status_change_from_id_fk_idx ON quills.post_comments (workspace_id, status_change_from_id) WHERE status_change_from_id IS NOT NULL",
  },
  {
    name: "unsubscribe_tokens_post_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS unsubscribe_tokens_post_id_fk_idx ON quills.unsubscribe_tokens (workspace_id, post_id) WHERE post_id IS NOT NULL",
  },
  // The partial indexes on these columns (status = 'proposed', ticket_type = 'customer') and the
  // ticket_conversations key (ticket_id third) cannot serve a delete of the parent.
  {
    name: "assistant_pending_actions_conversation_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_pending_actions_conversation_id_fk_idx ON quills.assistant_pending_actions (workspace_id, conversation_id) WHERE conversation_id IS NOT NULL",
  },
  {
    name: "assistant_pending_actions_ticket_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_pending_actions_ticket_id_fk_idx ON quills.assistant_pending_actions (workspace_id, ticket_id) WHERE ticket_id IS NOT NULL",
  },
  {
    name: "ticket_conversations_ticket_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ticket_conversations_ticket_id_fk_idx ON quills.ticket_conversations (workspace_id, ticket_id)",
  },
  {
    name: "post_external_links_integration_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS post_external_links_integration_id_fk_idx ON quills.post_external_links (workspace_id, integration_id)",
  },
  {
    name: "ticket_external_links_integration_id_fk_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS ticket_external_links_integration_id_fk_idx ON quills.ticket_external_links (workspace_id, integration_id)",
  },
  {
    // The sync history (integrations/syncs.ts): one integration, newest first, keyset cursor.
    name: "integration_sync_operations_history_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS integration_sync_operations_history_idx ON quills.integration_sync_operations (workspace_id, integration_id, created_at, id)",
  },
  {
    // The support report's time range (support/support-reporting.ts).
    name: "sla_events_workspace_at_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS sla_events_workspace_at_idx ON quills.sla_events (workspace_id, at)",
  },
  {
    // The ticket list's sort=priority and its cursor (support/tickets.ts). The expression must
    // stay identical to the route's rank, or the planner cannot use the index.
    name: "tickets_workspace_priority_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS tickets_workspace_priority_idx ON quills.tickets (workspace_id, (CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 WHEN 'low' THEN 1 ELSE 0 END), id) WHERE deleted_at IS NULL",
  },
  {
    // The status subscriber list, newest first (content/status/subscribers.ts).
    name: "status_subscriptions_workspace_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS status_subscriptions_workspace_created_idx ON quills.status_subscriptions (workspace_id, created_at, id)",
  },
  {
    // The help-center search terms window (content/help-center/feedback.ts) and its retention.
    // Replaces kb_search_queries_created_at_idx, which had no workspace prefix.
    name: "kb_search_queries_workspace_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS kb_search_queries_workspace_created_idx ON quills.kb_search_queries (workspace_id, created_at)",
  },
  // Retention batches (jobs/retention.ts), so each hourly run reads only the rows it removes.
  {
    // The keyset of the anonymous visitor sweep (jobs/anonymous-visitors.ts).
    name: "principal_anonymous_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS principal_anonymous_created_idx ON quills.principal (workspace_id, created_at, id) WHERE type = 'anonymous'",
  },
  {
    // least() skips a NULL used_at: the time the token stopped working.
    name: "unsubscribe_tokens_retention_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS unsubscribe_tokens_retention_idx ON quills.unsubscribe_tokens (workspace_id, least(expires_at, used_at))",
  },
  {
    name: "integration_sync_attempts_finished_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS integration_sync_attempts_finished_idx ON quills.integration_sync_attempts (workspace_id, finished_at)",
  },
  {
    // page_views is range-partitioned (0137); Postgres rejects CREATE INDEX
    // CONCURRENTLY on a partitioned parent ("cannot create index on partitioned
    // table ... concurrently"). Built non-concurrently on the parent, matching
    // how 0137 creates the table's other parent indexes; the index recurses to
    // existing partitions.
    name: "page_views_principal_id_idx",
    concurrent: false,
    ddl: "CREATE INDEX IF NOT EXISTS page_views_principal_id_idx ON quills.page_views (principal_id) WHERE principal_id IS NOT NULL",
  },
  // Workspace-leading composite indexes for hot multi-tenant RLS scans.
  {
    name: "conversations_workspace_status_last_msg_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_workspace_status_last_msg_idx ON quills.conversations (workspace_id, status, last_message_at DESC, id)",
  },
  {
    // Inbox "recent"/"oldest" sorts without a status filter; the global
    // last_message_at index walks every tenant's conversations under RLS.
    name: "conversations_workspace_last_msg_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_workspace_last_msg_idx ON quills.conversations (workspace_id, last_message_at DESC, id DESC)",
  },
  {
    // Inbox "created" sort; same problem with the global created_at index.
    name: "conversations_workspace_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_workspace_created_idx ON quills.conversations (workspace_id, created_at DESC, id DESC)",
  },
  {
    name: "conversations_workspace_waiting_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversations_workspace_waiting_idx ON quills.conversations (workspace_id, waiting_since, id) WHERE waiting_since IS NOT NULL",
  },
  {
    name: "conversation_messages_workspace_conv_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS conversation_messages_workspace_conv_created_idx ON quills.conversation_messages (workspace_id, conversation_id, created_at, id)",
  },
  {
    name: "posts_workspace_status_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_workspace_status_created_idx ON quills.posts (workspace_id, status_id, created_at DESC, id) WHERE deleted_at IS NULL",
  },
  {
    name: "posts_workspace_board_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_workspace_board_created_idx ON quills.posts (workspace_id, board_id, created_at DESC, id) WHERE deleted_at IS NULL",
  },
  {
    name: "post_comments_workspace_post_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS post_comments_workspace_post_created_idx ON quills.post_comments (workspace_id, post_id, created_at, id) WHERE deleted_at IS NULL",
  },
  {
    name: "tickets_workspace_status_updated_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS tickets_workspace_status_updated_idx ON quills.tickets (workspace_id, status_id, updated_at DESC, id) WHERE deleted_at IS NULL",
  },
  {
    // Ticket list "created" sort; the global created_at index walks every tenant's tickets.
    name: "tickets_workspace_created_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS tickets_workspace_created_idx ON quills.tickets (workspace_id, created_at DESC, id DESC) WHERE deleted_at IS NULL",
  },
  {
    name: "audit_log_workspace_occurred_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS audit_log_workspace_occurred_idx ON quills.audit_log (workspace_id, occurred_at DESC, id)",
  },
  {
    name: "assistant_involvements_pending_message_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS assistant_involvements_pending_message_idx ON quills.assistant_involvements (workspace_id, pending_message_id) WHERE pending_message_id IS NOT NULL",
  },
  {
    name: "job_queue_workspace_running_lease_idx",
    concurrent: true,
    ddl: "CREATE INDEX CONCURRENTLY IF NOT EXISTS job_queue_workspace_running_lease_idx ON quills.job_queue (workspace_id, queue, locked_until) WHERE status = 'running'",
  },
];

export async function ensureQuillsIndexes(
  client: Client,
  specs: readonly ConcurrentIndexSpec[] = CONCURRENT_INDEX_SPECS,
) {
  if (!specs.length) return;
  const states = await client.query<{ relname: string; valid: boolean }>(
    `SELECT c.relname, i.indisvalid AS valid FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='quills' AND c.relname = ANY($1)`,
    [specs.map((spec) => spec.name)],
  );
  const validByName = new Map(
    states.rows.map((row) => [row.relname, row.valid]),
  );
  for (const spec of specs) {
    const valid = validByName.get(spec.name);
    if (valid === true) continue;
    if (valid === false)
      await client.query(
        `DROP INDEX ${spec.concurrent ? "CONCURRENTLY" : ""} quills."${spec.name}"`,
      );
    await client.query(spec.ddl);
  }
}

export async function verifyQuillsPostconditions(
  client: Client,
  options: { strict?: boolean } = {},
) {
  const strict = options.strict ?? true;
  const marker = await client.query(
    "SELECT to_regclass('quills_migrations.schema_manifest') AS name",
  );
  if (marker.rows[0].name) {
    const match = await client.query(
      "SELECT definition=quills_migrations.current_schema_manifest() AS matches FROM quills_migrations.schema_manifest WHERE id=true",
    );
    if (match.rows[0]?.matches !== true)
      throw new Error(
        "Albus restored schema differs from its migration manifest",
      );
  }
  const invalid = await client.query(
    `SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='quills' AND NOT i.indisvalid`,
  );
  if (invalid.rowCount) throw new Error("Albus contains invalid indexes");
  const unsafe = await client.query(
    `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='quills' AND c.relkind IN ('r','p') AND NOT c.relispartition AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid=c.oid AND p.polname='workspace_isolation'))`,
  );
  if (unsafe.rowCount)
    throw new Error("Albus workspace isolation is incomplete");

  // Steady-state restarts with an unchanged schema manifest skip per-table catalog loops and
  // temp-table DDL probes; migrations, CI, and QUILLS_STRICT_STARTUP_VERIFY=1 run full probes.
  if (!strict && marker.rows[0].name) return;

  for (const table of Object.values(schema).filter((value) =>
    is(value, PgTable),
  )) {
    const expected = getTableConfig(table);
    const actual = await client.query<{ attname: string }>(
      `SELECT a.attname FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='quills' AND c.relname=$1 AND a.attnum>0 AND NOT a.attisdropped`,
      [expected.name],
    );
    const columns = new Set(actual.rows.map((row) => row.attname));
    if (expected.columns.some((column) => !columns.has(column.name)))
      throw new Error(`Albus table or column missing: ${expected.name}`);
    const constraints = await client.query<{ conname: string }>(
      `SELECT co.conname FROM pg_constraint co JOIN pg_class c ON c.oid=co.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='quills' AND c.relname=$1`,
      [expected.name],
    );
    const names = new Set(constraints.rows.map((row) => row.conname));
    if (
      expected.foreignKeys.some((key) => !names.has(key.getName().slice(0, 63)))
    )
      throw new Error(`Albus foreign key missing: ${expected.name}`);
  }

  for (const spec of CONCURRENT_INDEX_SPECS) {
    const actual = await client.query<{ definition: string }>(
      `SELECT pg_get_indexdef(c.oid) AS definition FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_index i ON i.indexrelid=c.oid WHERE n.nspname='quills' AND c.relname=$1 AND i.indisvalid`,
      [spec.name],
    );
    if (!actual.rows[0]) throw new Error(`Missing Albus index: ${spec.name}`);
    // Let PostgreSQL normalize expressions and predicates on an empty temporary table.
    const table = / ON quills\.([a-z_]+)/.exec(spec.ddl)?.[1];
    if (!table)
      throw new Error(`Invalid operational index specification: ${spec.name}`);
    await client.query(
      `CREATE TEMP TABLE quills_index_probe (LIKE quills.${table})`,
    );
    try {
      await client.query(
        spec.ddl
          .replace("CONCURRENTLY ", "")
          .replace("IF NOT EXISTS ", "")
          .replace(spec.name, "quills_index_probe_idx")
          .replace(`ON quills.${table}`, "ON quills_index_probe"),
      );
      const expected = await client.query<{ definition: string }>(
        "SELECT pg_get_indexdef('pg_temp.quills_index_probe_idx'::regclass) AS definition",
      );
      const suffix = (definition: string) =>
        definition.slice(definition.indexOf(" USING "));
      if (
        suffix(actual.rows[0].definition) !==
        suffix(expected.rows[0]!.definition)
      )
        throw new Error(`Albus index definition differs: ${spec.name}`);
    } finally {
      await client.query("DROP TABLE quills_index_probe");
    }
  }
}
