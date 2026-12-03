ALTER TABLE "admin_audit_log" ADD COLUMN "workspace_id" text;--> statement-breakpoint
ALTER TABLE "admin_audit_log" ADD COLUMN "source_event_id" text;--> statement-breakpoint
CREATE INDEX "admin_audit_log_workspace_created_idx" ON "admin_audit_log" USING btree ("workspace_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "admin_audit_log"."workspace_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_audit_log_source_event_unique" ON "admin_audit_log" USING btree ("source_event_id") WHERE "admin_audit_log"."source_event_id" is not null;--> statement-breakpoint
UPDATE "admin_audit_log"
SET "workspace_id" = "target_id"
WHERE "target_type" = 'workspace' AND "workspace_id" IS NULL AND "target_id" IS NOT NULL;