ALTER TABLE "quills"."segments" ADD COLUMN "next_evaluation_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quills"."segments" ADD COLUMN "last_evaluated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quills"."segments" ADD COLUMN "evaluation_status" text;--> statement-breakpoint
ALTER TABLE "quills"."segments" ADD COLUMN "evaluation_error" text;--> statement-breakpoint
ALTER TABLE "quills"."segments" ADD COLUMN "last_member_count" integer;
--> statement-breakpoint

-- Use the normal workspace policy. Existing explicitly disabled schedules stay off.
DO $$ DECLARE ws text;
BEGIN
  FOR ws IN SELECT id FROM public.workspace ORDER BY id LOOP
    PERFORM set_config('quills.workspace_id', ws, true);
    UPDATE quills.segments
      SET next_evaluation_at=now()
      WHERE workspace_id=ws AND type='dynamic' AND deleted_at IS NULL
        AND evaluation_schedule->'enabled' IS DISTINCT FROM 'false'::jsonb;
  END LOOP;
  PERFORM set_config('quills.workspace_id','',true);
END $$;
--> statement-breakpoint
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
  UNION ALL SELECT workspace_id FROM quills.segments WHERE type='dynamic' AND deleted_at IS NULL AND next_evaluation_at IS NOT NULL AND next_evaluation_at<=now()
 ) q JOIN public.workspace w ON w.id=q.workspace_id
 WHERE w.archived_at IS NULL AND q.workspace_id>after_workspace ORDER BY q.workspace_id LIMIT 100;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION quills.runnable_workspaces(text) FROM PUBLIC;--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
