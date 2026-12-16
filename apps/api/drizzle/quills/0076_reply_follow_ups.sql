CREATE TABLE "quills"."pending_reply_actions" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"message_id" uuid NOT NULL,
	"actions" jsonb NOT NULL,
	CONSTRAINT "pending_reply_actions_workspace_id_message_id_pk" PRIMARY KEY("workspace_id","message_id")
);
--> statement-breakpoint
ALTER TABLE "quills"."pending_reply_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."reply_follow_ups" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"principal_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"presets" jsonb NOT NULL,
	"default_name" text,
	CONSTRAINT "reply_follow_ups_workspace_id_principal_id_pk" PRIMARY KEY("workspace_id","principal_id")
);
--> statement-breakpoint
ALTER TABLE "quills"."reply_follow_ups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."pending_reply_actions" ADD CONSTRAINT "pending_reply_actions_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."pending_reply_actions" ADD CONSTRAINT "pending_reply_actions_workspace_id_message_id_conversation_messages_workspace_id_id_fk" FOREIGN KEY ("workspace_id","message_id") REFERENCES "quills"."conversation_messages"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."reply_follow_ups" ADD CONSTRAINT "reply_follow_ups_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."reply_follow_ups" ADD CONSTRAINT "reply_follow_ups_workspace_id_principal_id_principal_workspace_id_id_fk" FOREIGN KEY ("workspace_id","principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."pending_reply_actions" AS PERMISSIVE FOR ALL TO public USING ("quills"."pending_reply_actions"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."pending_reply_actions"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."reply_follow_ups" AS PERMISSIVE FOR ALL TO public USING ("quills"."reply_follow_ups"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."reply_follow_ups"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));
--> statement-breakpoint
ALTER TABLE "quills"."pending_reply_actions" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."reply_follow_ups" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
