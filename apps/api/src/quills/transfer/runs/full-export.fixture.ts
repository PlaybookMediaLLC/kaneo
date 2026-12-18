import { exportSchedules } from "../../../database/quills/schema/export-runs";
import { fixture, type ContractEnv } from "../../framework/contract";
import { sealCredentials } from "../../framework/integration-config";

process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ||= "quills-contract-test-key";

export const exportQuillsWorkspaceZip = fixture({
  seed: async () => ({}),
  valid: () => ({ body: { format: "zip" as const } }),
});

const SEED_TABLES = new Set([
  "settings",
  "principal",
  "roles",
  "permissions",
  "role_permissions",
  "principal_role_assignments",
  "post_statuses",
  "ticket_statuses",
  "agent_decline_topics",
]);

async function clearSeededStorageKeys(env: ContractEnv) {
  const { eq } = await import("drizzle-orm");
  const { principal, settings } =
    await import("../../../database/quills/schema/auth");
  await env.db
    .update(settings)
    .set({
      logoKey: null,
      faviconKey: null,
      headerLogoKey: null,
      portalOgImageKey: null,
      widgetHeroKey: null,
      widgetIconKey: null,
    })
    .where(eq(settings.workspaceId, env.a));
  await env.db
    .update(principal)
    .set({ avatarKey: null })
    .where(eq(principal.workspaceId, env.a));
}

async function clearWorkspaceForImport(env: ContractEnv) {
  const { and, eq, isNull, notInArray, or, sql } = await import("drizzle-orm");
  const { portableTables } = await import("../archive");
  const { principal } = await import("../../../database/quills/schema/auth");
  const { workspaceUserTable } = await import("../../../database/schema");
  const tablesToClear = [
    "export_runs",
    "import_runs",
    "events",
    "job_queue",
    "reply_follow_ups",
    ...[...portableTables]
      .reverse()
      .map(({ config }) => config.name)
      .filter((name) => !SEED_TABLES.has(name)),
  ];
  const safeWs = env.a.replace(/'/g, "''");
  const safeList = tablesToClear
    .map((name) => `'${name.replace(/'/g, "''")}'`)
    .join(", ");
  await env.db.execute(
    sql.raw(
      `DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY[${safeList}]::text[] LOOP EXECUTE format('DELETE FROM quills.%I WHERE workspace_id = %L', t, '${safeWs}'); END LOOP; END $$;`,
    ),
  );
  const activeMembers = (await env.db
    .select({ userId: workspaceUserTable.userId })
    .from(workspaceUserTable)
    .where(eq(workspaceUserTable.workspaceId, env.a))) as Array<{
    userId: string;
  }>;
  const activeIds = activeMembers.map((m) => m.userId);
  if (activeIds.length > 0) {
    await env.db
      .delete(principal)
      .where(
        and(
          eq(principal.workspaceId, env.a),
          or(
            isNull(principal.kaneoUserId),
            notInArray(principal.kaneoUserId, activeIds),
          ),
        ),
      );
  }
  await clearSeededStorageKeys(env);
}

export const importQuillsWorkspaceZip = fixture({
  seed: async (env) => {
    const { exportWorkspaceZipBundle } = await import("../zip-bundle");
    await clearWorkspaceForImport(env);
    const bundle = await env.scoped(env.a, (db) =>
      exportWorkspaceZipBundle(db, env.a),
    );
    return { zipBase64: Buffer.from(bundle.zip).toString("base64") };
  },
  valid: ({ zipBase64 }) => ({ body: { zipBase64, dryRun: true } }),
});

export const getQuillsExportSchedule = fixture({
  seed: async () => ({}),
  valid: () => ({}),
});

export const setQuillsExportSchedule = fixture({
  seed: async () => ({}),
  valid: () => ({
    body: {
      enabled: true,
      cadence: "weekly" as const,
      destinationEndpoint: "https://s3.us-east-1.amazonaws.com",
      bucket: "acme-backups",
      prefix: "acme/",
      region: "us-east-1",
      accessKey: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    },
  }),
});

export const deleteQuillsExportSchedule = fixture({
  seed: async (env) => {
    await env.scoped(env.a, (db) =>
      db
        .insert(exportSchedules)
        .values({
          enabled: true,
          cadence: "weekly",
          destinationEndpoint: "https://s3.us-east-1.amazonaws.com",
          bucket: "acme-backups",
          prefix: "acme/",
          region: "us-east-1",
          sealedCredentials: sealCredentials({
            accessKeyId: "AKIAIOSFODNN7EXAMPLE",
            secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
          }),
        })
        .onConflictDoNothing(),
    );
    return {};
  },
  valid: () => ({}),
});
