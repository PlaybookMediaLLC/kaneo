CREATE TABLE "billing_ai_credit_ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"delta" integer NOT NULL,
	"reason" text NOT NULL,
	"external_event_id" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "billing_ai_credit_ledger_external_event_id_unique" UNIQUE("external_event_id")
);
--> statement-breakpoint
ALTER TABLE "workspace_billing" ADD COLUMN "ai_reply_credits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_ai_credit_ledger" ADD CONSTRAINT "billing_ai_credit_ledger_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "billing_ai_credit_ledger_workspaceId_idx" ON "billing_ai_credit_ledger" USING btree ("workspace_id");