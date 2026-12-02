import { z } from "../openapi";

export const workspaceIdParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const createCheckoutBody = z.object({
  plan: z.enum(["personal", "team"]).openapi({
    description:
      "Plan to buy. `personal` is billed as one seat. `team` is billed per billable member, at least one; viewers and collaborators are free. Team seats follow membership changes while the subscription is active or trialing.",
    example: "team",
  }),
  interval: z.enum(["monthly", "annual"]).openapi({
    description: "Billing interval: `monthly` or `annual`.",
    example: "monthly",
  }),
});
