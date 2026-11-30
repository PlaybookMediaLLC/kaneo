CREATE INDEX "import_run_user_id_idx" ON "import_run" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "tangled_task_ownership_integration_id_idx" ON "tangled_task_ownership" USING btree ("integration_id");--> statement-breakpoint
CREATE INDEX "user_admin_role_idx" ON "user" USING btree ("id") WHERE 'admin' = ANY(string_to_array("user"."role", ','));--> statement-breakpoint
CREATE INDEX "workspace_member_project_userId_idx" ON "workspace_member_project" USING btree ("user_id");