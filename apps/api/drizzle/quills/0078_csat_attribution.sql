ALTER TABLE "quills"."conversations" ADD COLUMN "csat_agent_principal_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "csat_team_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_csat_agent_fkey" FOREIGN KEY ("workspace_id","csat_agent_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("csat_agent_principal_id") ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_csat_team_fkey" FOREIGN KEY ("workspace_id","csat_team_id") REFERENCES "quills"."teams"("workspace_id","id") ON DELETE SET NULL ("csat_team_id") ON UPDATE no action NOT VALID;
--> statement-breakpoint
-- The original assignee cannot be recovered. Older ratings use assignment at upgrade.
-- Walk each workspace by primary key in batches, including unassigned rows only once.
DO $$ DECLARE
 ws text;
 last_id uuid;
 next_id uuid;
BEGIN
 FOR ws IN SELECT id FROM public.workspace ORDER BY id LOOP
  PERFORM set_config('quills.workspace_id',ws,true);
  last_id := NULL;
  LOOP
   WITH batch AS (
    SELECT id FROM quills.conversations
    WHERE workspace_id=ws AND csat_rating IS NOT NULL AND (last_id IS NULL OR id>last_id)
    ORDER BY id LIMIT 5000
   ), saved AS (
    UPDATE quills.conversations c
    SET csat_agent_principal_id=c.assigned_agent_principal_id, csat_team_id=c.assigned_team_id
    FROM batch WHERE c.workspace_id=ws AND c.id=batch.id
    RETURNING c.id
   )
   SELECT id INTO next_id FROM saved ORDER BY id DESC LIMIT 1;
   EXIT WHEN next_id IS NULL;
   last_id:=next_id;
  END LOOP;
 END LOOP;
 PERFORM set_config('quills.workspace_id','',true);
END $$;
--> statement-breakpoint
ALTER TABLE quills.conversations VALIDATE CONSTRAINT conversations_csat_agent_fkey;
--> statement-breakpoint
ALTER TABLE quills.conversations VALIDATE CONSTRAINT conversations_csat_team_fkey;
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
