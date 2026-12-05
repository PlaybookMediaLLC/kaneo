ALTER TABLE "quills"."settings" ADD COLUMN "widget_icon_key" text;--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD COLUMN "dkim_selector" text;--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD COLUMN "provider" text;--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD COLUMN "provider_region" text;--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD COLUMN "provider_ref" text;--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD COLUMN "failure_reason" text;--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD COLUMN "failing_since" timestamp with time zone;--> statement-breakpoint

-- Deduplicate per-team case/trailing-dot variants and normalize domains per workspace before platform-wide verified-domain dedup.
DO $$ DECLARE ws text; rec record; BEGIN
  FOR ws IN SELECT id FROM public.workspace ORDER BY id LOOP
    PERFORM set_config('quills.workspace_id', ws, true);
    FOR rec IN
      WITH ranked AS (
        SELECT
          id,
          first_value(id) OVER (
            PARTITION BY owning_team_id, lower(trim(rtrim(trim(domain), '.')))
            ORDER BY (status = 'verified') DESC, verified_at ASC NULLS LAST, created_at ASC, id ASC
          ) AS winner_id,
          row_number() OVER (
            PARTITION BY owning_team_id, lower(trim(rtrim(trim(domain), '.')))
            ORDER BY (status = 'verified') DESC, verified_at ASC NULLS LAST, created_at ASC, id ASC
          ) AS rn
        FROM quills.email_sending_domains
        WHERE workspace_id = ws
      )
      SELECT id, winner_id FROM ranked WHERE rn > 1
    LOOP
      UPDATE quills.channel_accounts
        SET sending_domain_id = rec.winner_id
        WHERE workspace_id = ws AND sending_domain_id = rec.id;
      DELETE FROM quills.email_sending_domains
        WHERE workspace_id = ws AND id = rec.id;
    END LOOP;

    UPDATE quills.email_sending_domains
      SET domain = lower(trim(rtrim(trim(domain), '.')))
      WHERE workspace_id = ws AND domain <> lower(trim(rtrim(trim(domain), '.')));
    UPDATE quills.email_sending_domains
      SET status = 'pending', verified_at = NULL
      WHERE workspace_id = ws AND status = 'verified' AND verified_at IS NULL;
  END LOOP;
  PERFORM set_config('quills.workspace_id', '', true);
END $$;--> statement-breakpoint

-- Allow platform-level read on email_sending_domains for global dedup and runnable_workspaces under FORCE RLS.
DO $$ BEGIN
  EXECUTE format('CREATE POLICY platform_sending_domain_read ON quills.email_sending_domains FOR SELECT TO %I USING (true)', current_user);
END $$;--> statement-breakpoint

-- Resolve cross-workspace duplicate verified claims by earliest verified_at.
DO $$ DECLARE seen_domains text[] := ARRAY[]::text[]; rec record; BEGIN
  PERFORM set_config('quills.workspace_id', '', true);
  FOR rec IN
    SELECT id, workspace_id, domain FROM quills.email_sending_domains
    WHERE status = 'verified'
    ORDER BY verified_at ASC, created_at ASC, id ASC
  LOOP
    IF rec.domain = ANY(seen_domains) THEN
      PERFORM set_config('quills.workspace_id', rec.workspace_id, true);
      UPDATE quills.email_sending_domains
        SET status = 'failed', verified_at = NULL, failure_reason = 'claimed_elsewhere'
        WHERE workspace_id = rec.workspace_id AND id = rec.id;
    ELSE
      seen_domains := array_append(seen_domains, rec.domain);
    END IF;
  END LOOP;
  PERFORM set_config('quills.workspace_id', '', true);
END $$;--> statement-breakpoint

CREATE UNIQUE INDEX "email_sending_domains_verified_domain_unique" ON "quills"."email_sending_domains" USING btree ("domain") WHERE "quills"."email_sending_domains"."status" = 'verified';--> statement-breakpoint
CREATE INDEX "email_sending_domains_check_due_idx" ON "quills"."email_sending_domains" USING btree ("workspace_id","last_checked_at") WHERE ("quills"."email_sending_domains"."status" = 'pending' AND "quills"."email_sending_domains"."auto_check_until" IS NOT NULL) OR "quills"."email_sending_domains"."status" = 'verified';--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD CONSTRAINT "email_sending_domains_status_check" CHECK ("quills"."email_sending_domains"."status" IN ('pending', 'verified', 'failed'));--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD CONSTRAINT "email_sending_domains_verified_at_check" CHECK ("quills"."email_sending_domains"."status" <> 'verified' OR "quills"."email_sending_domains"."verified_at" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD CONSTRAINT "email_sending_domains_provider_check" CHECK ("quills"."email_sending_domains"."provider" IS NULL OR "quills"."email_sending_domains"."provider" IN ('ses', 'resend', 'smtp', 'dns_only'));--> statement-breakpoint
ALTER TABLE "quills"."email_sending_domains" ADD CONSTRAINT "email_sending_domains_domain_normalized_check" CHECK ("quills"."email_sending_domains"."domain" = lower("quills"."email_sending_domains"."domain") AND right("quills"."email_sending_domains"."domain", 1) <> '.' AND char_length("quills"."email_sending_domains"."domain") BETWEEN 3 AND 253);--> statement-breakpoint

-- Register settings.widget_icon_key in the shared storage lifecycle (based on 0062_privacy_built_in.sql).
CREATE OR REPLACE FUNCTION quills.storage_keys(table_name text, record jsonb) RETURNS SETOF text
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT DISTINCT key FROM (
    SELECT record ->> field AS key FROM unnest(CASE table_name
      WHEN 'customer_identity' THEN ARRAY['image_key']
      WHEN 'settings' THEN ARRAY['logo_key','favicon_key','header_logo_key','portal_og_image_key','widget_hero_key','widget_icon_key']
      WHEN 'principal' THEN ARRAY['avatar_key']
      WHEN 'files' THEN ARRAY['storage_key']
      WHEN 'assistant_documents' THEN ARRAY['storage_key']
      WHEN 'export_runs' THEN ARRAY['s3_key']
      WHEN 'brands' THEN ARRAY['logo_key','dark_logo_key']
      WHEN 'privacy_requests' THEN ARRAY['export_s3_key'] ELSE ARRAY[]::text[] END) field
    UNION ALL SELECT record->'meta'->>field FROM unnest(ARRAY['thumbKey','renditionKey']) field WHERE table_name='files'
    UNION ALL SELECT attachment->'preview'->>field
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(record->'attachments')='array' THEN record->'attachments' ELSE '[]'::jsonb END) attachment,
      unnest(ARRAY['thumbKey','renditionKey']) field WHERE table_name='conversation_messages'
  ) keys WHERE key IS NOT NULL AND key <> '';
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quills.storage_references() RETURNS TABLE(workspace_id text, object_key text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT t.workspace_id, quills.storage_keys('customer_identity',jsonb_build_object('image_key',t.image_key)) FROM quills.customer_identity t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('settings',jsonb_build_object('logo_key',t.logo_key,'favicon_key',t.favicon_key,'header_logo_key',t.header_logo_key,'portal_og_image_key',t.portal_og_image_key,'widget_hero_key',t.widget_hero_key,'widget_icon_key',t.widget_icon_key)) FROM quills.settings t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('principal',jsonb_build_object('avatar_key',t.avatar_key)) FROM quills.principal t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('files',jsonb_build_object('storage_key',t.storage_key,'meta',t.meta)) FROM quills.files t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('assistant_documents',jsonb_build_object('storage_key',t.storage_key)) FROM quills.assistant_documents t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('export_runs',jsonb_build_object('s3_key',t.s3_key)) FROM quills.export_runs t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('brands',jsonb_build_object('logo_key',t.logo_key,'dark_logo_key',t.dark_logo_key)) FROM quills.brands t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('privacy_requests',jsonb_build_object('export_s3_key',t.export_s3_key)) FROM quills.privacy_requests t
  UNION ALL SELECT t.workspace_id, quills.storage_keys('conversation_messages',jsonb_build_object('attachments',t.attachments)) FROM quills.conversation_messages t;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quills.storage_keys_for_workspace(ws text) RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT DISTINCT key FROM (
 SELECT quills.storage_keys('customer_identity',jsonb_build_object('image_key',image_key)) key FROM quills.customer_identity WHERE workspace_id=ws
 UNION ALL SELECT quills.storage_keys('settings',jsonb_build_object('logo_key',logo_key,'favicon_key',favicon_key,'header_logo_key',header_logo_key,'portal_og_image_key',portal_og_image_key,'widget_hero_key',widget_hero_key,'widget_icon_key',widget_icon_key)) FROM quills.settings WHERE workspace_id=ws
 UNION ALL SELECT avatar_key FROM quills.principal WHERE workspace_id=ws
 UNION ALL SELECT quills.storage_keys('files',jsonb_build_object('storage_key',storage_key,'meta',meta)) FROM quills.files WHERE workspace_id=ws
 UNION ALL SELECT storage_key FROM quills.assistant_documents WHERE workspace_id=ws
 UNION ALL SELECT s3_key FROM quills.export_runs WHERE workspace_id=ws
 UNION ALL SELECT quills.storage_keys('brands',jsonb_build_object('logo_key',logo_key,'dark_logo_key',dark_logo_key)) FROM quills.brands WHERE workspace_id=ws
 UNION ALL SELECT export_s3_key FROM quills.privacy_requests WHERE workspace_id=ws
 UNION ALL SELECT quills.storage_keys('conversation_messages',jsonb_build_object('attachments',attachments)) FROM quills.conversation_messages WHERE workspace_id=ws
 ) refs WHERE key IS NOT NULL AND key<>'';
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quills.storage_object_is_referenced(key text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS (
 SELECT 1 FROM quills.customer_identity WHERE image_key=key
 UNION ALL SELECT 1 FROM quills.settings WHERE logo_key=key OR favicon_key=key OR header_logo_key=key OR portal_og_image_key=key OR widget_hero_key=key OR widget_icon_key=key
 UNION ALL SELECT 1 FROM quills.principal WHERE avatar_key=key
 UNION ALL SELECT 1 FROM quills.files WHERE storage_key=key OR meta->>'thumbKey'=key OR meta->>'renditionKey'=key
 UNION ALL SELECT 1 FROM quills.assistant_documents WHERE storage_key=key
 UNION ALL SELECT 1 FROM quills.export_runs WHERE s3_key=key
 UNION ALL SELECT 1 FROM quills.brands WHERE logo_key=key OR dark_logo_key=key
 UNION ALL SELECT 1 FROM quills.privacy_requests WHERE export_s3_key=key
 UNION ALL SELECT 1 FROM quills.conversation_messages WHERE attachments @> jsonb_build_array(jsonb_build_object('preview',jsonb_build_object('thumbKey',key))) OR attachments @> jsonb_build_array(jsonb_build_object('preview',jsonb_build_object('renditionKey',key)))
 );
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.storage_keys(text,jsonb),quills.storage_references(),quills.storage_keys_for_workspace(text),quills.storage_object_is_referenced(text) FROM PUBLIC;--> statement-breakpoint

-- Allow runnable_workspaces to detect pending & periodic re-check sending domains under FORCE RLS.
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
  UNION ALL SELECT workspace_id FROM quills.email_sending_domains WHERE (status='pending' AND auto_check_until IS NOT NULL AND auto_check_until>now() AND (last_checked_at IS NULL OR last_checked_at<=now()-interval '10 minutes')) OR (status='verified' AND (last_checked_at IS NULL OR last_checked_at<=now()-interval '24 hours'))
 ) q JOIN public.workspace w ON w.id=q.workspace_id
 WHERE w.archived_at IS NULL AND q.workspace_id>after_workspace ORDER BY q.workspace_id LIMIT 100;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.runnable_workspaces(text) FROM PUBLIC;--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
