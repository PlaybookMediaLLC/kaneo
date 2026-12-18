import { and, eq, inArray, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import db from "../../database";
import {
  billingAiCreditLedgerTable,
  billingEventTable,
  workspaceBillingTable,
} from "../../database/schema";
import {
  AI_REPLY_OVERAGE_PACK_CREDITS,
  isAiRepliesPackProductId,
  planForProductId,
} from "../config";
import {
  CHECKOUT_BLOCKING_STATUSES,
  SEAT_SYNC_STATUSES,
} from "../subscription-state";

type WebhookObject = {
  id?: string;
  status?: string;
  metadata?: Record<string, string>;
  product?: { id?: string };
  customer?: { id?: string };
  subscription?: {
    id?: string;
    status?: string;
    metadata?: Record<string, string>;
    product?: { id?: string };
    customer?: { id?: string };
  };
  current_period_end_date?: string;
  currentPeriodEndDate?: string;
  canceled_at?: string | null;
  canceledAt?: string | null;
  units?: number;
  items?: Array<{ units?: number }>;
};

export type BillingWebhookEvent = {
  id?: string;
  type: string;
  data: WebhookObject;
};

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

function parseDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const SUBSCRIPTION_EVENT_STATUS: Record<string, string> = {
  "subscription.active": "active",
  "subscription.trialing": "trialing",
  "subscription.paid": "active",
  "subscription.scheduled_cancel": "scheduled_cancel",
  "subscription.canceled": "canceled",
  "subscription.past_due": "past_due",
  "subscription.expired": "expired",
  "subscription.paused": "paused",
};

const TERMINAL_RESUBSCRIBABLE_STATUSES: string[] = ["canceled", "expired"];
const BLOCKING_STATUS_LIST = [...CHECKOUT_BLOCKING_STATUSES];

export function buildSubscriptionUpdates(event: BillingWebhookEvent) {
  const object = event.data;
  const productId = object.product?.id;
  const mapped = productId ? planForProductId(productId) : null;
  const units = object.items?.[0]?.units;

  const updates: Partial<typeof workspaceBillingTable.$inferInsert> = {
    status: object.status ?? SUBSCRIPTION_EVENT_STATUS[event.type] ?? undefined,
  };

  const periodEnd =
    object.current_period_end_date !== undefined
      ? object.current_period_end_date
      : object.currentPeriodEndDate;
  if (periodEnd !== undefined) {
    updates.currentPeriodEnd = parseDate(periodEnd);
  }

  const canceledAt =
    object.canceled_at !== undefined ? object.canceled_at : object.canceledAt;
  if (canceledAt !== undefined) {
    updates.canceledAt = parseDate(canceledAt);
  }

  if (productId) {
    updates.creemProductId = productId;
    updates.plan = mapped?.plan ?? null;
    updates.billingInterval = mapped?.interval ?? null;
  }
  if (typeof units === "number" && units > 0) {
    updates.seats = units;
  }
  if (object.customer?.id) {
    updates.creemCustomerId = object.customer.id;
  }

  return updates;
}

function buildCheckoutOverwriteCondition(subscriptionId: string | null) {
  const nonBlockingConditions = [
    isNull(workspaceBillingTable.creemSubscriptionId),
    isNull(workspaceBillingTable.status),
    notInArray(workspaceBillingTable.status, BLOCKING_STATUS_LIST),
  ];
  return subscriptionId
    ? or(
        eq(workspaceBillingTable.creemSubscriptionId, subscriptionId),
        ...nonBlockingConditions,
      )
    : or(...nonBlockingConditions);
}

async function addAiReplyCredits(
  workspaceId: string,
  creditsToAdd: number,
  customerId: string | undefined,
  tx: DbOrTx,
) {
  const updated = await tx
    .update(workspaceBillingTable)
    .set({
      aiReplyCredits: sql`${workspaceBillingTable.aiReplyCredits} + ${creditsToAdd}`,
      ...(customerId
        ? {
            creemCustomerId: sql`coalesce(${workspaceBillingTable.creemCustomerId}, ${customerId})`,
          }
        : {}),
    })
    .where(eq(workspaceBillingTable.workspaceId, workspaceId))
    .returning({ id: workspaceBillingTable.id });

  if (updated.length > 0) {
    return;
  }

  await tx
    .insert(workspaceBillingTable)
    .values({
      workspaceId,
      creemCustomerId: customerId ?? null,
      aiReplyCredits: creditsToAdd,
    })
    .onConflictDoUpdate({
      target: workspaceBillingTable.workspaceId,
      set: {
        aiReplyCredits: sql`${workspaceBillingTable.aiReplyCredits} + ${creditsToAdd}`,
      },
    });
}

async function applyAiReplyPackCheckout(
  workspaceId: string,
  object: WebhookObject,
  eventId: string | undefined,
  tx: DbOrTx,
) {
  const externalEventId =
    eventId ?? (object.id ? `checkout:${object.id}` : null);
  if (!externalEventId) {
    console.error("billing: ai_replies_1000 checkout without event/object ID");
    return { processed: false, duplicate: false };
  }

  const rawUnits = object.units ?? object.items?.[0]?.units ?? 1;
  const units =
    typeof rawUnits === "number" && Number.isInteger(rawUnits) && rawUnits > 0
      ? rawUnits
      : 1;
  const creditsToAdd = units * AI_REPLY_OVERAGE_PACK_CREDITS;

  const [ledgerRow] = await tx
    .insert(billingAiCreditLedgerTable)
    .values({
      workspaceId,
      delta: creditsToAdd,
      reason: "creem_ai_replies_1000",
      externalEventId,
    })
    .onConflictDoNothing({
      target: billingAiCreditLedgerTable.externalEventId,
    })
    .returning({ id: billingAiCreditLedgerTable.id });

  if (!ledgerRow) {
    return { processed: false, duplicate: true };
  }

  await addAiReplyCredits(workspaceId, creditsToAdd, object.customer?.id, tx);
  return { processed: true, duplicate: false };
}

function isAiReplyPackCheckout(
  object: WebhookObject,
  productId: string | undefined,
): boolean {
  return (
    object.metadata?.kind === "ai_replies_1000" ||
    Boolean(productId && isAiRepliesPackProductId(productId))
  );
}

async function applySubscriptionCheckoutCompleted(
  workspaceId: string,
  object: WebhookObject,
  productId: string | undefined,
  tx: DbOrTx,
) {
  const mapped = productId ? planForProductId(productId) : null;
  const subscriptionId = object.subscription?.id ?? null;

  await tx
    .update(workspaceBillingTable)
    .set({
      creemCustomerId:
        object.customer?.id ?? object.subscription?.customer?.id ?? null,
      creemSubscriptionId: subscriptionId,
      creemProductId: productId ?? null,
      plan: mapped?.plan ?? null,
      billingInterval: mapped?.interval ?? null,
      status: object.subscription?.status ?? "active",
    })
    .where(
      and(
        eq(workspaceBillingTable.workspaceId, workspaceId),
        buildCheckoutOverwriteCondition(subscriptionId),
      ),
    );
  return { processed: true, duplicate: false };
}

async function applyCheckoutCompleted(
  object: WebhookObject,
  eventId: string | undefined,
  tx: DbOrTx,
) {
  const workspaceId =
    object.metadata?.workspaceId ?? object.subscription?.metadata?.workspaceId;
  if (!workspaceId) {
    console.error("billing: checkout.completed without workspaceId");
    return { processed: false, duplicate: false };
  }

  const productId = object.product?.id ?? object.subscription?.product?.id;
  if (isAiReplyPackCheckout(object, productId)) {
    return applyAiReplyPackCheckout(workspaceId, object, eventId, tx);
  }

  return applySubscriptionCheckoutCompleted(workspaceId, object, productId, tx);
}

function buildDirectSubscriptionMatch(
  subscriptionId: string,
  canActivateResubscription: boolean,
) {
  if (!canActivateResubscription) {
    return eq(workspaceBillingTable.creemSubscriptionId, subscriptionId);
  }
  // A delayed `subscription.paid`/`active` webhook for an already canceled/expired
  // subscription must not resurrect that terminal subscription back to active.
  return and(
    eq(workspaceBillingTable.creemSubscriptionId, subscriptionId),
    or(
      isNull(workspaceBillingTable.status),
      notInArray(
        workspaceBillingTable.status,
        TERMINAL_RESUBSCRIBABLE_STATUSES,
      ),
    ),
  );
}

function buildFallbackSubscriptionMatch(
  subscriptionId: string,
  canActivateResubscription: boolean,
) {
  if (!canActivateResubscription) {
    return or(
      isNull(workspaceBillingTable.creemSubscriptionId),
      eq(workspaceBillingTable.creemSubscriptionId, subscriptionId),
    );
  }
  return or(
    isNull(workspaceBillingTable.creemSubscriptionId),
    and(
      ne(workspaceBillingTable.creemSubscriptionId, subscriptionId),
      inArray(workspaceBillingTable.status, TERMINAL_RESUBSCRIBABLE_STATUSES),
    ),
  );
}

async function applySubscriptionEvent(event: BillingWebhookEvent, tx: DbOrTx) {
  const object = event.data;
  const subscriptionId = object.id;
  if (!subscriptionId) {
    return { processed: false, duplicate: false };
  }

  const updates = buildSubscriptionUpdates(event);
  const canActivateResubscription = (
    SEAT_SYNC_STATUSES as readonly string[]
  ).includes(updates.status ?? "");

  const updated = await tx
    .update(workspaceBillingTable)
    .set(updates)
    .where(
      buildDirectSubscriptionMatch(subscriptionId, canActivateResubscription),
    )
    .returning({ id: workspaceBillingTable.id });

  if (updated.length === 0 && object.metadata?.workspaceId) {
    await tx
      .update(workspaceBillingTable)
      .set({ ...updates, creemSubscriptionId: subscriptionId })
      .where(
        and(
          eq(workspaceBillingTable.workspaceId, object.metadata.workspaceId),
          buildFallbackSubscriptionMatch(
            subscriptionId,
            canActivateResubscription,
          ),
        ),
      );
  }
  return { processed: true, duplicate: false };
}

async function applyEvent(event: BillingWebhookEvent, tx: DbOrTx) {
  if (event.type === "checkout.completed") {
    return applyCheckoutCompleted(event.data, event.id, tx);
  }
  if (event.type.startsWith("subscription.")) {
    return applySubscriptionEvent(event, tx);
  }
  return { processed: true, duplicate: false };
}

async function handleWebhook(event: BillingWebhookEvent) {
  const eventId = event.id;
  if (!eventId) {
    return db.transaction((tx) => applyEvent(event, tx));
  }

  // A claim that outlives a failed apply makes the retry look like a duplicate.
  return db.transaction(async (tx) => {
    const [claimed] = await tx
      .insert(billingEventTable)
      .values({ id: eventId, eventType: event.type })
      .onConflictDoNothing({ target: billingEventTable.id })
      .returning();

    if (!claimed) {
      return { processed: false, duplicate: true };
    }

    return applyEvent(event, tx);
  });
}

export default handleWebhook;
