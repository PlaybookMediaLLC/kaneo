CREATE TABLE "quills"."github_agent_intake_configs" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"kaneo_project_id" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"intake_label" text DEFAULT 'agent-ready' NOT NULL,
	"intake_assignee" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_agent_intake_configs_workspace_id_kaneo_project_id_pk" PRIMARY KEY("workspace_id","kaneo_project_id")
);
--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_configs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."github_agent_intake_runs" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"kaneo_task_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"github_issue_number" integer,
	"github_pr_number" integer,
	"github_pr_url" text,
	"status" text DEFAULT 'awaiting_runner' NOT NULL,
	"approved_by_principal_id" uuid,
	"approved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_agent_intake_runs_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "github_agent_intake_runs_status_check" CHECK ("quills"."github_agent_intake_runs"."status" IN ('awaiting_runner', 'pr_opened', 'merged', 'canceled', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_configs" ADD CONSTRAINT "github_agent_intake_configs_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_configs" ADD CONSTRAINT "github_agent_intake_configs_project_fk" FOREIGN KEY ("workspace_id","kaneo_project_id") REFERENCES "public"."project"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_runs" ADD CONSTRAINT "github_agent_intake_runs_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_runs" ADD CONSTRAINT "github_agent_intake_runs_task_fk" FOREIGN KEY ("kaneo_task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_runs" ADD CONSTRAINT "github_agent_intake_runs_approved_by_fk" FOREIGN KEY ("workspace_id","approved_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("approved_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE INDEX "github_agent_intake_configs_project_fk_idx" ON "quills"."github_agent_intake_configs" USING btree ("kaneo_project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "github_agent_intake_runs_idempotency_unique" ON "quills"."github_agent_intake_runs" USING btree ("workspace_id","kaneo_task_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "github_agent_intake_runs_active_task_unique" ON "quills"."github_agent_intake_runs" USING btree ("workspace_id","kaneo_task_id") WHERE "quills"."github_agent_intake_runs"."status" IN ('awaiting_runner', 'pr_opened');--> statement-breakpoint
CREATE INDEX "github_agent_intake_runs_task_fk_idx" ON "quills"."github_agent_intake_runs" USING btree ("kaneo_task_id");--> statement-breakpoint
CREATE INDEX "github_agent_intake_runs_approved_by_fk_idx" ON "quills"."github_agent_intake_runs" USING btree ("workspace_id","approved_by_principal_id") WHERE "quills"."github_agent_intake_runs"."approved_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."github_agent_intake_configs" AS PERMISSIVE FOR ALL TO public USING ("quills"."github_agent_intake_configs"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."github_agent_intake_configs"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."github_agent_intake_runs" AS PERMISSIVE FOR ALL TO public USING ("quills"."github_agent_intake_runs"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."github_agent_intake_runs"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));
--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_configs" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."github_agent_intake_runs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "quills"."check_agent_intake_run_task"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
	ws text;
BEGIN
	SELECT p.workspace_id INTO ws
	FROM "public"."task" t
	JOIN "public"."project" p ON p.id = t.project_id
	WHERE t.id = NEW.kaneo_task_id
	FOR SHARE OF t, p;
	IF ws IS DISTINCT FROM NEW.workspace_id THEN
		RAISE EXCEPTION 'Agent intake task must belong to the same workspace'
			USING ERRCODE = '23503';
	END IF;
	RETURN NEW;
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "quills_agent_intake_run_task_guard" ON "quills"."github_agent_intake_runs";--> statement-breakpoint
CREATE TRIGGER "quills_agent_intake_run_task_guard"
BEFORE INSERT OR UPDATE OF "workspace_id", "kaneo_task_id" ON "quills"."github_agent_intake_runs"
FOR EACH ROW
EXECUTE FUNCTION "quills"."check_agent_intake_run_task"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "quills"."detach_moved_agent_intake_links"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
	previous text := current_setting('quills.workspace_id', true);
	old_ws text;
	new_ws text;
BEGIN
	IF TG_TABLE_NAME = 'project' THEN
		IF OLD.workspace_id = NEW.workspace_id THEN
			RETURN NEW;
		END IF;
		PERFORM set_config('quills.workspace_id', OLD.workspace_id, true);
		DELETE FROM "quills"."github_agent_intake_configs" WHERE kaneo_project_id = OLD.id;
		DELETE FROM "quills"."github_agent_intake_runs"
		WHERE kaneo_task_id IN (SELECT id FROM "public"."task" WHERE project_id = OLD.id);
	ELSE
		SELECT workspace_id INTO old_ws FROM "public"."project" WHERE id = OLD.project_id;
		SELECT workspace_id INTO new_ws FROM "public"."project" WHERE id = NEW.project_id;
		IF old_ws IS DISTINCT FROM new_ws THEN
			PERFORM set_config('quills.workspace_id', old_ws, true);
			DELETE FROM "quills"."github_agent_intake_runs" WHERE kaneo_task_id = OLD.id;
		END IF;
	END IF;
	PERFORM set_config('quills.workspace_id', COALESCE(previous, ''), true);
	RETURN NEW;
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "quills_detach_project_agent_intake_trg" ON "public"."project";--> statement-breakpoint
CREATE TRIGGER "quills_detach_project_agent_intake_trg"
BEFORE UPDATE OF "workspace_id" ON "public"."project"
FOR EACH ROW
EXECUTE FUNCTION "quills"."detach_moved_agent_intake_links"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "quills_detach_task_agent_intake_trg" ON "public"."task";--> statement-breakpoint
CREATE TRIGGER "quills_detach_task_agent_intake_trg"
BEFORE UPDATE OF "project_id" ON "public"."task"
FOR EACH ROW
EXECUTE FUNCTION "quills"."detach_moved_agent_intake_links"();--> statement-breakpoint
REVOKE ALL ON FUNCTION "quills"."check_agent_intake_run_task"(), "quills"."detach_moved_agent_intake_links"() FROM PUBLIC;--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
