ALTER TABLE "task" ADD CONSTRAINT "task_project_id_unique" UNIQUE("project_id","id");--> statement-breakpoint
CREATE TABLE "task_share" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"user_id" text NOT NULL,
	"shared_by_user_id" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "task_share_workspace_task_user_unique" UNIQUE("workspace_id","task_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "task_share" ADD CONSTRAINT "task_share_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "task_share" ADD CONSTRAINT "task_share_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "task_share" ADD CONSTRAINT "task_share_shared_by_user_id_user_id_fk" FOREIGN KEY ("shared_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "task_share" ADD CONSTRAINT "task_share_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."project"("workspace_id","id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "task_share" ADD CONSTRAINT "task_share_project_task_fk" FOREIGN KEY ("project_id","task_id") REFERENCES "public"."task"("project_id","id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "task_share_workspace_user_idx" ON "task_share" USING btree ("workspace_id","user_id");--> statement-breakpoint
CREATE INDEX "task_share_task_idx" ON "task_share" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_share_user_idx" ON "task_share" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "task_share_shared_by_user_idx" ON "task_share" USING btree ("shared_by_user_id") WHERE "task_share"."shared_by_user_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "task_share_workspace_project_idx" ON "task_share" USING btree ("workspace_id","project_id");--> statement-breakpoint
-- Normalize and deduplicate workspace_role names case-insensitively (keeping newest) and update member/invitation tokens (#94).
DO $$
DECLARE
	r record;
BEGIN
	FOR r IN
		SELECT DISTINCT workspace_id, role AS old_role, lower(btrim(role)) AS new_role
		FROM "workspace_role"
		WHERE role <> lower(btrim(role))
			AND lower(btrim(role)) <> 'owner'
	LOOP
		UPDATE "workspace_member"
		SET role = (
			SELECT string_agg(CASE WHEN tok = r.old_role THEN r.new_role ELSE tok END, ',')
			FROM unnest(string_to_array(role, ',')) AS tok
		)
		WHERE workspace_id = r.workspace_id
			AND r.old_role = ANY(string_to_array(role, ','));

		UPDATE "invitation"
		SET role = (
			SELECT string_agg(CASE WHEN tok = r.old_role THEN r.new_role ELSE tok END, ',')
			FROM unnest(string_to_array(role, ',')) AS tok
		)
		WHERE workspace_id = r.workspace_id
			AND role IS NOT NULL
			AND r.old_role = ANY(string_to_array(role, ','));
	END LOOP;
END $$;--> statement-breakpoint
-- Rows with the exact same name all granted access before this migration: give the surviving row
-- their combined permissions. Case variants applied to different members, so they are not merged.
DO $$
DECLARE
	g record;
	raw text;
	perm jsonb;
	pairs jsonb;
	merged jsonb;
BEGIN
	FOR g IN
		SELECT workspace_id, role FROM "workspace_role"
		GROUP BY workspace_id, role HAVING count(*) > 1
	LOOP
		pairs := '[]'::jsonb;
		FOR raw IN
			SELECT permission FROM "workspace_role"
			WHERE workspace_id = g.workspace_id AND role = g.role
		LOOP
			BEGIN
				perm := raw::jsonb;
			EXCEPTION WHEN others THEN
				CONTINUE;
			END;
			IF jsonb_typeof(perm) = 'object' THEN
				pairs := pairs || coalesce((
					SELECT jsonb_agg(jsonb_build_array(e.key, a.action))
					FROM jsonb_each(perm) AS e(key, value)
					CROSS JOIN LATERAL jsonb_array_elements_text(
						CASE WHEN jsonb_typeof(e.value) = 'array' THEN e.value ELSE '[]'::jsonb END
					) AS a(action)
				), '[]'::jsonb);
			END IF;
		END LOOP;
		SELECT coalesce(jsonb_object_agg(resource, actions), '{}'::jsonb) INTO merged
		FROM (
			SELECT x->>0 AS resource, jsonb_agg(DISTINCT x->>1 ORDER BY x->>1) AS actions
			FROM jsonb_array_elements(pairs) AS x
			GROUP BY x->>0
		) combined;
		IF merged <> '{}'::jsonb THEN
			UPDATE "workspace_role" SET permission = merged::text
			WHERE workspace_id = g.workspace_id AND role = g.role;
		END IF;
	END LOOP;
END $$;--> statement-breakpoint
WITH ranked AS (
	SELECT
		id,
		row_number() OVER (
			PARTITION BY workspace_id, lower(btrim(role))
			ORDER BY updated_at DESC, created_at DESC, id DESC
		) AS rn
	FROM "workspace_role"
)
DELETE FROM "workspace_role"
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);--> statement-breakpoint
UPDATE "workspace_role"
SET role = lower(btrim(role))
WHERE role <> lower(btrim(role));--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_role_workspace_lower_role_unique"
	ON "workspace_role" ("workspace_id", lower("role"));--> statement-breakpoint
-- Detach task_share rows if a task or project moves to a different workspace.
CREATE OR REPLACE FUNCTION "public"."detach_task_shares_on_project_change"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	old_ws text;
	new_ws text;
BEGIN
	IF NEW.project_id IS DISTINCT FROM OLD.project_id THEN
		SELECT workspace_id INTO old_ws FROM "public"."project" WHERE id = OLD.project_id;
		SELECT workspace_id INTO new_ws FROM "public"."project" WHERE id = NEW.project_id;
		IF old_ws IS DISTINCT FROM new_ws THEN
			DELETE FROM "public"."task_share" WHERE task_id = OLD.id;
		END IF;
	END IF;
	RETURN NEW;
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "task_detach_shares_on_project_change_trg" ON "public"."task";--> statement-breakpoint
CREATE TRIGGER "task_detach_shares_on_project_change_trg"
BEFORE UPDATE OF "project_id" ON "public"."task"
FOR EACH ROW
EXECUTE FUNCTION "public"."detach_task_shares_on_project_change"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."detach_task_shares_on_project_workspace_change"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF OLD.workspace_id IS DISTINCT FROM NEW.workspace_id THEN
		DELETE FROM "public"."task_share" WHERE project_id = OLD.id;
	END IF;
	RETURN NEW;
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "project_detach_shares_on_workspace_change_trg" ON "public"."project";--> statement-breakpoint
CREATE TRIGGER "project_detach_shares_on_workspace_change_trg"
BEFORE UPDATE OF "workspace_id" ON "public"."project"
FOR EACH ROW
EXECUTE FUNCTION "public"."detach_task_shares_on_project_workspace_change"();--> statement-breakpoint
-- Clean up task_share rows when a workspace membership is deleted or reassigned.
CREATE OR REPLACE FUNCTION "public"."cleanup_task_shares_on_member_change"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF TG_OP = 'DELETE' OR OLD.workspace_id IS DISTINCT FROM NEW.workspace_id OR OLD.user_id IS DISTINCT FROM NEW.user_id THEN
		DELETE FROM "public"."task_share"
		WHERE workspace_id = OLD.workspace_id AND user_id = OLD.user_id;
	END IF;
	RETURN COALESCE(NEW, OLD);
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "workspace_member_cleanup_task_shares_trg" ON "public"."workspace_member";--> statement-breakpoint
CREATE TRIGGER "workspace_member_cleanup_task_shares_trg"
AFTER DELETE OR UPDATE OF "workspace_id", "user_id" ON "public"."workspace_member"
FOR EACH ROW
EXECUTE FUNCTION "public"."cleanup_task_shares_on_member_change"();