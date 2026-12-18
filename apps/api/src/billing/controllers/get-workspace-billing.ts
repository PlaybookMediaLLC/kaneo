import { and, desc, eq, isNotNull, min } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  billingAiCreditLedgerTable,
  trialGrantTable,
  userTable,
  workspaceBillingTable,
  workspaceTable,
  workspaceUserTable,
} from "../../database/schema";
import { foundingCutoff, isBillingEnabled, trialDays } from "../config";
import {
  ACTIVE_ENTITLEMENT_STATUSES,
  PAID_THROUGH_PERIOD_STATUSES,
} from "../subscription-state";
import { hashTrialEmail } from "../trial-identity";
import { getPlanAiReplyLimit, getPlanMemberLimit } from "./ai-quota";

export async function resolveTrialEndsAt(
  workspaceId: string,
): Promise<Date | null> {
  const [owner] = await db
    .select({
      userId: workspaceUserTable.userId,
      email: userTable.email,
    })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(userTable.id, workspaceUserTable.userId))
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.role, "owner"),
      ),
    )
    .limit(1);

  if (owner) {
    const [earlier] = await db
      .select({ trialEndsAt: min(workspaceBillingTable.trialEndsAt) })
      .from(workspaceBillingTable)
      .innerJoin(
        workspaceUserTable,
        eq(workspaceUserTable.workspaceId, workspaceBillingTable.workspaceId),
      )
      .where(
        and(
          eq(workspaceUserTable.userId, owner.userId),
          eq(workspaceUserTable.role, "owner"),
          isNotNull(workspaceBillingTable.trialEndsAt),
        ),
      );

    if (earlier?.trialEndsAt) {
      return new Date(earlier.trialEndsAt);
    }

    return claimTrial(owner.email);
  }

  return new Date(Date.now() + trialDays() * 24 * 60 * 60 * 1000);
}

async function claimTrial(email: string): Promise<Date> {
  const emailHash = hashTrialEmail(email);
  const trialEndsAt = new Date(Date.now() + trialDays() * 24 * 60 * 60 * 1000);

  const [claimed] = await db
    .insert(trialGrantTable)
    .values({ emailHash, trialEndsAt })
    .onConflictDoNothing({ target: trialGrantTable.emailHash })
    .returning({ trialEndsAt: trialGrantTable.trialEndsAt });

  if (claimed) {
    return claimed.trialEndsAt;
  }

  const [granted] = await db
    .select({ trialEndsAt: trialGrantTable.trialEndsAt })
    .from(trialGrantTable)
    .where(eq(trialGrantTable.emailHash, emailHash))
    .limit(1);

  return granted?.trialEndsAt ?? trialEndsAt;
}

export async function getOrCreateWorkspaceBilling(workspaceId: string) {
  const [existing] = await db
    .select()
    .from(workspaceBillingTable)
    .where(eq(workspaceBillingTable.workspaceId, workspaceId));

  if (existing) {
    return existing;
  }

  const workspace = await db.query.workspaceTable.findFirst({
    where: eq(workspaceTable.id, workspaceId),
  });

  if (!workspace) {
    throw new HTTPException(404, { message: "Workspace not found" });
  }

  const cutoff = foundingCutoff();
  const isFounding = cutoff !== null && workspace.createdAt <= cutoff;
  const trialEndsAt = isFounding ? null : await resolveTrialEndsAt(workspaceId);

  const [created] = await db
    .insert(workspaceBillingTable)
    .values({
      workspaceId,
      foundingFree: isFounding,
      trialEndsAt,
    })
    .onConflictDoNothing({ target: workspaceBillingTable.workspaceId })
    .returning();

  if (created) {
    return created;
  }

  const [raced] = await db
    .select()
    .from(workspaceBillingTable)
    .where(eq(workspaceBillingTable.workspaceId, workspaceId));

  if (!raced) {
    throw new HTTPException(500, {
      message: "Failed to initialize workspace billing",
    });
  }
  return raced;
}

export function computeEntitlement(
  billing: Pick<
    typeof workspaceBillingTable.$inferSelect,
    "foundingFree" | "status" | "currentPeriodEnd" | "trialEndsAt"
  >,
) {
  if (!isBillingEnabled()) {
    return { active: true, reason: "billing_disabled" as const };
  }
  if (billing.foundingFree) {
    return { active: true, reason: "founding_free" as const };
  }
  if (billing.status && ACTIVE_ENTITLEMENT_STATUSES.has(billing.status)) {
    return { active: true, reason: "subscription" as const };
  }
  if (
    billing.status &&
    PAID_THROUGH_PERIOD_STATUSES.has(billing.status) &&
    billing.currentPeriodEnd &&
    billing.currentPeriodEnd.getTime() > Date.now()
  ) {
    return { active: true, reason: "paid_period" as const };
  }
  if (billing.trialEndsAt && billing.trialEndsAt.getTime() > Date.now()) {
    return { active: true, reason: "trial" as const };
  }
  return { active: false, reason: "expired" as const };
}

const AI_CREDIT_LEDGER_LIMIT = 10;

async function readWorkspaceAiReplyTelemetry(
  workspaceId: string,
  userId?: string,
): Promise<{ byokExempt: boolean; used: number }> {
  if (!userId) {
    return { byokExempt: false, used: 0 };
  }
  try {
    const [
      { QuillsWorkspaceUnavailable, withQuillsWorkspace },
      { settings },
      { countMonthlyAiReplies, hasActiveByokProviderSecrets },
    ] = await Promise.all([
      import("../../database/quills/client"),
      import("../../database/quills/schema/auth"),
      import("../../quills/assistant/budget"),
    ]);
    try {
      return await withQuillsWorkspace(
        { workspaceId, userId },
        async (quillsDb) => {
          const [row] = await quillsDb
            .select({ providerSecrets: settings.assistantProviderSecrets })
            .from(settings)
            .limit(1);
          const used = await countMonthlyAiReplies(quillsDb);
          return {
            byokExempt: hasActiveByokProviderSecrets(row?.providerSecrets),
            used,
          };
        },
        { readOnly: true },
      );
    } catch (error) {
      if (error instanceof QuillsWorkspaceUnavailable) {
        return { byokExempt: false, used: 0 };
      }
      const pgCode = (error as { code?: string } | null)?.code;
      if (pgCode === "42P01" || pgCode === "3F000") {
        return { byokExempt: false, used: 0 };
      }
      throw error;
    }
  } catch {
    return { byokExempt: false, used: 0 };
  }
}

async function readWorkspaceAiCreditLedger(workspaceId: string) {
  const rows = await db
    .select({
      id: billingAiCreditLedgerTable.id,
      delta: billingAiCreditLedgerTable.delta,
      reason: billingAiCreditLedgerTable.reason,
      referenceId: billingAiCreditLedgerTable.externalEventId,
      createdAt: billingAiCreditLedgerTable.createdAt,
    })
    .from(billingAiCreditLedgerTable)
    .where(eq(billingAiCreditLedgerTable.workspaceId, workspaceId))
    .orderBy(desc(billingAiCreditLedgerTable.createdAt))
    .limit(AI_CREDIT_LEDGER_LIMIT);

  return rows.map((row) => ({
    id: row.id,
    delta: row.delta,
    reason: row.reason,
    referenceId: row.referenceId ?? null,
    createdAt: row.createdAt,
  }));
}

async function getWorkspaceBilling(workspaceId: string, userId?: string) {
  const billing = await getOrCreateWorkspaceBilling(workspaceId);
  const billingEnabled = isBillingEnabled();
  const entitlement = computeEntitlement(billing);
  const [{ byokExempt, used }, aiCreditLedger] = await Promise.all([
    readWorkspaceAiReplyTelemetry(workspaceId, userId),
    readWorkspaceAiCreditLedger(workspaceId),
  ]);

  return {
    billingEnabled,
    entitlement,
    foundingFree: billing.foundingFree,
    trialEndsAt: billing.trialEndsAt,
    plan: billing.plan,
    billingInterval: billing.billingInterval,
    status: billing.status,
    seats: billing.seats,
    currentPeriodEnd: billing.currentPeriodEnd,
    canceledAt: billing.canceledAt,
    hasCustomer: Boolean(billing.creemCustomerId),
    aiReplies: {
      included: getPlanAiReplyLimit(
        billing.plan,
        billing.foundingFree,
        billingEnabled || Boolean(billing.plan),
      ),
      used,
      overageRemaining: billing.aiReplyCredits ?? 0,
      byokExempt,
    },
    aiCreditLedger,
    memberLimit: getPlanMemberLimit(
      billing.plan,
      billing.foundingFree,
      billingEnabled,
    ),
  };
}

export default getWorkspaceBilling;
