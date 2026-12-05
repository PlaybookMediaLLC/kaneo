CREATE TABLE "quills"."item_shares" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"post_id" uuid,
	"ticket_id" uuid,
	"conversation_id" uuid,
	"kaneo_user_id" text NOT NULL,
	"shared_by_principal_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_shares_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "item_shares_exactly_one_target" CHECK (num_nonnulls("quills"."item_shares"."post_id", "quills"."item_shares"."ticket_id", "quills"."item_shares"."conversation_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ADD CONSTRAINT "item_shares_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ADD CONSTRAINT "item_shares_kaneo_user_id_user_id_fk" FOREIGN KEY ("kaneo_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ADD CONSTRAINT "item_shares_post_fk" FOREIGN KEY ("workspace_id","post_id") REFERENCES "quills"."posts"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ADD CONSTRAINT "item_shares_ticket_fk" FOREIGN KEY ("workspace_id","ticket_id") REFERENCES "quills"."tickets"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ADD CONSTRAINT "item_shares_conversation_fk" FOREIGN KEY ("workspace_id","conversation_id") REFERENCES "quills"."conversations"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."item_shares" ADD CONSTRAINT "item_shares_shared_by_principal_fk" FOREIGN KEY ("workspace_id","shared_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("shared_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE UNIQUE INDEX "item_shares_post_user_unique" ON "quills"."item_shares" USING btree ("workspace_id","post_id","kaneo_user_id") WHERE "quills"."item_shares"."post_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "item_shares_ticket_user_unique" ON "quills"."item_shares" USING btree ("workspace_id","ticket_id","kaneo_user_id") WHERE "quills"."item_shares"."ticket_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "item_shares_conversation_user_unique" ON "quills"."item_shares" USING btree ("workspace_id","conversation_id","kaneo_user_id") WHERE "quills"."item_shares"."conversation_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "item_shares_kaneo_user_id_fk_idx" ON "quills"."item_shares" USING btree ("kaneo_user_id");--> statement-breakpoint
CREATE INDEX "item_shares_shared_by_principal_fk_idx" ON "quills"."item_shares" USING btree ("workspace_id","shared_by_principal_id") WHERE "quills"."item_shares"."shared_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "item_shares_workspace_user_idx" ON "quills"."item_shares" USING btree ("workspace_id","kaneo_user_id");--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."item_shares" AS PERMISSIVE FOR ALL TO public USING ("quills"."item_shares"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."item_shares"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
ALTER TABLE "quills"."item_shares" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "quills"."check_item_share_member"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM "public"."workspace_member"
		WHERE workspace_id = NEW.workspace_id AND user_id = NEW.kaneo_user_id
	) THEN
		RAISE EXCEPTION 'Target user % is not a member of workspace %', NEW.kaneo_user_id, NEW.workspace_id
			USING ERRCODE = '23503';
	END IF;
	RETURN NEW;
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "item_shares_check_member_trg" ON "quills"."item_shares";--> statement-breakpoint
CREATE TRIGGER "item_shares_check_member_trg"
BEFORE INSERT OR UPDATE OF "workspace_id", "kaneo_user_id" ON "quills"."item_shares"
FOR EACH ROW
EXECUTE FUNCTION "quills"."check_item_share_member"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "quills"."cleanup_item_shares_on_member_change"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
	prev_ws text;
BEGIN
	IF TG_OP = 'DELETE' OR OLD.workspace_id IS DISTINCT FROM NEW.workspace_id OR OLD.user_id IS DISTINCT FROM NEW.user_id THEN
		prev_ws := current_setting('quills.workspace_id', true);
		PERFORM set_config('quills.workspace_id', OLD.workspace_id, true);
		DELETE FROM "quills"."item_shares"
		WHERE workspace_id = OLD.workspace_id AND kaneo_user_id = OLD.user_id;
		PERFORM set_config('quills.workspace_id', COALESCE(prev_ws, ''), true);
	END IF;
	RETURN COALESCE(NEW, OLD);
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "workspace_member_cleanup_item_shares_trg" ON "public"."workspace_member";--> statement-breakpoint
CREATE TRIGGER "workspace_member_cleanup_item_shares_trg"
AFTER DELETE OR UPDATE OF "workspace_id", "user_id" ON "public"."workspace_member"
FOR EACH ROW
EXECUTE FUNCTION "quills"."cleanup_item_shares_on_member_change"();--> statement-breakpoint
REVOKE ALL ON FUNCTION "quills"."check_item_share_member"(), "quills"."cleanup_item_shares_on_member_change"() FROM PUBLIC;--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
