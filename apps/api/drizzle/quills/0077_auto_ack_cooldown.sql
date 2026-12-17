-- Startup builds email_log_auto_ack_address_idx concurrently via schema-ops.ts, including
-- recovery of interrupted builds. The index is optional to correctness during rollout.
SELECT quills_migrations.capture_schema_manifest();
