ALTER TABLE "quills"."changelog_entries" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "quills"."changelog_entries" ADD COLUMN "idempotency_hash" text;--> statement-breakpoint
CREATE UNIQUE INDEX "changelog_entries_ws_idempotency_key_idx" ON "quills"."changelog_entries" USING btree ("workspace_id","idempotency_key") WHERE "idempotency_key" IS NOT NULL;
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
