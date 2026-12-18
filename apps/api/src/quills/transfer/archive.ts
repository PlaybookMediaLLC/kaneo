import { is, sql } from "drizzle-orm";
import { PgTable, getTableConfig } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Database } from "../../database/quills/client";
import * as schema from "../../database/quills/schema";

export const MAX_ARCHIVE_BYTES = 64 * 1024 * 1024;
export const OMITTED_TABLES = [
  "events",
  "job_queue",
  "hook_deliveries",
  "kv_store",
  "kv_set_member",
  "presence_stream",
  "rate_bucket",
  "realtime_overflow",
  "widget_origin_session",
  "widget_identified_session",
  "api_keys",
  "push_devices",
  "import_runs",
  "export_runs",
  "item_shares",
  // Private teammate preferences and unsent automation stay with their source account.
  "reply_follow_ups",
  "pending_reply_actions",
  "github_agent_intake_configs",
  "github_agent_intake_runs",
  // Scheduled S3/R2 export targets hold sealed credentials and belong to the source instance (#327).
  "export_schedules",
  "onboarding_emails",
  // A domain points at this instance and belongs to one workspace; the target sets and verifies its own.
  "custom_domains",
  // An app is bound to an API key of this instance (RFC 0001, D12); an import must not bind it again.
  "apps",
  // A cache of machine translations (RFC 0003, D10). The target translates again on request,
  // and the bounded archive keeps its room for source data.
  "content_translations",
  // Teach the AI (issue #275): derived review state that a workspace rebuilds as conversations close.
  // Approved knowledge is already an assistant snippet, which transfers.
  "ai_knowledge_suggestions",
  "ai_knowledge_questions",
  "ai_knowledge_sources",
  // #329: ephemeral export keys and compliance receipts stay on the source instance like export_runs.
  "privacy_requests",
  // #299: runtime eval runs and unapproved draft suggestions are instance-local transient state.
  "ai_eval_runs",
  "assistant_draft_replies",
  // Platform-level OAuth/integration credentials bound to this deployment (#327).
  "integration_platform_credentials",
  // Ephemeral signed magic-link access records bound to this instance's signing secret (#313).
  "request_access_links",
  // Ephemeral webhook delivery attempt logs (#330).
  "webhook_deliveries",
  // #297: operational sync ledger, per-workspace event sequence counter, and column-bound status maps.
  "sync_ledger",
  "workspace_event_seq",
  "project_status_map",
  // #301: instance-bound mailbox credentials, private shares, and transient synced drafts.
  "email_mailboxes",
  "conversation_shares",
  "conversation_drafts",
  "conversation_draft_files",
  // Runtime QA evaluations, operator chat logs, and live voice call sessions stay instance-local.
  "qa_evaluations",
  "operator_threads",
  "operator_messages",
  "voice_call_sessions",
] as const;

// Secret columns stripped from exported rows so portable archives never leak plaintext or
// deployment-bound credentials (#302, #327, #301).
const REDACTED_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  settings: ["widget_secret", "assistant_provider_secrets"],
  webhooks: ["secret"],
  integrations: ["secrets"],
  connectors: ["secrets"],
  email_sending_domains: ["pending_signing_key"],
  channel_accounts: ["config"],
  oauth_client: ["client_secret"],
  assistant_pending_actions: ["approval_token_hash"],
  conversations: ["mailbox_id"],
  conversation_messages: ["mailbox_id"],
  assistant_release_bundles: ["eval_run_id"],
  operator_proposals: ["thread_id"],
};

// Row-level filters excluding private teammate mailbox data and raw .eml blobs from workspace exports (#301).
const ARCHIVE_WHERE: Readonly<Record<string, string>> = {
  conversations: `WHERE t.visibility = 'shared'`,
  conversation_messages: `WHERE t.conversation_id IS NULL OR NOT EXISTS (SELECT 1 FROM quills.conversations c WHERE c.workspace_id = t.workspace_id AND c.id = t.conversation_id AND c.visibility = 'private')`,
  files: `WHERE t.kind <> 'raw_eml' AND (t.message_id IS NULL OR NOT EXISTS (SELECT 1 FROM quills.conversation_messages m JOIN quills.conversations c ON c.workspace_id = m.workspace_id AND c.id = m.conversation_id WHERE m.workspace_id = t.workspace_id AND m.id = t.message_id AND c.visibility = 'private'))`,
};

export const portableTables = Object.values(schema)
  .filter((value) => is(value, PgTable))
  .map((table) => ({ table, config: getTableConfig(table) }))
  .filter(
    ({ config }) =>
      !(OMITTED_TABLES as readonly string[]).includes(config.name),
  );
export const archiveSchema = z
  .object({
    format: z.literal("quills-workspace"),
    version: z.literal(1),
    origin: z.enum(["kaneo", "quackback"]),
    createdAt: z.iso.datetime(),
    sourceWorkspaceId: z.string().optional(),
    tables: z.record(z.string(), z.array(z.record(z.string(), z.json()))),
    storageKeys: z.array(z.string().min(1)),
    omittedTables: z.array(z.string()),
  })
  .strict();
export type WorkspaceArchive = z.infer<typeof archiveSchema>;
export const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

/** Reject over-budget tables in PostgreSQL before transferring row payloads. */
export function boundedArchiveQuery(select: string, remaining: number) {
  if (!Number.isSafeInteger(remaining) || remaining < 0)
    throw new Error("Invalid archive budget");
  return `WITH archive_rows AS MATERIALIZED (${select}) SELECT CASE WHEN sum(octet_length(row::text)+1) OVER () <= ${remaining} THEN row ELSE NULL END AS row FROM archive_rows`;
}

export async function exportWorkspaceArchive(
  db: Database,
  workspaceId: string,
): Promise<WorkspaceArchive> {
  const tables: WorkspaceArchive["tables"] = {};
  let size = 0;
  // shortcut: archives are bounded in memory; use a streaming format above 64 MiB.
  for (const { config } of portableTables) {
    const bigints = config.columns.filter((c) =>
      ["bigint", "bigserial"].includes(c.getSQLType()),
    );
    const extra = bigints.length
      ? ` || jsonb_build_object(${bigints.flatMap((c) => ["'" + c.name + "'", `t.${quote(c.name)}::text`]).join(",")})`
      : "";
    const redacted = REDACTED_COLUMNS[config.name];
    const strip = redacted?.length
      ? redacted.map((col) => ` - '${col}'`).join("")
      : "";
    const whereClause = ARCHIVE_WHERE[config.name] ?? "";
    const result = await db.execute<{
      row: WorkspaceArchive["tables"][string][number] | null;
    }>(
      sql.raw(
        boundedArchiveQuery(
          `SELECT (to_jsonb(t)${extra}${strip}) AS row FROM ${quote(config.schema!)}.${quote(config.name)} t ${whereClause} LIMIT 100001`,
          MAX_ARCHIVE_BYTES - size,
        ),
      ),
    );
    if (result.rows.length > 100000)
      throw new Error(`Archive row limit exceeded for ${config.name}`);
    if (result.rows.some((r) => r.row === null))
      throw new Error("Workspace archive exceeds 64 MiB");
    const rows = result.rows.map((r) => r.row!);
    size += Buffer.byteLength(JSON.stringify(rows));
    if (size > MAX_ARCHIVE_BYTES)
      throw new Error("Workspace archive exceeds 64 MiB");
    tables[config.name] = rows;
  }

  const archive: WorkspaceArchive = {
    format: "quills-workspace",
    version: 1,
    origin: "kaneo",
    createdAt: new Date().toISOString(),
    sourceWorkspaceId: workspaceId,
    tables,
    storageKeys: collectStorageKeys(tables),
    omittedTables: [...OMITTED_TABLES],
  };
  if (Buffer.byteLength(JSON.stringify(archive)) > MAX_ARCHIVE_BYTES)
    throw new Error("Workspace archive exceeds 64 MiB");
  return archive;
}

export const STORAGE_FIELDS: Record<string, string[]> = {
  settings: [
    "logo_key",
    "favicon_key",
    "header_logo_key",
    "portal_og_image_key",
    "widget_hero_key",
    "widget_icon_key",
  ],
  customer_identity: ["image_key"],
  principal: ["avatar_key"],
  files: ["storage_key"],
  assistant_documents: ["storage_key"],
  brands: ["logo_key", "dark_logo_key"],
};
export function storageValues(
  row: WorkspaceArchive["tables"][string][number],
  name: string,
) {
  const values: { object: Record<string, unknown>; field: string }[] = (
    STORAGE_FIELDS[name] ?? []
  ).map((field) => ({ object: row, field }));
  const previews =
    name === "files"
      ? [row.meta]
      : name === "conversation_messages" && Array.isArray(row.attachments)
        ? row.attachments.map((a) =>
            a && typeof a === "object" && !Array.isArray(a) ? a.preview : null,
          )
        : [];
  for (const preview of previews)
    if (preview && typeof preview === "object" && !Array.isArray(preview))
      for (const field of ["thumbKey", "renditionKey"])
        values.push({ object: preview, field });
  return values;
}
export function collectStorageKeys(tables: WorkspaceArchive["tables"]) {
  const keys = new Set<string>();
  for (const [name, rows] of Object.entries(tables))
    for (const row of rows)
      for (const { object, field } of storageValues(row, name))
        if (typeof object[field] === "string" && object[field])
          keys.add(object[field]);
  return [...keys];
}
