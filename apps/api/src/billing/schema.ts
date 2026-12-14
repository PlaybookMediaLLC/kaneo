import { z } from "../openapi";

export const workspaceIdParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const createCheckoutBody = z
  .object({
    kind: z
      .enum(["subscription", "ai_replies_1000"])
      .default("subscription")
      .optional()
      .openapi({
        description:
          "Checkout kind: `subscription` (default) for a workspace plan, or `ai_replies_1000` for a one-time pack of 1,000 non-expiring AI replies.",
        example: "subscription",
      }),
    plan: z
      .enum(["starter", "growth", "business", "personal", "team"])
      .optional()
      .openapi({
        description:
          "Plan to buy when `kind` is `subscription`: `starter` (1,000 AI replies/mo, 2 included members), `growth` (5,000 AI replies/mo, unlimited members), `business` (20,000 AI replies/mo, unlimited members), or legacy `personal` / `team`. Ignored for `ai_replies_1000`.",
        example: "growth",
      }),
    interval: z.enum(["monthly", "annual"]).optional().openapi({
      description:
        "Billing interval when `kind` is `subscription`: `monthly` or `annual`. Ignored for `ai_replies_1000`.",
      example: "monthly",
    }),
  })
  .refine(
    (body) =>
      body.kind === "ai_replies_1000" ||
      (body.plan !== undefined && body.interval !== undefined),
    {
      message: "Subscription checkout requires both plan and interval",
    },
  );
