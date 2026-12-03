CREATE TABLE "workspace_ownership_transfer" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"from_user_id" text,
	"to_user_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"revoke_old_owner_tokens" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "workspace_ownership_transfer_distinct_users_check" CHECK ("workspace_ownership_transfer"."from_user_id" is null or "workspace_ownership_transfer"."to_user_id" is null or "workspace_ownership_transfer"."from_user_id" <> "workspace_ownership_transfer"."to_user_id"),
	CONSTRAINT "workspace_ownership_transfer_status_check" CHECK ("workspace_ownership_transfer"."status" in ('pending', 'accepted', 'declined', 'canceled', 'expired')),
	CONSTRAINT "workspace_ownership_transfer_resolved_at_check" CHECK (("workspace_ownership_transfer"."status" = 'pending' and "workspace_ownership_transfer"."resolved_at" is null) or ("workspace_ownership_transfer"."status" <> 'pending' and "workspace_ownership_transfer"."resolved_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "workspace_ownership_transfer" ADD CONSTRAINT "workspace_ownership_transfer_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "workspace_ownership_transfer" ADD CONSTRAINT "workspace_ownership_transfer_from_user_id_user_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "workspace_ownership_transfer" ADD CONSTRAINT "workspace_ownership_transfer_to_user_id_user_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_ownership_transfer_pending_ws_unique" ON "workspace_ownership_transfer" USING btree ("workspace_id") WHERE "workspace_ownership_transfer"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "workspace_ownership_transfer_ws_created_idx" ON "workspace_ownership_transfer" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE INDEX "workspace_ownership_transfer_pending_to_user_idx" ON "workspace_ownership_transfer" USING btree ("to_user_id") WHERE "workspace_ownership_transfer"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "workspace_ownership_transfer_from_user_idx" ON "workspace_ownership_transfer" USING btree ("from_user_id") WHERE "workspace_ownership_transfer"."from_user_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "workspace_ownership_transfer_to_user_idx" ON "workspace_ownership_transfer" USING btree ("to_user_id") WHERE "workspace_ownership_transfer"."to_user_id" IS NOT NULL;