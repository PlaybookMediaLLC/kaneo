CREATE TABLE "quills"."qa_evaluations" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"scorecard_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"evaluator_type" text NOT NULL,
	"evaluator_principal_id" uuid,
	"overall_score" integer NOT NULL,
	"passed" boolean NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"review_status" text DEFAULT 'open' NOT NULL,
	"criteria_scores" jsonb NOT NULL,
	"summary" text,
	"eval_case_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qa_evaluations_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "qa_evaluations_evaluator_type_check" CHECK ("quills"."qa_evaluations"."evaluator_type" IN ('ai','human')),
	CONSTRAINT "qa_evaluations_overall_score_check" CHECK ("quills"."qa_evaluations"."overall_score" >= 0 AND "quills"."qa_evaluations"."overall_score" <= 100),
	CONSTRAINT "qa_evaluations_review_status_check" CHECK ("quills"."qa_evaluations"."review_status" IN ('open','reviewed','added_to_eval','dismissed'))
);
--> statement-breakpoint
ALTER TABLE "quills"."qa_evaluations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."qa_scorecards" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"channels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"criteria" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pass_threshold" integer DEFAULT 75 NOT NULL,
	"auto_grade" boolean DEFAULT true NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_by_principal_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qa_scorecards_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "qa_scorecards_workspace_name_unique" UNIQUE("workspace_id","name"),
	CONSTRAINT "qa_scorecards_pass_threshold_check" CHECK ("quills"."qa_scorecards"."pass_threshold" >= 0 AND "quills"."qa_scorecards"."pass_threshold" <= 100)
);
--> statement-breakpoint
ALTER TABLE "quills"."qa_scorecards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."assistant_release_bundles" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"version" integer NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"rollout_percent" integer DEFAULT 0 NOT NULL,
	"snapshot_digest" text NOT NULL,
	"config_snapshot" jsonb NOT NULL,
	"eval_run_id" uuid,
	"parent_release_id" uuid,
	"created_by_principal_id" uuid,
	"published_by_principal_id" uuid,
	"published_at" timestamp with time zone,
	"rolled_back_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assistant_release_bundles_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "assistant_release_bundles_workspace_version_unique" UNIQUE("workspace_id","version"),
	CONSTRAINT "assistant_release_bundles_status_check" CHECK ("quills"."assistant_release_bundles"."status" IN ('draft','canary','live','rolled_back','archived')),
	CONSTRAINT "assistant_release_bundles_rollout_percent_check" CHECK ("quills"."assistant_release_bundles"."rollout_percent" >= 0 AND "quills"."assistant_release_bundles"."rollout_percent" <= 100)
);
--> statement-breakpoint
ALTER TABLE "quills"."assistant_release_bundles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."operator_messages" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"thread_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"author_principal_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "operator_messages_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "operator_messages_role_check" CHECK ("quills"."operator_messages"."role" IN ('user','operator'))
);
--> statement-breakpoint
ALTER TABLE "quills"."operator_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."operator_proposals" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"thread_id" uuid,
	"target_type" text NOT NULL,
	"target_id" text,
	"action" text NOT NULL,
	"title" text NOT NULL,
	"rationale" text NOT NULL,
	"diff_before" jsonb,
	"diff_after" jsonb NOT NULL,
	"evidence_refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"proposed_by_principal_id" uuid,
	"reviewed_by_principal_id" uuid,
	"review_note" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "operator_proposals_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "operator_proposals_target_type_check" CHECK ("quills"."operator_proposals"."target_type" IN ('kb_article','agent_skill','assistant_guidance')),
	CONSTRAINT "operator_proposals_action_check" CHECK ("quills"."operator_proposals"."action" IN ('create','update','disable')),
	CONSTRAINT "operator_proposals_status_check" CHECK ("quills"."operator_proposals"."status" IN ('pending','applied','rejected','superseded'))
);
--> statement-breakpoint
ALTER TABLE "quills"."operator_proposals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."operator_threads" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"title" text NOT NULL,
	"source" text DEFAULT 'web' NOT NULL,
	"external_channel_ref" text,
	"created_by_principal_id" uuid,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "operator_threads_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "operator_threads_source_check" CHECK ("quills"."operator_threads"."source" IN ('web','slack'))
);
--> statement-breakpoint
ALTER TABLE "quills"."operator_threads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."voice_call_sessions" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"channel_account_id" uuid,
	"provider" text NOT NULL,
	"external_call_id" text NOT NULL,
	"direction" text DEFAULT 'inbound' NOT NULL,
	"from_number" text NOT NULL,
	"to_number" text NOT NULL,
	"status" text DEFAULT 'ringing' NOT NULL,
	"duration_secs" integer DEFAULT 0 NOT NULL,
	"recording_url" text,
	"handoff_reason" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_call_sessions_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "voice_call_sessions_workspace_provider_external_unique" UNIQUE("workspace_id","provider","external_call_id"),
	CONSTRAINT "voice_call_sessions_provider_check" CHECK ("quills"."voice_call_sessions"."provider" IN ('twilio','sip','webrtc')),
	CONSTRAINT "voice_call_sessions_direction_check" CHECK ("quills"."voice_call_sessions"."direction" IN ('inbound','outbound')),
	CONSTRAINT "voice_call_sessions_status_check" CHECK ("quills"."voice_call_sessions"."status" IN ('ringing','in_progress','completed','handed_off','failed','no_answer')),
	CONSTRAINT "voice_call_sessions_duration_secs_check" CHECK ("quills"."voice_call_sessions"."duration_secs" >= 0)
);
--> statement-breakpoint
ALTER TABLE "quills"."voice_call_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."qa_evaluations" ADD CONSTRAINT "qa_evaluations_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."qa_evaluations" ADD CONSTRAINT "qa_evaluations_scorecard_id_fkey" FOREIGN KEY ("workspace_id","scorecard_id") REFERENCES "quills"."qa_scorecards"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."qa_evaluations" ADD CONSTRAINT "qa_evaluations_conversation_id_fkey" FOREIGN KEY ("workspace_id","conversation_id") REFERENCES "quills"."conversations"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."qa_evaluations" ADD CONSTRAINT "qa_evaluations_evaluator_principal_id_fkey" FOREIGN KEY ("workspace_id","evaluator_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("evaluator_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."qa_scorecards" ADD CONSTRAINT "qa_scorecards_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."qa_scorecards" ADD CONSTRAINT "qa_scorecards_created_by_principal_id_fkey" FOREIGN KEY ("workspace_id","created_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("created_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."assistant_release_bundles" ADD CONSTRAINT "assistant_release_bundles_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."assistant_release_bundles" ADD CONSTRAINT "assistant_release_bundles_eval_run_id_fkey" FOREIGN KEY ("workspace_id","eval_run_id") REFERENCES "quills"."ai_eval_runs"("workspace_id","id") ON DELETE SET NULL ("eval_run_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."assistant_release_bundles" ADD CONSTRAINT "assistant_release_bundles_created_by_principal_id_fkey" FOREIGN KEY ("workspace_id","created_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("created_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."assistant_release_bundles" ADD CONSTRAINT "assistant_release_bundles_published_by_principal_id_fkey" FOREIGN KEY ("workspace_id","published_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("published_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."operator_messages" ADD CONSTRAINT "operator_messages_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."operator_messages" ADD CONSTRAINT "operator_messages_thread_id_fkey" FOREIGN KEY ("workspace_id","thread_id") REFERENCES "quills"."operator_threads"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."operator_messages" ADD CONSTRAINT "operator_messages_author_principal_id_fkey" FOREIGN KEY ("workspace_id","author_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("author_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."operator_proposals" ADD CONSTRAINT "operator_proposals_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."operator_proposals" ADD CONSTRAINT "operator_proposals_thread_id_fkey" FOREIGN KEY ("workspace_id","thread_id") REFERENCES "quills"."operator_threads"("workspace_id","id") ON DELETE SET NULL ("thread_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."operator_proposals" ADD CONSTRAINT "operator_proposals_proposed_by_principal_id_fkey" FOREIGN KEY ("workspace_id","proposed_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("proposed_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."operator_proposals" ADD CONSTRAINT "operator_proposals_reviewed_by_principal_id_fkey" FOREIGN KEY ("workspace_id","reviewed_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("reviewed_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."operator_threads" ADD CONSTRAINT "operator_threads_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."operator_threads" ADD CONSTRAINT "operator_threads_created_by_principal_id_fkey" FOREIGN KEY ("workspace_id","created_by_principal_id") REFERENCES "quills"."principal"("workspace_id","id") ON DELETE SET NULL ("created_by_principal_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."voice_call_sessions" ADD CONSTRAINT "voice_call_sessions_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quills"."voice_call_sessions" ADD CONSTRAINT "voice_call_sessions_conversation_id_fkey" FOREIGN KEY ("workspace_id","conversation_id") REFERENCES "quills"."conversations"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."voice_call_sessions" ADD CONSTRAINT "voice_call_sessions_channel_account_id_fkey" FOREIGN KEY ("workspace_id","channel_account_id") REFERENCES "quills"."channel_accounts"("workspace_id","id") ON DELETE SET NULL ("channel_account_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE INDEX "qa_evaluations_workspace_conversation_idx" ON "quills"."qa_evaluations" USING btree ("workspace_id","conversation_id");--> statement-breakpoint
CREATE INDEX "qa_evaluations_workspace_flagged_created_idx" ON "quills"."qa_evaluations" USING btree ("workspace_id","flagged","created_at");--> statement-breakpoint
CREATE INDEX "qa_evaluations_workspace_scorecard_created_idx" ON "quills"."qa_evaluations" USING btree ("workspace_id","scorecard_id","created_at");--> statement-breakpoint
CREATE INDEX "qa_evaluations_evaluator_principal_fk_idx" ON "quills"."qa_evaluations" USING btree ("workspace_id","evaluator_principal_id") WHERE "quills"."qa_evaluations"."evaluator_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "qa_scorecards_created_by_principal_fk_idx" ON "quills"."qa_scorecards" USING btree ("workspace_id","created_by_principal_id") WHERE "quills"."qa_scorecards"."created_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_release_bundles_one_live_uq" ON "quills"."assistant_release_bundles" USING btree ("workspace_id") WHERE "quills"."assistant_release_bundles"."status" = 'live';--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_release_bundles_one_canary_uq" ON "quills"."assistant_release_bundles" USING btree ("workspace_id") WHERE "quills"."assistant_release_bundles"."status" = 'canary';--> statement-breakpoint
CREATE INDEX "assistant_release_bundles_eval_run_fk_idx" ON "quills"."assistant_release_bundles" USING btree ("workspace_id","eval_run_id") WHERE "quills"."assistant_release_bundles"."eval_run_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "assistant_release_bundles_created_by_principal_fk_idx" ON "quills"."assistant_release_bundles" USING btree ("workspace_id","created_by_principal_id") WHERE "quills"."assistant_release_bundles"."created_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "assistant_release_bundles_published_by_principal_fk_idx" ON "quills"."assistant_release_bundles" USING btree ("workspace_id","published_by_principal_id") WHERE "quills"."assistant_release_bundles"."published_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "operator_messages_workspace_thread_created_idx" ON "quills"."operator_messages" USING btree ("workspace_id","thread_id","created_at");--> statement-breakpoint
CREATE INDEX "operator_messages_author_principal_fk_idx" ON "quills"."operator_messages" USING btree ("workspace_id","author_principal_id") WHERE "quills"."operator_messages"."author_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "operator_proposals_workspace_status_created_idx" ON "quills"."operator_proposals" USING btree ("workspace_id","status","created_at");--> statement-breakpoint
CREATE INDEX "operator_proposals_thread_fk_idx" ON "quills"."operator_proposals" USING btree ("workspace_id","thread_id") WHERE "quills"."operator_proposals"."thread_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "operator_proposals_proposed_by_principal_fk_idx" ON "quills"."operator_proposals" USING btree ("workspace_id","proposed_by_principal_id") WHERE "quills"."operator_proposals"."proposed_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "operator_proposals_reviewed_by_principal_fk_idx" ON "quills"."operator_proposals" USING btree ("workspace_id","reviewed_by_principal_id") WHERE "quills"."operator_proposals"."reviewed_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "operator_threads_workspace_last_msg_idx" ON "quills"."operator_threads" USING btree ("workspace_id","last_message_at");--> statement-breakpoint
CREATE INDEX "operator_threads_created_by_principal_fk_idx" ON "quills"."operator_threads" USING btree ("workspace_id","created_by_principal_id") WHERE "quills"."operator_threads"."created_by_principal_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "voice_call_sessions_workspace_conversation_idx" ON "quills"."voice_call_sessions" USING btree ("workspace_id","conversation_id");--> statement-breakpoint
CREATE INDEX "voice_call_sessions_channel_account_fk_idx" ON "quills"."voice_call_sessions" USING btree ("workspace_id","channel_account_id") WHERE "quills"."voice_call_sessions"."channel_account_id" IS NOT NULL;--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."qa_evaluations" AS PERMISSIVE FOR ALL TO public USING ("quills"."qa_evaluations"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."qa_evaluations"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."qa_scorecards" AS PERMISSIVE FOR ALL TO public USING ("quills"."qa_scorecards"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."qa_scorecards"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."assistant_release_bundles" AS PERMISSIVE FOR ALL TO public USING ("quills"."assistant_release_bundles"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."assistant_release_bundles"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."operator_messages" AS PERMISSIVE FOR ALL TO public USING ("quills"."operator_messages"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."operator_messages"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."operator_proposals" AS PERMISSIVE FOR ALL TO public USING ("quills"."operator_proposals"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."operator_proposals"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."operator_threads" AS PERMISSIVE FOR ALL TO public USING ("quills"."operator_threads"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."operator_threads"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."voice_call_sessions" AS PERMISSIVE FOR ALL TO public USING ("quills"."voice_call_sessions"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."voice_call_sessions"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));
--> statement-breakpoint
ALTER TABLE "quills"."qa_evaluations" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."qa_scorecards" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."assistant_release_bundles" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."operator_messages" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."operator_proposals" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."operator_threads" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."voice_call_sessions" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
