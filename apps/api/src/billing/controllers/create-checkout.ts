import { createId } from "@paralleldrive/cuid2";
import { HTTPException } from "hono/http-exception";
import {
  aiRepliesPackProductId,
  type BillingInterval,
  type CheckoutKind,
  isBillingEnabled,
  type Plan,
  productIdFor,
} from "../config";
import { createCheckoutSession } from "../creem-client";
import {
  billableSeatUnitsForPlan,
  blocksNewCheckout,
} from "../subscription-state";
import { countWorkspaceSeats } from "./billable-seats";
import { getOrCreateWorkspaceBilling } from "./get-workspace-billing";

async function createAiRepliesPackCheckout({
  workspaceId,
  userEmail,
}: {
  workspaceId: string;
  userEmail: string;
}) {
  const productId = aiRepliesPackProductId();
  if (!productId) {
    throw new HTTPException(400, {
      message: "AI reply overage pack is not configured",
    });
  }

  await getOrCreateWorkspaceBilling(workspaceId);

  const clientUrl = process.env.KANEO_CLIENT_URL ?? "";
  return createCheckoutSession({
    productId,
    units: 1,
    successUrl: `${clientUrl}/dashboard/settings/workspace/billing?checkout=success&pack=ai_replies_1000`,
    requestId: createId(),
    customerEmail: userEmail,
    metadata: { workspaceId, kind: "ai_replies_1000" },
  });
}

async function createCheckout({
  workspaceId,
  kind = "subscription",
  plan,
  interval,
  userEmail,
}: {
  workspaceId: string;
  kind?: CheckoutKind;
  plan?: Plan;
  interval?: BillingInterval;
  userEmail: string;
}) {
  if (!isBillingEnabled()) {
    throw new HTTPException(400, { message: "Billing is not enabled" });
  }

  if (kind === "ai_replies_1000") {
    return createAiRepliesPackCheckout({ workspaceId, userEmail });
  }

  if (!plan || !interval) {
    throw new HTTPException(400, {
      message: "Subscription checkout requires both plan and interval",
    });
  }

  const productId = productIdFor(plan, interval);
  if (!productId) {
    throw new HTTPException(400, { message: "Unknown plan" });
  }

  const billing = await getOrCreateWorkspaceBilling(workspaceId);
  if (blocksNewCheckout(billing)) {
    throw new HTTPException(400, {
      message: "Workspace already has an active subscription",
    });
  }

  let units = 1;
  if (plan === "team" || plan === "starter") {
    const { billableSeats } = await countWorkspaceSeats(workspaceId);
    units = billableSeatUnitsForPlan(plan, billableSeats);
  }

  const clientUrl = process.env.KANEO_CLIENT_URL ?? "";
  const { checkoutUrl } = await createCheckoutSession({
    productId,
    units,
    successUrl: `${clientUrl}/dashboard/settings/workspace/billing?checkout=success`,
    requestId: createId(),
    customerEmail: userEmail,
    metadata: { workspaceId, kind: "subscription", plan, interval },
  });

  return { checkoutUrl };
}

export default createCheckout;
