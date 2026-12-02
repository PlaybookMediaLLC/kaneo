CREATE TABLE "quills"."conversation_draft_files" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"draft_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversation_draft_files_workspace_id_draft_id_file_id_pk" PRIMARY KEY("workspace_id","draft_id","file_id")
);
--> statement-breakpoint
ALTER TABLE "quills"."conversation_draft_files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."conversation_drafts" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"mailbox_id" uuid,
	"author_principal_id" uuid NOT NULL,
	"provider_draft_id" text,
	"to_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bcc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"subject" text,
	"body_text" text DEFAULT '' NOT NULL,
	"body_html" text,
	"synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversation_drafts_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "quills"."conversation_drafts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."conversation_shares" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"shared_with_principal_id" uuid,
	"shared_with_team_id" uuid,
	"shared_by_principal_id" uuid,
	"can_reply" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversation_shares_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "conversation_shares_target_xor_check" CHECK (num_nonnulls("quills"."conversation_shares"."shared_with_principal_id", "quills"."conversation_shares"."shared_with_team_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."email_mailboxes" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"provider" text NOT NULL,
	"account_kind" text NOT NULL,
	"owner_principal_id" uuid,
	"owning_team_id" uuid,
	"email_address" text NOT NULL,
	"display_name" text,
	"status" text DEFAULT 'active' NOT NULL,
	"ai_enabled" boolean DEFAULT false NOT NULL,
	"encrypted_credentials" text,
	"provider_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"sync_cursor" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"health_meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"next_poll_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone,
	"last_inbound_at" timestamp with time zone,
	"last_error_code" text,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"sync_stall_alert_minutes" integer DEFAULT 60,
	"sync_stall_at" timestamp with time zone,
	"sync_stall_alerted_at" timestamp with time zone,
	"no_inbound_alert_minutes" integer,
	"no_inbound_respect_office_hours" boolean DEFAULT true NOT NULL,
	"no_inbound_alert_at" timestamp with time zone,
	"no_inbound_alerted_at" timestamp with time zone,
	"disconnected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_mailboxes_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "email_mailboxes_provider_check" CHECK ("quills"."email_mailboxes"."provider" IN ('gmail', 'microsoft365', 'imap')),
	CONSTRAINT "email_mailboxes_account_kind_check" CHECK ("quills"."email_mailboxes"."account_kind" IN ('shared', 'private')),
	CONSTRAINT "email_mailboxes_status_check" CHECK ("quills"."email_mailboxes"."status" IN ('active', 'degraded', 'error', 'stalled', 'disconnected')),
	CONSTRAINT "email_mailboxes_owner_kind_check" CHECK (("quills"."email_mailboxes"."account_kind" = 'shared' AND "quills"."email_mailboxes"."owner_principal_id" IS NULL) OR ("quills"."email_mailboxes"."account_kind" = 'private' AND ("quills"."email_mailboxes"."owner_principal_id" IS NOT NULL OR "quills"."email_mailboxes"."status" = 'disconnected')))
);
--> statement-breakpoint
ALTER TABLE "quills"."email_mailboxes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP INDEX "quills"."conversation_messages_email_message_id_idx";--> statement-breakpoint
ALTER TABLE "quills"."conversation_messages" ADD COLUMN "mailbox_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."conversation_messages" ADD COLUMN "rfc_message_id" text;--> statement-breakpoint
ALTER TABLE "quills"."conversation_messages" ADD COLUMN "external_message_id" text;--> statement-breakpoint
ALTER TABLE "quills"."conversation_messages" ADD COLUMN "external_thread_id" text;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "mailbox_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "visibility" text DEFAULT 'shared' NOT NULL;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "owner_principal_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "ai_excluded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "is_starred" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "mailbox_folder_role" text;--> statement-breakpoint
ALTER TABLE "quills"."files" ADD COLUMN "kind" text DEFAULT 'attachment' NOT NULL;--> statement-breakpoint
ALTER TABLE "quills"."conversation_draft_files" ADD CONSTRAINT "conversation_draft_files_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."conversation_draft_files" ADD CONSTRAINT "conversation_draft_files_draft_fkey" FOREIGN KEY ("workspace_id","draft_id") REFERENCES "quills"."conversation_drafts"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_draft_files" ADD CONSTRAINT "conversation_draft_files_file_fkey" FOREIGN KEY ("workspace_id","file_id") REFERENCES "quills"."files"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_drafts" ADD CONSTRAINT "conversation_drafts_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."conversation_drafts" ADD CONSTRAINT "conversation_drafts_conversation_fkey" FOREIGN KEY ("workspace_id","conversation_id") REFERENCES "quills"."conversations"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_drafts" ADD CONSTRAINT "conversation_drafts_mailbox_fkey" FOREIGN KEY ("workspace_id","mailbox_id") REFERENCES "quills"."email_mailboxes"("workspace_id","id") ON DELETE SET NULL ("mailbox_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_drafts" ADD CONSTRAINT "conversation_drafts_author_fkey" FOREIGN KEY ("workspace_id","author_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" ADD CONSTRAINT "conversation_shares_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" ADD CONSTRAINT "conversation_shares_conversation_fkey" FOREIGN KEY ("workspace_id","conversation_id") REFERENCES "quills"."conversations"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" ADD CONSTRAINT "conversation_shares_principal_fkey" FOREIGN KEY ("workspace_id","shared_with_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" ADD CONSTRAINT "conversation_shares_team_fkey" FOREIGN KEY ("workspace_id","shared_with_team_id") REFERENCES "quills"."teams"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" ADD CONSTRAINT "conversation_shares_shared_by_fkey" FOREIGN KEY ("workspace_id","shared_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("shared_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."email_mailboxes" ADD CONSTRAINT "email_mailboxes_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."email_mailboxes" ADD CONSTRAINT "email_mailboxes_owner_principal_fkey" FOREIGN KEY ("workspace_id","owner_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("owner_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."email_mailboxes" ADD CONSTRAINT "email_mailboxes_owning_team_fkey" FOREIGN KEY ("workspace_id","owning_team_id") REFERENCES "quills"."teams"("workspace_id","id") ON DELETE SET NULL ("owning_team_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE INDEX "conversation_draft_files_file_idx" ON "quills"."conversation_draft_files" USING btree ("workspace_id","file_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_drafts_conv_author_uq" ON "quills"."conversation_drafts" USING btree ("workspace_id","conversation_id","author_principal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_drafts_provider_draft_uq" ON "quills"."conversation_drafts" USING btree ("workspace_id","mailbox_id","provider_draft_id") WHERE "quills"."conversation_drafts"."mailbox_id" IS NOT NULL AND "quills"."conversation_drafts"."provider_draft_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conversation_drafts_mailbox_idx" ON "quills"."conversation_drafts" USING btree ("workspace_id","mailbox_id") WHERE "quills"."conversation_drafts"."mailbox_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conversation_drafts_author_idx" ON "quills"."conversation_drafts" USING btree ("workspace_id","author_principal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_shares_principal_uq" ON "quills"."conversation_shares" USING btree ("workspace_id","conversation_id","shared_with_principal_id") WHERE "quills"."conversation_shares"."shared_with_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_shares_team_uq" ON "quills"."conversation_shares" USING btree ("workspace_id","conversation_id","shared_with_team_id") WHERE "quills"."conversation_shares"."shared_with_team_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conversation_shares_conversation_idx" ON "quills"."conversation_shares" USING btree ("workspace_id","conversation_id");--> statement-breakpoint
CREATE INDEX "conversation_shares_with_principal_idx" ON "quills"."conversation_shares" USING btree ("workspace_id","shared_with_principal_id") WHERE "quills"."conversation_shares"."shared_with_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conversation_shares_with_team_idx" ON "quills"."conversation_shares" USING btree ("workspace_id","shared_with_team_id") WHERE "quills"."conversation_shares"."shared_with_team_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conversation_shares_shared_by_idx" ON "quills"."conversation_shares" USING btree ("workspace_id","shared_by_principal_id") WHERE "quills"."conversation_shares"."shared_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "email_mailboxes_shared_active_uq" ON "quills"."email_mailboxes" USING btree ("workspace_id",lower("email_address")) WHERE "quills"."email_mailboxes"."account_kind" = 'shared' AND "quills"."email_mailboxes"."status" <> 'disconnected';--> statement-breakpoint
CREATE UNIQUE INDEX "email_mailboxes_private_active_uq" ON "quills"."email_mailboxes" USING btree ("workspace_id","owner_principal_id",lower("email_address")) WHERE "quills"."email_mailboxes"."account_kind" = 'private' AND "quills"."email_mailboxes"."status" <> 'disconnected';--> statement-breakpoint
CREATE INDEX "email_mailboxes_next_poll_idx" ON "quills"."email_mailboxes" USING btree ("next_poll_at","workspace_id") WHERE "quills"."email_mailboxes"."status" IN ('active', 'degraded', 'stalled') AND "quills"."email_mailboxes"."next_poll_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "email_mailboxes_sync_stall_idx" ON "quills"."email_mailboxes" USING btree ("sync_stall_at","workspace_id") WHERE "quills"."email_mailboxes"."sync_stall_at" IS NOT NULL AND "quills"."email_mailboxes"."sync_stall_alerted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "email_mailboxes_no_inbound_idx" ON "quills"."email_mailboxes" USING btree ("no_inbound_alert_at","workspace_id") WHERE "quills"."email_mailboxes"."no_inbound_alert_at" IS NOT NULL AND "quills"."email_mailboxes"."no_inbound_alerted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "email_mailboxes_owner_principal_idx" ON "quills"."email_mailboxes" USING btree ("workspace_id","owner_principal_id") WHERE "quills"."email_mailboxes"."owner_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "email_mailboxes_owning_team_idx" ON "quills"."email_mailboxes" USING btree ("workspace_id","owning_team_id") WHERE "quills"."email_mailboxes"."owning_team_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "quills"."conversation_messages" ADD CONSTRAINT "conversation_messages_mailbox_id_fkey" FOREIGN KEY ("workspace_id","mailbox_id") REFERENCES "quills"."email_mailboxes"("workspace_id","id") ON DELETE SET NULL ("mailbox_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_mailbox_id_fkey" FOREIGN KEY ("workspace_id","mailbox_id") REFERENCES "quills"."email_mailboxes"("workspace_id","id") ON DELETE SET NULL ("mailbox_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_owner_principal_id_fkey" FOREIGN KEY ("workspace_id","owner_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("owner_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversations_mailbox_id_idx" ON "quills"."conversations" USING btree ("workspace_id","mailbox_id") WHERE "mailbox_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversations_owner_principal_idx" ON "quills"."conversations" USING btree ("workspace_id","owner_principal_id") WHERE "owner_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversation_messages_mailbox_id_idx" ON "quills"."conversation_messages" USING btree ("workspace_id","mailbox_id") WHERE "mailbox_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_messages_mailbox_external_id_uq" ON "quills"."conversation_messages" USING btree ("workspace_id","mailbox_id","external_message_id") WHERE "quills"."conversation_messages"."mailbox_id" IS NOT NULL AND "quills"."conversation_messages"."external_message_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_messages_mailbox_rfc_id_uq" ON "quills"."conversation_messages" USING btree ("workspace_id","mailbox_id","rfc_message_id") WHERE "quills"."conversation_messages"."mailbox_id" IS NOT NULL AND "quills"."conversation_messages"."rfc_message_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "files_raw_eml_message_uq" ON "quills"."files" USING btree ("workspace_id","message_id") WHERE "quills"."files"."kind" = 'raw_eml' AND "quills"."files"."message_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_messages_email_message_id_idx" ON "quills"."conversation_messages" USING btree ("workspace_id",(metadata ->> 'emailMessageId')) WHERE "quills"."conversation_messages"."mailbox_id" IS NULL AND (metadata ->> 'emailMessageId') IS NOT NULL;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_visibility_check" CHECK ("quills"."conversations"."visibility" IN ('shared', 'private'));--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_mailbox_folder_role_check" CHECK ("quills"."conversations"."mailbox_folder_role" IS NULL OR "quills"."conversations"."mailbox_folder_role" IN ('inbox', 'sent', 'archive', 'spam', 'drafts'));--> statement-breakpoint
ALTER TABLE "quills"."files" ADD CONSTRAINT "files_kind_check" CHECK ("quills"."files"."kind" IN ('attachment', 'raw_eml'));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."conversation_draft_files" AS PERMISSIVE FOR ALL TO public USING ("quills"."conversation_draft_files"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."conversation_draft_files"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."conversation_drafts" AS PERMISSIVE FOR ALL TO public USING ("quills"."conversation_drafts"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."conversation_drafts"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."conversation_shares" AS PERMISSIVE FOR ALL TO public USING ("quills"."conversation_shares"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."conversation_shares"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."email_mailboxes" AS PERMISSIVE FOR ALL TO public USING ("quills"."email_mailboxes"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."email_mailboxes"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
ALTER TABLE "quills"."conversation_draft_files" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."conversation_drafts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."conversation_shares" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."email_mailboxes" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quills.runnable_mailbox_workspaces(after_workspace text) RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT DISTINCT q.workspace_id FROM (
  SELECT workspace_id FROM quills.job_queue WHERE queue = 'quills.mailbox_sync' AND ((status='pending' AND run_at<=now()) OR (status='running' AND locked_until<=now()))
  UNION ALL SELECT workspace_id FROM quills.email_mailboxes WHERE status IN ('active', 'degraded', 'stalled') AND next_poll_at IS NOT NULL AND next_poll_at <= now()
  UNION ALL SELECT workspace_id FROM quills.email_mailboxes WHERE sync_stall_at IS NOT NULL AND sync_stall_alerted_at IS NULL AND sync_stall_at <= now()
  UNION ALL SELECT workspace_id FROM quills.email_mailboxes WHERE no_inbound_alert_at IS NOT NULL AND no_inbound_alerted_at IS NULL AND no_inbound_alert_at <= now()
 ) q JOIN public.workspace w ON w.id = q.workspace_id
 WHERE w.archived_at IS NULL AND q.workspace_id > after_workspace ORDER BY q.workspace_id LIMIT 100;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.runnable_mailbox_workspaces(text) FROM PUBLIC;--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
