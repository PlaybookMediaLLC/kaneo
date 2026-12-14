-- Preserve pre-M9-01 default (false) for support modules on already-initialized workspaces
-- before labs.ts flips defaults to true for newly created workspaces.
-- Iterates per workspace under FORCE ROW LEVEL SECURITY.
DO $$ DECLARE
  ws text;
  r record;
  flags jsonb;
  next_flags jsonb;
BEGIN
  FOR ws IN SELECT id FROM public.workspace ORDER BY id LOOP
    PERFORM set_config('quills.workspace_id', ws, true);
    FOR r IN SELECT id, feature_flags FROM quills.settings WHERE workspace_id = ws LOOP
      BEGIN
        flags := COALESCE(NULLIF(r.feature_flags, '')::jsonb, '{}'::jsonb);
      EXCEPTION WHEN data_exception THEN
        flags := '{}'::jsonb;
      END;
      IF jsonb_typeof(flags) IS DISTINCT FROM 'object' THEN
        flags := '{}'::jsonb;
      END IF;
      next_flags := flags;
      IF jsonb_typeof(next_flags->'helpCenter') IS DISTINCT FROM 'boolean' THEN
        next_flags := jsonb_set(next_flags, '{helpCenter}', 'false'::jsonb, true);
      END IF;
      IF jsonb_typeof(next_flags->'supportInbox') IS DISTINCT FROM 'boolean' THEN
        next_flags := jsonb_set(next_flags, '{supportInbox}', 'false'::jsonb, true);
      END IF;
      IF jsonb_typeof(next_flags->'supportTickets') IS DISTINCT FROM 'boolean' THEN
        next_flags := jsonb_set(next_flags, '{supportTickets}', 'false'::jsonb, true);
      END IF;
      IF jsonb_typeof(next_flags->'statusPage') IS DISTINCT FROM 'boolean' THEN
        next_flags := jsonb_set(next_flags, '{statusPage}', 'false'::jsonb, true);
      END IF;
      IF next_flags IS DISTINCT FROM flags THEN
        UPDATE quills.settings
        SET feature_flags = next_flags::text
        WHERE workspace_id = ws AND id = r.id;
      END IF;
    END LOOP;
  END LOOP;
  PERFORM set_config('quills.workspace_id', '', true);
END $$;
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
