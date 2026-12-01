CREATE TABLE "quills"."changelog_scope_reads" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"principal_id" uuid NOT NULL,
	"scope_key" text NOT NULL,
	"last_read_at" timestamp with time zone DEFAULT now() NOT NULL,
	"announced_at" timestamp with time zone,
	CONSTRAINT "changelog_scope_reads_pk" PRIMARY KEY("workspace_id","principal_id","scope_key")
);
--> statement-breakpoint
ALTER TABLE "quills"."changelog_scope_reads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."changelog_scope_reads" ADD CONSTRAINT "changelog_scope_reads_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."changelog_scope_reads" ADD CONSTRAINT "changelog_scope_reads_principal_fk" FOREIGN KEY ("workspace_id","principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."changelog_scope_reads" AS PERMISSIVE FOR ALL TO public USING ("quills"."changelog_scope_reads"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."changelog_scope_reads"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));
--> statement-breakpoint
ALTER TABLE "quills"."changelog_scope_reads" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
