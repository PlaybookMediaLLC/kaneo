CREATE TABLE "quills"."workspace_event_seq" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"last_seq" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_event_seq_workspace_id_pk" PRIMARY KEY("workspace_id")
);
--> statement-breakpoint
ALTER TABLE "quills"."workspace_event_seq" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."work_item_link" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"relation" text DEFAULT 'relates_to' NOT NULL,
	"external_state" text,
	"external_state_name" text,
	"target_is_final" boolean,
	"target_column_id" text,
	"sync_mode" text DEFAULT 'both' NOT NULL,
	"last_synced_revision" bigint,
	"last_synced_version" text,
	"synced_at" timestamp with time zone,
	"created_by_principal_id" uuid,
	"actor_type" text DEFAULT 'user' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_item_link_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "work_item_link_no_self_check" CHECK (NOT ("quills"."work_item_link"."source_type" = "quills"."work_item_link"."target_type" AND "quills"."work_item_link"."source_id" = "quills"."work_item_link"."target_id")),
	CONSTRAINT "work_item_link_source_type_check" CHECK ("quills"."work_item_link"."source_type" IN ('post', 'ticket', 'conversation', 'task', 'board', 'project', 'gh_issue', 'external')),
	CONSTRAINT "work_item_link_target_type_check" CHECK ("quills"."work_item_link"."target_type" IN ('post', 'ticket', 'conversation', 'task', 'board', 'project', 'gh_issue', 'external')),
	CONSTRAINT "work_item_link_relation_check" CHECK ("quills"."work_item_link"."relation" IN ('implements', 'duplicates', 'blocks', 'tracks', 'belongs_to', 'relates_to')),
	CONSTRAINT "work_item_link_sync_mode_check" CHECK ("quills"."work_item_link"."sync_mode" IN ('none', 'pull', 'push', 'both')),
	CONSTRAINT "work_item_link_actor_type_check" CHECK ("quills"."work_item_link"."actor_type" IN ('user', 'system', 'integration')),
	CONSTRAINT "work_item_link_symmetric_order_check" CHECK ("quills"."work_item_link"."relation" NOT IN ('duplicates', 'relates_to') OR ("quills"."work_item_link"."source_type", "quills"."work_item_link"."source_id") < ("quills"."work_item_link"."target_type", "quills"."work_item_link"."target_id"))
);
--> statement-breakpoint
ALTER TABLE "quills"."work_item_link" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."sync_ledger" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"hop_key" text NOT NULL,
	"event_id" text NOT NULL,
	"link_id" uuid,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"entity_version" text NOT NULL,
	"origin" text NOT NULL,
	"provider_ref" text,
	"direction" text NOT NULL,
	"status" text DEFAULT 'applied' NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_ledger_workspace_id_hop_key_pk" PRIMARY KEY("workspace_id","hop_key"),
	CONSTRAINT "sync_ledger_direction_check" CHECK ("quills"."sync_ledger"."direction" IN ('inbound', 'outbound', 'internal')),
	CONSTRAINT "sync_ledger_status_check" CHECK ("quills"."sync_ledger"."status" IN ('applied', 'dropped_echo', 'skipped', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "quills"."sync_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."project_status_map" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"project_id" text NOT NULL,
	"column_id" text NOT NULL,
	"post_status_id" uuid,
	"ticket_status_id" uuid,
	"sync_direction" text DEFAULT 'task_to_quills' NOT NULL,
	"multi_task_policy" text DEFAULT 'all_final' NOT NULL,
	"reopen_on_regress" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_status_map_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "project_status_map_direction_check" CHECK ("quills"."project_status_map"."sync_direction" IN ('both', 'task_to_quills', 'quills_to_task', 'none')),
	CONSTRAINT "project_status_map_multi_task_policy_check" CHECK ("quills"."project_status_map"."multi_task_policy" IN ('all_final', 'any_final'))
);
--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."events" ADD COLUMN "seq" bigint;--> statement-breakpoint
ALTER TABLE "quills"."workspace_event_seq" ADD CONSTRAINT "workspace_event_seq_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."work_item_link" ADD CONSTRAINT "work_item_link_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."work_item_link" ADD CONSTRAINT "work_item_link_created_by_fk" FOREIGN KEY ("workspace_id","created_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("created_by_principal_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."sync_ledger" ADD CONSTRAINT "sync_ledger_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."sync_ledger" ADD CONSTRAINT "sync_ledger_link_fk" FOREIGN KEY ("workspace_id","link_id") REFERENCES "quills"."work_item_link"("workspace_id","id") ON DELETE SET NULL ("link_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ADD CONSTRAINT "project_status_map_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ADD CONSTRAINT "project_status_map_column_id_column_id_fk" FOREIGN KEY ("column_id") REFERENCES "public"."column"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ADD CONSTRAINT "project_status_map_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."project"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ADD CONSTRAINT "project_status_map_post_status_fk" FOREIGN KEY ("workspace_id","post_status_id") REFERENCES "quills"."post_statuses"("workspace_id","id") ON DELETE SET NULL ("post_status_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ADD CONSTRAINT "project_status_map_ticket_status_fk" FOREIGN KEY ("workspace_id","ticket_status_id") REFERENCES "quills"."ticket_statuses"("workspace_id","id") ON DELETE SET NULL ("ticket_status_id") ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "work_item_link_unique" ON "quills"."work_item_link" USING btree ("workspace_id","relation","source_id","source_type","target_id","target_type");--> statement-breakpoint
CREATE INDEX "work_item_link_ws_source_idx" ON "quills"."work_item_link" USING btree ("workspace_id","source_type","source_id");--> statement-breakpoint
CREATE INDEX "work_item_link_ws_target_idx" ON "quills"."work_item_link" USING btree ("workspace_id","target_type","target_id");--> statement-breakpoint
CREATE INDEX "work_item_link_task_reconcile_idx" ON "quills"."work_item_link" USING btree ("workspace_id","target_id","last_synced_revision") WHERE "quills"."work_item_link"."target_type" = 'task' AND "quills"."work_item_link"."sync_mode" IN ('pull', 'both');--> statement-breakpoint
CREATE INDEX "work_item_link_created_by_principal_fk_idx" ON "quills"."work_item_link" USING btree ("workspace_id","created_by_principal_id") WHERE "quills"."work_item_link"."created_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "sync_ledger_ws_entity_created_idx" ON "quills"."sync_ledger" USING btree ("workspace_id","entity_type","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "sync_ledger_ws_provider_ref_idx" ON "quills"."sync_ledger" USING btree ("workspace_id","provider_ref","created_at") WHERE "quills"."sync_ledger"."provider_ref" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "sync_ledger_ws_created_idx" ON "quills"."sync_ledger" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE INDEX "sync_ledger_link_fk_idx" ON "quills"."sync_ledger" USING btree ("workspace_id","link_id") WHERE "quills"."sync_ledger"."link_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "project_status_map_ws_column_project_uq" ON "quills"."project_status_map" USING btree ("workspace_id","column_id","project_id");--> statement-breakpoint
CREATE INDEX "project_status_map_column_fk_idx" ON "quills"."project_status_map" USING btree ("column_id");--> statement-breakpoint
CREATE INDEX "project_status_map_ws_project_idx" ON "quills"."project_status_map" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "project_status_map_post_status_fk_idx" ON "quills"."project_status_map" USING btree ("workspace_id","post_status_id") WHERE "quills"."project_status_map"."post_status_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "project_status_map_ticket_status_fk_idx" ON "quills"."project_status_map" USING btree ("workspace_id","ticket_status_id") WHERE "quills"."project_status_map"."ticket_status_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "events_workspace_seq_uq" ON "quills"."events" USING btree ("workspace_id","seq") WHERE "quills"."events"."seq" IS NOT NULL;--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."workspace_event_seq" AS PERMISSIVE FOR ALL TO public USING ("quills"."workspace_event_seq"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."workspace_event_seq"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."work_item_link" AS PERMISSIVE FOR ALL TO public USING ("quills"."work_item_link"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."work_item_link"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."sync_ledger" AS PERMISSIVE FOR ALL TO public USING ("quills"."sync_ledger"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."sync_ledger"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."project_status_map" AS PERMISSIVE FOR ALL TO public USING ("quills"."project_status_map"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."project_status_map"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));
--> statement-breakpoint
ALTER TABLE "quills"."workspace_event_seq" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."work_item_link" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."sync_ledger" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."work_item_link" ALTER CONSTRAINT "work_item_link_created_by_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."sync_ledger" ALTER CONSTRAINT "sync_ledger_link_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ALTER CONSTRAINT "project_status_map_post_status_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."project_status_map" ALTER CONSTRAINT "project_status_map_ticket_status_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE FUNCTION quills.check_project_status_map_column() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public."column" c
    WHERE c.id = NEW.column_id AND c.project_id = NEW.project_id
  ) THEN
    RAISE EXCEPTION 'Column must belong to the mapped project';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.check_project_status_map_column() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER quills_project_status_map_column_guard
BEFORE INSERT OR UPDATE OF project_id, column_id ON quills.project_status_map
FOR EACH ROW EXECUTE FUNCTION quills.check_project_status_map_column();--> statement-breakpoint
CREATE FUNCTION quills.mirror_legacy_work_item_link() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  previous text := current_setting('quills.workspace_id', true);
  ws text;
  s_type text;
  s_id text;
  t_type text;
  t_id text;
  rel text;
  ext_state text;
  ext_state_name text;
  task_rev bigint;
  task_final boolean;
  task_col text;
  meta jsonb := '{}'::jsonb;
  actor_id uuid := NULL;
BEGIN
  IF current_setting('quills.skip_link_mirror', true) = '1' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'post_tasks' THEN
    ws := COALESCE(NEW.workspace_id, OLD.workspace_id);
    s_type := 'post';
    s_id := COALESCE(NEW.post_id, OLD.post_id)::text;
    t_type := 'task';
    t_id := COALESCE(NEW.task_id, OLD.task_id);
    rel := 'implements';
    IF TG_OP <> 'DELETE' THEN
      meta := jsonb_build_object('source', NEW.source);
      SELECT t.status_revision::bigint, coalesce(c.is_final, false), t.column_id, c.name
        INTO task_rev, task_final, task_col, ext_state_name
        FROM public.task t
        LEFT JOIN public."column" c ON c.id = t.column_id
        WHERE t.id = NEW.task_id;
    END IF;
  ELSIF TG_TABLE_NAME = 'board_projects' THEN
    ws := COALESCE(NEW.workspace_id, OLD.workspace_id);
    s_type := 'board';
    s_id := COALESCE(NEW.board_id, OLD.board_id)::text;
    t_type := 'project';
    t_id := COALESCE(NEW.project_id, OLD.project_id);
    rel := 'belongs_to';
  ELSIF TG_TABLE_NAME = 'ticket_posts' THEN
    ws := COALESCE(NEW.workspace_id, OLD.workspace_id);
    s_type := 'post';
    s_id := COALESCE(NEW.post_id, OLD.post_id)::text;
    t_type := 'ticket';
    t_id := COALESCE(NEW.ticket_id, OLD.ticket_id)::text;
    rel := 'relates_to';
    IF TG_OP <> 'DELETE' THEN
      actor_id := NEW.created_by_principal_id;
    END IF;
  ELSIF TG_TABLE_NAME = 'post_external_links' THEN
    IF COALESCE(NEW.integration_type, OLD.integration_type) = 'live_chat' THEN
      RETURN COALESCE(NEW, OLD);
    END IF;
    ws := COALESCE(NEW.workspace_id, OLD.workspace_id);
    s_type := 'post';
    s_id := COALESCE(NEW.post_id, OLD.post_id)::text;
    IF COALESCE(NEW.integration_type, OLD.integration_type) = 'github' THEN
      t_type := 'gh_issue';
      t_id := COALESCE(NEW.external_id, OLD.external_id);
    ELSE
      t_type := 'external';
      t_id := COALESCE(NEW.integration_type, OLD.integration_type) || ':' || COALESCE(NEW.external_id, OLD.external_id);
    END IF;
    rel := 'implements';
    IF TG_OP <> 'DELETE' THEN
      ext_state := NEW.remote_state;
      ext_state_name := NEW.remote_state;
      meta := jsonb_strip_nulls(jsonb_build_object(
        'integrationId', NEW.integration_id::text,
        'integrationType', NEW.integration_type,
        'externalUrl', NEW.external_url,
        'externalDisplayId', NEW.external_display_id,
        'remoteTitle', NEW.remote_title
      ));
    END IF;
  ELSIF TG_TABLE_NAME = 'ticket_external_links' THEN
    ws := COALESCE(NEW.workspace_id, OLD.workspace_id);
    s_type := 'ticket';
    s_id := COALESCE(NEW.ticket_id, OLD.ticket_id)::text;
    IF COALESCE(NEW.integration_type, OLD.integration_type) = 'github' THEN
      t_type := 'gh_issue';
      t_id := COALESCE(NEW.external_id, OLD.external_id);
    ELSE
      t_type := 'external';
      t_id := COALESCE(NEW.integration_type, OLD.integration_type) || ':' || COALESCE(NEW.external_id, OLD.external_id);
    END IF;
    rel := 'implements';
    IF TG_OP <> 'DELETE' THEN
      ext_state := NEW.remote_state;
      ext_state_name := NEW.remote_state;
      meta := jsonb_strip_nulls(jsonb_build_object(
        'integrationId', NEW.integration_id::text,
        'integrationType', NEW.integration_type,
        'externalUrl', NEW.external_url,
        'externalDisplayId', NEW.external_display_id,
        'remoteTitle', NEW.remote_title
      ));
    END IF;
  ELSE
    RETURN COALESCE(NEW, OLD);
  END IF;

  PERFORM set_config('quills.workspace_id', ws, true);
  IF TG_OP = 'DELETE' THEN
    DELETE FROM quills.work_item_link
      WHERE workspace_id = ws
        AND source_type = s_type AND source_id = s_id
        AND target_type = t_type AND target_id = t_id
        AND relation = rel;
  ELSE
    INSERT INTO quills.work_item_link (
      workspace_id, id, source_type, source_id, target_type, target_id,
      relation, external_state, external_state_name, target_is_final,
      target_column_id, sync_mode, last_synced_revision, synced_at,
      created_by_principal_id, actor_type, metadata
    ) VALUES (
      ws, gen_random_uuid(), s_type, s_id, t_type, t_id,
      rel, ext_state, ext_state_name, task_final,
      task_col, CASE WHEN rel = 'belongs_to' THEN 'none' ELSE 'both' END,
      task_rev, CASE WHEN t_type = 'task' THEN now() ELSE NULL END,
      actor_id, CASE WHEN actor_id IS NOT NULL THEN 'user' ELSE 'system' END, meta
    )
    ON CONFLICT (workspace_id, relation, source_id, source_type, target_id, target_type)
    DO UPDATE SET
      external_state = COALESCE(EXCLUDED.external_state, quills.work_item_link.external_state),
      external_state_name = COALESCE(EXCLUDED.external_state_name, quills.work_item_link.external_state_name),
      metadata = quills.work_item_link.metadata || EXCLUDED.metadata,
      updated_at = now();
  END IF;
  PERFORM set_config('quills.workspace_id', coalesce(previous, ''), true);
  RETURN COALESCE(NEW, OLD);
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.mirror_legacy_work_item_link() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER quills_mirror_post_tasks AFTER INSERT OR DELETE ON quills.post_tasks FOR EACH ROW EXECUTE FUNCTION quills.mirror_legacy_work_item_link();--> statement-breakpoint
CREATE TRIGGER quills_mirror_board_projects AFTER INSERT OR DELETE ON quills.board_projects FOR EACH ROW EXECUTE FUNCTION quills.mirror_legacy_work_item_link();--> statement-breakpoint
CREATE TRIGGER quills_mirror_ticket_posts AFTER INSERT OR DELETE ON quills.ticket_posts FOR EACH ROW EXECUTE FUNCTION quills.mirror_legacy_work_item_link();--> statement-breakpoint
CREATE TRIGGER quills_mirror_post_external_links AFTER INSERT OR UPDATE OR DELETE ON quills.post_external_links FOR EACH ROW EXECUTE FUNCTION quills.mirror_legacy_work_item_link();--> statement-breakpoint
CREATE TRIGGER quills_mirror_ticket_external_links AFTER INSERT OR UPDATE OR DELETE ON quills.ticket_external_links FOR EACH ROW EXECUTE FUNCTION quills.mirror_legacy_work_item_link();--> statement-breakpoint
LOCK TABLE public.project, public.task IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quills.detach_moved_links() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE previous text := current_setting('quills.workspace_id', true); old_ws text; new_ws text;
BEGIN
  IF TG_TABLE_NAME = 'project' THEN
    IF OLD.workspace_id = NEW.workspace_id THEN RETURN NEW; END IF;
    PERFORM set_config('quills.workspace_id', OLD.workspace_id, true);
    DELETE FROM quills.board_projects WHERE project_id = OLD.id;
    DELETE FROM quills.post_tasks WHERE task_id IN (SELECT id FROM public.task WHERE project_id = OLD.id);
    DELETE FROM quills.project_status_map WHERE project_id = OLD.id;
    DELETE FROM quills.work_item_link
      WHERE (source_type = 'project' AND source_id = OLD.id)
         OR (target_type = 'project' AND target_id = OLD.id)
         OR (target_type = 'task' AND target_id IN (SELECT id FROM public.task WHERE project_id = OLD.id))
         OR (source_type = 'task' AND source_id IN (SELECT id FROM public.task WHERE project_id = OLD.id));
  ELSE
    SELECT workspace_id INTO old_ws FROM public.project WHERE id = OLD.project_id;
    SELECT workspace_id INTO new_ws FROM public.project WHERE id = NEW.project_id;
    IF old_ws IS DISTINCT FROM new_ws THEN
      PERFORM set_config('quills.workspace_id', old_ws, true);
      DELETE FROM quills.post_tasks WHERE task_id = OLD.id;
      DELETE FROM quills.work_item_link
        WHERE (target_type = 'task' AND target_id = OLD.id)
           OR (source_type = 'task' AND source_id = OLD.id);
    END IF;
  END IF;
  PERFORM set_config('quills.workspace_id', coalesce(previous, ''), true);
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE FUNCTION quills.detach_deleted_work_item_links() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE previous text := current_setting('quills.workspace_id', true); ws text;
BEGIN
  IF TG_TABLE_NAME = 'project' THEN
    ws := OLD.workspace_id;
    PERFORM set_config('quills.workspace_id', ws, true);
    DELETE FROM quills.work_item_link
      WHERE (source_type = 'project' AND source_id = OLD.id)
         OR (target_type = 'project' AND target_id = OLD.id)
         OR (target_type = 'task' AND target_id IN (SELECT id FROM public.task WHERE project_id = OLD.id))
         OR (source_type = 'task' AND source_id IN (SELECT id FROM public.task WHERE project_id = OLD.id));
  ELSE
    SELECT workspace_id INTO ws FROM public.project WHERE id = OLD.project_id;
    IF ws IS NOT NULL THEN
      PERFORM set_config('quills.workspace_id', ws, true);
      DELETE FROM quills.work_item_link
        WHERE (target_type = 'task' AND target_id = OLD.id)
           OR (source_type = 'task' AND source_id = OLD.id);
    END IF;
  END IF;
  PERFORM set_config('quills.workspace_id', coalesce(previous, ''), true);
  RETURN OLD;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.detach_deleted_work_item_links() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER quills_detach_deleted_project_links BEFORE DELETE ON public.project FOR EACH ROW EXECUTE FUNCTION quills.detach_deleted_work_item_links();--> statement-breakpoint
CREATE TRIGGER quills_detach_deleted_task_links AFTER DELETE ON public.task FOR EACH ROW EXECUTE FUNCTION quills.detach_deleted_work_item_links();--> statement-breakpoint
DO $$
DECLARE
  ws text;
  max_seq bigint;
BEGIN
  FOR ws IN SELECT id FROM public.workspace LOOP
    PERFORM set_config('quills.workspace_id', ws, true);

    WITH numbered AS (
      SELECT id, row_number() OVER (ORDER BY id ASC) AS rn
      FROM quills.events
      WHERE workspace_id = ws AND seq IS NULL
    )
    UPDATE quills.events e
      SET seq = n.rn
      FROM numbered n
      WHERE e.workspace_id = ws AND e.id = n.id;

    SELECT coalesce(max(seq), 0) INTO max_seq FROM quills.events WHERE workspace_id = ws;
    IF max_seq > 0 THEN
      INSERT INTO quills.workspace_event_seq (workspace_id, last_seq, updated_at)
      VALUES (ws, max_seq, now())
      ON CONFLICT (workspace_id) DO UPDATE SET last_seq = greatest(quills.workspace_event_seq.last_seq, EXCLUDED.last_seq), updated_at = now();
    END IF;

    INSERT INTO quills.work_item_link (
      workspace_id, id, source_type, source_id, target_type, target_id,
      relation, external_state_name, target_is_final, target_column_id,
      sync_mode, last_synced_revision, synced_at, actor_type, metadata, created_at
    )
    SELECT
      pt.workspace_id, gen_random_uuid(), 'post', pt.post_id::text, 'task', pt.task_id,
      'implements', c.name, coalesce(c.is_final, false), t.column_id,
      'both', t.status_revision::bigint, now(), 'system',
      jsonb_build_object('source', pt.source), pt.created_at
    FROM quills.post_tasks pt
    LEFT JOIN public.task t ON t.id = pt.task_id
    LEFT JOIN public."column" c ON c.id = t.column_id
    WHERE pt.workspace_id = ws
    ON CONFLICT (workspace_id, relation, source_id, source_type, target_id, target_type) DO NOTHING;

    INSERT INTO quills.work_item_link (
      workspace_id, id, source_type, source_id, target_type, target_id,
      relation, sync_mode, actor_type, created_at
    )
    SELECT
      bp.workspace_id, gen_random_uuid(), 'board', bp.board_id::text, 'project', bp.project_id,
      'belongs_to', 'none', 'system', bp.created_at
    FROM quills.board_projects bp
    WHERE bp.workspace_id = ws
    ON CONFLICT (workspace_id, relation, source_id, source_type, target_id, target_type) DO NOTHING;

    INSERT INTO quills.work_item_link (
      workspace_id, id, source_type, source_id, target_type, target_id,
      relation, sync_mode, created_by_principal_id, actor_type, created_at
    )
    SELECT
      tp.workspace_id, gen_random_uuid(), 'post', tp.post_id::text, 'ticket', tp.ticket_id::text,
      'relates_to', 'both', tp.created_by_principal_id,
      CASE WHEN tp.created_by_principal_id IS NOT NULL THEN 'user' ELSE 'system' END, tp.created_at
    FROM quills.ticket_posts tp
    WHERE tp.workspace_id = ws
    ON CONFLICT (workspace_id, relation, source_id, source_type, target_id, target_type) DO NOTHING;

    INSERT INTO quills.work_item_link (
      workspace_id, id, source_type, source_id, target_type, target_id,
      relation, external_state, external_state_name, sync_mode, actor_type, metadata, created_at
    )
    SELECT
      pel.workspace_id, gen_random_uuid(), 'post', pel.post_id::text,
      CASE WHEN pel.integration_type = 'github' THEN 'gh_issue' ELSE 'external' END,
      CASE WHEN pel.integration_type = 'github' THEN pel.external_id ELSE pel.integration_type || ':' || pel.external_id END,
      'implements', pel.remote_state, pel.remote_state, 'both', 'integration',
      jsonb_strip_nulls(jsonb_build_object(
        'integrationId', pel.integration_id::text,
        'integrationType', pel.integration_type,
        'externalUrl', pel.external_url,
        'externalDisplayId', pel.external_display_id,
        'remoteTitle', pel.remote_title
      )),
      pel.created_at
    FROM quills.post_external_links pel
    WHERE pel.workspace_id = ws AND pel.integration_type <> 'live_chat'
    ON CONFLICT (workspace_id, relation, source_id, source_type, target_id, target_type) DO NOTHING;

    INSERT INTO quills.work_item_link (
      workspace_id, id, source_type, source_id, target_type, target_id,
      relation, external_state, external_state_name, sync_mode, actor_type, metadata, created_at
    )
    SELECT
      tel.workspace_id, gen_random_uuid(), 'ticket', tel.ticket_id::text,
      CASE WHEN tel.integration_type = 'github' THEN 'gh_issue' ELSE 'external' END,
      CASE WHEN tel.integration_type = 'github' THEN tel.external_id ELSE tel.integration_type || ':' || tel.external_id END,
      'implements', tel.remote_state, tel.remote_state, 'both', 'integration',
      jsonb_strip_nulls(jsonb_build_object(
        'integrationId', tel.integration_id::text,
        'integrationType', tel.integration_type,
        'externalUrl', tel.external_url,
        'externalDisplayId', tel.external_display_id,
        'remoteTitle', tel.remote_title
      )),
      tel.created_at
    FROM quills.ticket_external_links tel
    WHERE tel.workspace_id = ws
    ON CONFLICT (workspace_id, relation, source_id, source_type, target_id, target_type) DO NOTHING;
  END LOOP;
  PERFORM set_config('quills.workspace_id', '', true);
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quills.runnable_workspaces(after_workspace text) RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT DISTINCT q.workspace_id FROM (
  SELECT workspace_id FROM quills.job_queue WHERE queue IN ('quills.event','quills.webhook','quills.mail','quills.notification','quills.domain_check','quills.wipe','quills.transfer','quills.workflow','quills.ai') AND ((status='pending' AND run_at<=now()) OR (status='running' AND locked_until<=now()))
  UNION ALL SELECT workspace_id FROM quills.events e WHERE published_at IS NULL AND NOT EXISTS (SELECT 1 FROM quills.job_queue j WHERE j.workspace_id=e.workspace_id AND j.queue='quills.event' AND j.dedupe_key=e.event_id)
  UNION ALL SELECT workspace_id FROM quills.conversations WHERE status='snoozed' AND snoozed_until IS NOT NULL AND snoozed_until<=now()
  UNION ALL SELECT workspace_id FROM quills.conversations WHERE status='open' AND waiting_since IS NOT NULL AND promised_reply_at IS NOT NULL AND breach_update_sent_at IS NULL AND promised_reply_at<=now()
  UNION ALL SELECT workspace_id FROM quills.conversations WHERE status='open' AND solution_offered_at IS NOT NULL AND auto_close_at IS NOT NULL AND (auto_close_at<=now() OR (close_reminder_sent_at IS NULL AND auto_close_at<=now()+interval '72 hours'))
  UNION ALL SELECT workspace_id FROM quills.notification_preferences WHERE (digest_frequency='hourly' AND (digest_last_sent_at IS NULL OR digest_last_sent_at<=now()-interval '1 hour')) OR (digest_frequency='daily' AND (digest_last_sent_at IS NULL OR digest_last_sent_at<=now()-interval '24 hours'))
  UNION ALL SELECT workspace_id FROM quills.changelog_entries WHERE notified_at IS NULL AND deleted_at IS NULL AND published_at<=now() AND published_at>now()-interval '1 day'
  UNION ALL SELECT workspace_id FROM quills.status_incidents WHERE kind='maintenance' AND deleted_at IS NULL AND ((status='scheduled' AND auto_start AND scheduled_start_at<=now() AND scheduled_start_at>now()-interval '1 day') OR (status IN ('scheduled','in_progress','verifying') AND auto_complete AND scheduled_end_at<=now()))
  UNION ALL SELECT d.id FROM public.workspace d WHERE EXISTS (SELECT 1 FROM quills.audit_log a WHERE a.workspace_id=d.id AND a.event_type='post.status_changed' AND a.target_type='post' AND a.occurred_at>=(date_trunc('week', now() AT TIME ZONE 'UTC') - interval '7 days') AT TIME ZONE 'UTC' AND a.occurred_at<date_trunc('week', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AND NOT EXISTS (SELECT 1 FROM quills.kv_store k WHERE k.workspace_id=d.id AND k.workspace_key='_' AND k.key='digest:'||to_char(date_trunc('week', now() AT TIME ZONE 'UTC') - interval '7 days', 'IYYY-"W"IW') AND k.value->>'done'='true')
  UNION ALL SELECT workspace_id FROM quills.assistant_involvements WHERE status='active' AND last_assistant_answer_at<=now()-interval '24 hours'
  UNION ALL SELECT workspace_id FROM quills.assistant_web_sources WHERE enabled AND fetched_at<=now()-interval '7 days' AND updated_at<=now()-interval '1 day'
  UNION ALL SELECT workspace_id FROM quills.assistant_pending_actions WHERE status='proposed' AND expires_at<=now()
  UNION ALL SELECT workspace_id FROM quills.kb_articles WHERE deleted_at IS NULL AND stale_flagged_at IS NULL AND review_by IS NOT NULL AND review_by<=now()
  UNION ALL SELECT workspace_id FROM quills.kb_articles WHERE deleted_at IS NULL AND stale_flagged_at IS NULL AND last_reviewed_at IS NULL AND (helpful_count + not_helpful_count) >= 5 AND (not_helpful_count * 10) >= ((helpful_count + not_helpful_count) * 4)
  UNION ALL SELECT a.workspace_id FROM quills.kb_articles a JOIN quills.kb_article_feedback f ON f.workspace_id=a.workspace_id AND f.article_id=a.id WHERE a.deleted_at IS NULL AND a.stale_flagged_at IS NULL AND a.last_reviewed_at IS NOT NULL AND f.created_at > a.last_reviewed_at GROUP BY a.workspace_id, a.id HAVING count(*) >= 5 AND (count(*) FILTER (WHERE f.helpful = false) * 10) >= (count(*) * 4)
  UNION ALL SELECT l.workspace_id FROM quills.work_item_link l LEFT JOIN public.task t ON t.id = l.target_id LEFT JOIN public.project p ON p.id = t.project_id WHERE l.target_type = 'task' AND l.sync_mode IN ('pull', 'both') AND (t.id IS NULL OR p.workspace_id <> l.workspace_id OR l.last_synced_revision IS DISTINCT FROM t.status_revision)
 ) q JOIN public.workspace w ON w.id=q.workspace_id
 WHERE w.archived_at IS NULL AND q.workspace_id>after_workspace ORDER BY q.workspace_id LIMIT 100;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.runnable_workspaces(text) FROM PUBLIC;--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();

