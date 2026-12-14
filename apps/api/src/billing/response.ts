import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

export const billingEntitlementSchema = z
  .object({
    active: z.boolean().openapi({
      description: "Whether the workspace currently has paid-tier access.",
      example: true,
    }),
    reason: z
      .enum([
        "billing_disabled",
        "founding_free",
        "subscription",
        "paid_period",
        "trial",
        "expired",
      ])
      .openapi({
        description:
          "Why access is granted or denied. `billing_disabled` means the instance is not running billing at all, so everything is unlocked. `founding_free` means the workspace was created before the founding cutoff and never pays. `subscription` means the subscription status is `active`, `trialing`, `past_due` or `scheduled_cancel`. `paid_period` means the subscription is cancelled but its paid period has not ended yet. `trial` means the free trial has not ended. `expired` means none of these apply, so access is denied.",
        example: "trial",
      }),
  })
  .openapi("BillingEntitlement", {
    description: "Whether a workspace has paid-tier access, and why.",
  });

export const workspaceBillingSchema = z
  .object({
    billingEnabled: z.boolean().openapi({
      description: "False when the instance has no billing configured.",
      example: true,
    }),
    entitlement: billingEntitlementSchema,
    foundingFree: z.boolean().openapi({
      description:
        "Whether the workspace was created before the founding cutoff. Founding workspaces never pay and have no trial.",
      example: false,
    }),
    trialEndsAt: nullableResponseTimestamp.openapi({
      description:
        "Time the free trial ends, in UTC. Null for founding workspaces. Trials follow the workspace owner: a new workspace gets the end of the owner's earliest trial, and each email address gets one trial.",
      example: "2026-12-15T10:42:00.000Z",
    }),
    plan: z.string().nullable().openapi({
      description:
        "Subscribed plan: `starter`, `growth`, `business` (or legacy `personal`, `team`). Null before the first checkout, or when the subscribed product is not a known plan.",
      example: "growth",
    }),
    billingInterval: z.string().nullable().openapi({
      description:
        "Billing interval of the subscription: `monthly` or `annual`. Null when `plan` is null.",
      example: "monthly",
    }),
    status: z.string().nullable().openapi({
      description:
        "The provider's subscription status, such as `active`, `trialing`, `past_due`, `scheduled_cancel`, `canceled`, `expired` or `paused`. Null before the first checkout.",
      example: "active",
    }),
    seats: z.number().openapi({
      description:
        "Number of seats on the subscription, as last reported by the provider. 1 until a subscription reports otherwise.",
      example: 4,
    }),
    currentPeriodEnd: nullableResponseTimestamp.openapi({
      description:
        "Time the current paid period ends, in UTC. Null when the provider has not reported one.",
      example: "2026-12-31T23:59:59.000Z",
    }),
    canceledAt: nullableResponseTimestamp.openapi({
      description:
        "Time the subscription was cancelled, in UTC. Null when it has not been cancelled.",
      example: "2026-11-28T16:20:00.000Z",
    }),
    hasCustomer: z.boolean().openapi({
      description:
        "Whether a billing customer exists yet. The portal link requires one.",
      example: true,
    }),
    aiReplies: z
      .object({
        included: z.number().int().nullable().openapi({
          description:
            "Monthly AI replies included in the workspace's plan. Null when unlimited (billing disabled, founding workspace, or enterprise).",
          example: 5000,
        }),
        used: z.number().int().min(0).openapi({
          description:
            "Non-BYOK AI replies sent by the workspace during the current UTC calendar month.",
          example: 412,
        }),
        overageRemaining: z.number().int().openapi({
          description:
            "Remaining non-expiring purchased extra AI reply credits for this workspace.",
          example: 1000,
        }),
        byokExempt: z.boolean().openapi({
          description:
            "True when the workspace has an active custom BYOK provider key; BYOK replies are unlimited and uncounted.",
          example: false,
        }),
      })
      .openapi({
        description:
          "Monthly included AI reply allowance, current UTC month usage, non-expiring overage balance, and BYOK exemption status.",
      }),
    aiCreditLedger: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Unique ID of the AI credit ledger entry.",
            example: "cld_01m8rz9gc9fztr3vaz4e3hnkwt",
          }),
          delta: z.number().int().openapi({
            description:
              "Signed credit delta (positive for purchases or grants, negative for adjustments).",
            example: 1000,
          }),
          reason: z.string().openapi({
            description:
              "Machine-readable reason for the credit change, such as `creem_ai_replies_1000`.",
            example: "creem_ai_replies_1000",
          }),
          referenceId: z.string().nullable().openapi({
            description:
              "External billing event or checkout reference ID tied to this ledger entry, if any.",
            example: "evt_01m8rz9gc9fztr3vaz4e3hnkwt",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the ledger entry was recorded, in UTC.",
            example: "2026-12-01T14:22:00.000Z",
          }),
        }),
      )
      .openapi({
        description:
          "Up to 10 most recent AI reply credit ledger entries for this workspace, newest first.",
      }),
    memberLimit: z.number().int().nullable().openapi({
      description:
        "Included workspace member limit (`2` on Starter/Personal; null when unlimited).",
      example: null,
    }),
  })
  .openapi("WorkspaceBilling", {
    description: "The billing state of a workspace and its entitlement.",
  });

export const checkoutSchema = z
  .object({
    checkoutUrl: z.string().openapi({
      description: "Redirect the browser here to complete payment.",
      example: "https://checkout.example.com/session/ch_example123",
    }),
  })
  .openapi("BillingCheckout", {
    description: "A hosted checkout session for a workspace plan.",
  });

export const portalSchema = z
  .object({
    portalUrl: z.string().openapi({
      description: "A short-lived link to the provider's customer portal.",
      example: "https://billing.example.com/portal/cus_example123",
    }),
  })
  .openapi("BillingPortal", {
    description: "A link to the billing provider's customer portal.",
  });

export const webhookResultSchema = z
  .object({
    processed: z.boolean().openapi({
      description:
        "Whether the event was handled. False for a duplicate delivery, or for a checkout or subscription event that lacks the workspace or subscription ID needed to match it. Event types that need no action count as handled.",
      example: true,
    }),
    duplicate: z.boolean().openapi({
      description:
        "True when this event id was already applied, so the delivery was a safe no-op.",
      example: false,
    }),
  })
  .openapi("BillingWebhookResult", {
    description: "The outcome of a billing webhook delivery.",
  });
