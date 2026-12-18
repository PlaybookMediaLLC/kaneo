import { metrics } from "@opentelemetry/api";
import * as Sentry from "@sentry/node";
import { emitOtelLog } from "../otel";
import { classifyApiError } from "../otel-errors";
import { config } from "dotenv-mono";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import {
  accountTableRelations,
  activityTableRelations,
  apikeyTableRelations,
  assetTableRelations,
  columnTableRelations,
  commentTableRelations,
  customFieldDefinitionTableRelations,
  customFieldValueTableRelations,
  externalLinkTableRelations,
  githubIntegrationTableRelations,
  integrationTableRelations,
  invitationTableRelations,
  labelTableRelations,
  notificationTableRelations,
  projectTableRelations,
  sessionTableRelations,
  taskRelationTableRelations,
  taskReminderSentTableRelations,
  taskTableRelations,
  teamMemberTableRelations,
  teamTableRelations,
  timeEntryTableRelations,
  userNotificationPreferenceTableRelations,
  userNotificationWorkspaceProjectTableRelations,
  userNotificationWorkspaceRuleTableRelations,
  userTableRelations,
  verificationTableRelations,
  workflowRuleTableRelations,
  workspaceRoleTableRelations,
  workspaceTableRelations,
  workspaceUserTableRelations,
} from "./relations";
import { resolveDatabasePoolTimeouts } from "./pool-config";
import { resolveDatabaseConfig } from "./resolve-database-url";
import {
  dataMigrationTable,
  storageCleanupTable,
  accountTable,
  activityTable,
  adminAuditLogTable,
  instanceRoleTable,
  instanceSettingsTable,
  instanceWebhookTable,
  instanceWebhookDeliveryTable,
  apikeyTable,
  assetTable,
  billingAiCreditLedgerTable,
  billingEventTable,
  billingReminderSentTable,
  calendarFeedTable,
  columnTable,
  commentTable,
  customFieldDefinitionTable,
  customFieldValueTable,
  detachedGithubIssueTable,
  deviceCodeTable,
  externalLinkTable,
  githubImportTable,
  tangledIntegrationStateTable,
  tangledTaskOwnershipTable,
  githubIntegrationTable,
  importRunTable,
  integrationTable,
  invitationTable,
  jobLeaseTable,
  labelDeletionTable,
  labelTable,
  mcpOauthStateTable,
  notificationTable,
  pluginStorageTable,
  projectTable,
  sessionTable,
  passkeyTable,
  twoFactorTable,
  taskRelationTable,
  taskReminderSentTable,
  taskShareTable,
  taskTable,
  teamMemberTable,
  teamTable,
  timeEntryTable,
  trialGrantTable,
  userAvatarTable,
  userNotificationPreferenceTable,
  userNotificationWorkspaceProjectTable,
  userNotificationWorkspaceRuleTable,
  userTable,
  verificationTable,
  workflowRuleTable,
  workspaceBillingTable,
  workspaceOwnershipTransferTable,
  workspacePluginTable,
  workspaceRoleTable,
  workspaceMemberAccessTable,
  workspaceMemberProjectTable,
  workspaceTable,
  workspaceUserTable,
} from "./schema";

config();

export const schema = {
  passkeyTable,
  dataMigrationTable,
  storageCleanupTable,
  accountTable,
  adminAuditLogTable,
  instanceRoleTable,
  instanceSettingsTable,
  instanceWebhookTable,
  instanceWebhookDeliveryTable,
  assetTable,
  activityTable,
  apikeyTable,
  billingReminderSentTable,
  billingAiCreditLedgerTable,
  billingEventTable,
  calendarFeedTable,
  workspaceBillingTable,
  workspaceOwnershipTransferTable,
  columnTable,
  commentTable,
  detachedGithubIssueTable,
  deviceCodeTable,
  externalLinkTable,
  githubIntegrationTable,
  githubImportTable,
  tangledIntegrationStateTable,
  tangledTaskOwnershipTable,
  importRunTable,
  integrationTable,
  invitationTable,
  jobLeaseTable,
  labelDeletionTable,
  labelTable,
  mcpOauthStateTable,
  notificationTable,
  pluginStorageTable,
  projectTable,
  sessionTable,
  twoFactorTable,
  taskRelationTable,
  taskReminderSentTable,
  taskShareTable,
  taskTable,
  teamMemberTable,
  teamTable,
  timeEntryTable,
  trialGrantTable,
  userTable,
  userAvatarTable,
  userNotificationPreferenceTable,
  userNotificationWorkspaceProjectTable,
  userNotificationWorkspaceRuleTable,
  verificationTable,
  workflowRuleTable,
  workspacePluginTable,
  workspaceRoleTable,
  workspaceMemberAccessTable,
  workspaceMemberProjectTable,
  workspaceTable,
  workspaceUserTable,
  accountTableRelations,
  assetTableRelations,
  activityTableRelations,
  apikeyTableRelations,
  columnTableRelations,
  commentTableRelations,
  externalLinkTableRelations,
  githubIntegrationTableRelations,
  integrationTableRelations,
  invitationTableRelations,
  labelTableRelations,
  notificationTableRelations,
  projectTableRelations,
  sessionTableRelations,
  taskRelationTableRelations,
  taskReminderSentTableRelations,
  taskTableRelations,
  teamMemberTableRelations,
  teamTableRelations,
  timeEntryTableRelations,
  userTableRelations,
  userNotificationPreferenceTableRelations,
  userNotificationWorkspaceProjectTableRelations,
  userNotificationWorkspaceRuleTableRelations,
  verificationTableRelations,
  workflowRuleTableRelations,
  workspaceRoleTableRelations,
  workspaceTableRelations,
  workspaceUserTableRelations,
  customFieldDefinitionTable,
  customFieldValueTable,
  customFieldDefinitionTableRelations,
  customFieldValueTableRelations,
};

type DatabaseInstance = ReturnType<typeof drizzle<typeof schema>>;

let pool: Pool | undefined;
let dbInstance: DatabaseInstance | undefined;

function registerDatabasePoolTelemetry(activePool: Pool): void {
  const meter = metrics.getMeter("albus-api");
  meter
    .createObservableGauge("albus.db.pool.total", {
      description: "Total clients currently open in the PostgreSQL pool",
    })
    .addCallback((obs) => obs.observe(activePool.totalCount));
  meter
    .createObservableGauge("albus.db.pool.idle", {
      description: "Idle clients in the PostgreSQL pool",
    })
    .addCallback((obs) => obs.observe(activePool.idleCount));
  meter
    .createObservableGauge("albus.db.pool.waiting", {
      description: "Queued callers waiting for a PostgreSQL pool client",
    })
    .addCallback((obs) => obs.observe(activePool.waitingCount));

  // Prevent unhandled 'error' events on idle pool clients from crashing the process.
  activePool.on("error", (error) => {
    const classified = classifyApiError(error);
    emitOtelLog("error", "db.pool.idle_error", {
      error_type: classified.errorType,
      error_category: classified.errorCategory,
      pg_code: classified.pgCode,
      retryable: classified.retryable,
    });
    console.error("Unexpected PostgreSQL pool error on idle client:", error);
    Sentry.captureException(error);
  });
}

export function getDatabasePool(): Pool {
  if (!pool) {
    const config = resolveDatabaseConfig();
    const isMigrateMode = process.argv.includes("--migrate");
    const timeouts = resolveDatabasePoolTimeouts();
    const poolConfig: PoolConfig = {
      connectionString: config.connectionString,
      // Fail fast when Railway's internal network is slow rather than hanging
      // indefinitely and blocking every API request.
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: config.poolMax,
    };
    if (!isMigrateMode) {
      if (timeouts.statementTimeoutMs > 0) {
        poolConfig.statement_timeout = timeouts.statementTimeoutMs;
      }
      if (timeouts.lockTimeoutMs > 0) {
        poolConfig.lock_timeout = timeouts.lockTimeoutMs;
      }
      if (timeouts.idleInTransactionSessionTimeoutMs > 0) {
        poolConfig.idle_in_transaction_session_timeout =
          timeouts.idleInTransactionSessionTimeoutMs;
      }
    }

    pool = new Pool(poolConfig);
    registerDatabasePoolTelemetry(pool);
  }

  return pool;
}

export function getDatabase(): DatabaseInstance {
  if (!dbInstance) {
    dbInstance = drizzle(getDatabasePool(), {
      schema,
    });
  }

  return dbInstance;
}

const db = new Proxy({} as DatabaseInstance, {
  get(_target, property, receiver) {
    const value = Reflect.get(getDatabase(), property, receiver);

    if (typeof value === "function") {
      return value.bind(getDatabase());
    }

    return value;
  },
});

export default db;
