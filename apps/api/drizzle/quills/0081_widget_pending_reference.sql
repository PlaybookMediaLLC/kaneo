ALTER TABLE "quills"."assistant_involvements" ADD CONSTRAINT "assistant_involvements_pending_message_fk" FOREIGN KEY ("workspace_id","pending_message_id") REFERENCES "quills"."conversation_messages"("workspace_id","id") ON DELETE SET NULL ("pending_message_id") ON UPDATE no action NOT VALID;
--> statement-breakpoint
ALTER TABLE "quills"."assistant_involvements" VALIDATE CONSTRAINT "assistant_involvements_pending_message_fk";
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
