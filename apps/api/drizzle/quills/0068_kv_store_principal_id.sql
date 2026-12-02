ALTER TABLE "quills"."kv_store" ADD COLUMN "principal_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."kv_store" ADD CONSTRAINT "kv_store_principal_fk" FOREIGN KEY ("workspace_id","principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kv_store_ws_principal_idx" ON "quills"."kv_store" USING btree ("workspace_id","principal_id") WHERE "quills"."kv_store"."principal_id" is not null;
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
