ALTER TABLE "quills"."verified_releases" ADD COLUMN "shipped_refs" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
