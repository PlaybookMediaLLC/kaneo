ALTER TABLE "quills"."assistant_involvements" ADD COLUMN "pending_message_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."assistant_involvements" ADD COLUMN "turn_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
