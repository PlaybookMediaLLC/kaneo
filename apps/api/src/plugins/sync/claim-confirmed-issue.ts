import { and, eq, inArray, or } from "drizzle-orm";
import type db from "../../database";
import {
  externalLinkTable,
  integrationTable,
  jobLeaseTable,
} from "../../database/schema";
import {
  exportIntentKey,
  exportTextKey,
  issueCreationScope,
} from "./issue-creation-scope";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function loadIntegrationScope(tx: Transaction, integrationId: string) {
  const [binding] = await tx
    .select({
      projectId: integrationTable.projectId,
      provider: integrationTable.type,
      config: integrationTable.config,
    })
    .from(integrationTable)
    .where(eq(integrationTable.id, integrationId))
    .for("no key update");
  if (!binding) throw new Error("Issue integration is unavailable");
  // An already accepted POST must still be recorded if an admin paused sync.
  // The caller marks the link paused before any subsequent provider writes.
  return issueCreationScope(
    binding.projectId,
    JSON.parse(binding.config),
    binding.provider,
  );
}

async function ensureNoExistingIssueLink(
  tx: Transaction,
  integrationId: string,
  taskId: string,
  externalId: string,
) {
  const conflict = await tx.query.externalLinkTable.findFirst({
    columns: { id: true },
    where: and(
      eq(externalLinkTable.integrationId, integrationId),
      eq(externalLinkTable.resourceType, "issue"),
      or(
        eq(externalLinkTable.taskId, taskId),
        eq(externalLinkTable.externalId, externalId),
      ),
    ),
  });
  if (conflict) throw new Error("Issue or task is already linked");
}

// Match the importers' integration-before-task lock order. Removing the
// receipt and inserting its link must either both commit or both roll back.
export async function claimConfirmedIssue(
  tx: Transaction,
  {
    taskId,
    integrationId,
    externalId,
  }: {
    taskId: string;
    integrationId: string;
    externalId: string;
  },
) {
  const scope = await loadIntegrationScope(tx, integrationId);
  const [receipt] = await tx
    .delete(jobLeaseTable)
    .where(
      and(
        eq(jobLeaseTable.name, exportIntentKey(integrationId, taskId, scope)),
        eq(jobLeaseTable.owner, externalId),
      ),
    )
    .returning({ name: jobLeaseTable.name });
  if (!receipt) throw new Error("Issue creation receipt no longer matches");

  await ensureNoExistingIssueLink(tx, integrationId, taskId, externalId);
  await tx
    .delete(jobLeaseTable)
    .where(
      inArray(jobLeaseTable.name, [
        exportTextKey(receipt.name),
        `sync-open:${integrationId}:${externalId}`,
      ]),
    );
  return scope;
}
