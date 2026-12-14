import { client } from "@kaneo/libs";
import type {
  BillingCheckoutKind,
  BillingIntervalKey,
  CheckoutBillingPlanKey,
} from "@/constants/billing";
import { HttpError } from "@/lib/http-error";

export type BillingPlan = CheckoutBillingPlanKey;
export type BillingInterval = BillingIntervalKey;
export type BillingCheckoutInput =
  | {
      workspaceId: string;
      kind?: "subscription";
      plan: BillingPlan;
      interval: BillingInterval;
    }
  | {
      workspaceId: string;
      kind: "ai_replies_1000";
      plan?: BillingPlan;
      interval?: BillingInterval;
    };

export async function createBillingCheckout(
  input: BillingCheckoutInput,
): Promise<{ checkoutUrl: string }> {
  const kind: BillingCheckoutKind = input.kind ?? "subscription";
  const url = client.billing[":workspaceId"].checkout.$url({
    param: { workspaceId: input.workspaceId },
  });
  const payload =
    kind === "ai_replies_1000"
      ? { kind }
      : { kind, plan: input.plan, interval: input.interval };
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return (await response.json()) as { checkoutUrl: string };
}

export async function createBillingPortal(workspaceId: string) {
  const response = await client.billing[":workspaceId"].portal.$post({
    param: { workspaceId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
