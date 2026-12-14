import { constructWebhookEvent } from "creem/webhooks.js";
import { and, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { workspaceUserTable } from "../database/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { isLimitedCollaboratorMemberRole } from "../utils/task-share-access";
import { validateWorkspaceAccess } from "../utils/validate-workspace-access";
import { creemWebhookSecret, isBillingEnabled } from "./config";
import createCheckout from "./controllers/create-checkout";
import getWorkspaceBilling, {
  getOrCreateWorkspaceBilling,
} from "./controllers/get-workspace-billing";
import handleWebhook, {
  type BillingWebhookEvent,
} from "./controllers/handle-webhook";
import { createCustomerPortalLink } from "./creem-client";
import {
  checkoutSchema,
  portalSchema,
  webhookResultSchema,
  workspaceBillingSchema,
} from "./response";
import { createCheckoutBody, workspaceIdParam } from "./schema";

async function requireBillingManager(userId: string, workspaceId: string) {
  await validateWorkspaceAccess(userId, workspaceId);

  const [member] = await db
    .select({ role: workspaceUserTable.role })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, userId),
        inArray(workspaceUserTable.role, ["owner", "admin"]),
      ),
    );

  if (!member) {
    throw new HTTPException(403, {
      message: "Only workspace owners and admins can manage billing",
    });
  }
}

// Excluded from the app-wide auth middleware: authenticity comes from the
// provider's webhook signature instead of a session.
// Kaneo Cloud only: still served, but kept out of the published document so the
// self-hosted API reference does not advertise a paid tier that does not exist.
const cloudOnly = { hide: true } as const;

const webhookRoute = createRoute({
  ...cloudOnly,
  method: "post",
  operationId: "handleBillingWebhook",
  path: "/webhook",
  tags: ["Billing"],
  summary: "Billing webhook",
  description:
    "Receives a Creem webhook event. Authenticated by the provider's webhook signature, not by a session or API key. Idempotent per event ID: a repeated delivery changes nothing and returns `duplicate: true`. `checkout.completed` links the workspace named in the checkout metadata to its customer, subscription and plan; `subscription.*` events update the status, plan, seats, current period end and cancellation time; other event types are acknowledged without changes.",
  security: [],
  responses: {
    200: jsonResponse("The event was accepted", webhookResultSchema),
    400: errorResponse("The webhook signature is missing or invalid"),
    404: errorResponse("Billing is not enabled on this instance"),
  },
});

const getWorkspaceBillingRoute = createRoute({
  middleware: [requireUserSession] as const,
  ...cloudOnly,
  method: "get",
  operationId: "getWorkspaceBilling",
  path: "/{workspaceId}",
  tags: ["Billing"],
  summary: "Get workspace billing",
  description:
    "Returns the billing state and entitlement of a workspace. The first read creates the workspace's billing record: a workspace created before the founding cutoff is marked free, and any other workspace starts or inherits its owner's trial. When the instance has no billing configured this reports `billingEnabled: false` and an always-active entitlement. Requires membership in the workspace.",
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "Billing state for the workspace",
      workspaceBillingSchema,
    ),
    403: errorResponse("A user session is required"),
    404: errorResponse(
      "The workspace does not exist or the current user is not a member",
    ),
  },
});

const createCheckoutRoute = createRoute({
  middleware: [requireUserSession] as const,
  ...cloudOnly,
  method: "post",
  operationId: "createBillingCheckout",
  path: "/{workspaceId}/checkout",
  tags: ["Billing"],
  summary: "Create checkout",
  description:
    "Creates a Creem checkout session for a workspace plan and returns the URL to redirect the browser to. After payment, the browser returns to the workspace's billing settings, and the subscription is linked when the `checkout.completed` webhook arrives. A team checkout is priced for the workspace's current billable members, at least one. Requires a signed-in user session (API keys are rejected) and the workspace `owner` or `admin` role. Answers 502 when the billing provider request fails.",
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createCheckoutBody } },
    },
  },
  responses: {
    200: jsonResponse("The checkout session", checkoutSchema),
    400: errorResponse(
      "Invalid body, billing is not enabled, no product is configured for the plan and interval, or the workspace already has an active subscription",
    ),
    403: errorResponse(
      "Not a workspace owner or admin, the request uses an API key instead of a user session, or the workspace is archived",
    ),
    404: errorResponse(
      "The workspace does not exist or the current user is not a member",
    ),
  },
});

const createPortalRoute = createRoute({
  middleware: [requireUserSession] as const,
  ...cloudOnly,
  method: "post",
  operationId: "createBillingPortalSession",
  path: "/{workspaceId}/portal",
  tags: ["Billing"],
  summary: "Create portal session",
  description:
    "Generates a Creem customer portal link where the workspace's subscription and payment details are managed. A billing customer must exist, which the first completed checkout creates. Requires a signed-in user session (API keys are rejected) and the workspace `owner` or `admin` role. Answers 502 when the billing provider request fails.",
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse("The portal link", portalSchema),
    400: errorResponse("No billing customer exists for this workspace yet"),
    403: errorResponse(
      "Not a workspace owner or admin, the request uses an API key instead of a user session, or the workspace is archived",
    ),
    404: errorResponse(
      "The workspace does not exist or the current user is not a member",
    ),
  },
});

const billing = apiRouter<BaseVariables>()
  .openapi(webhookRoute, async (c) => {
    if (!isBillingEnabled()) {
      throw new HTTPException(404, { message: "Not found" });
    }

    const rawBody = await c.req.text();
    let event: BillingWebhookEvent;
    try {
      const parsed = await constructWebhookEvent(
        rawBody,
        c.req.header(),
        creemWebhookSecret(),
      );
      event = {
        id: parsed.id,
        type: parsed.type,
        data: parsed.data as BillingWebhookEvent["data"],
      };
    } catch (error) {
      console.error("billing: webhook signature verification failed", error);
      throw new HTTPException(400, { message: "Invalid signature" });
    }

    return c.json(await handleWebhook(event), 200);
  })
  .openapi(getWorkspaceBillingRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const access = await validateWorkspaceAccess(c.get("userId"), workspaceId);
    if (
      !access.isInstanceAdmin &&
      isLimitedCollaboratorMemberRole(access.role)
    ) {
      throw new HTTPException(403, {
        message: "Limited collaborators cannot access workspace billing",
      });
    }
    return c.json(await getWorkspaceBilling(workspaceId, c.get("userId")), 200);
  })
  .openapi(createCheckoutRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { kind, plan, interval } = c.req.valid("json");
    await requireBillingManager(c.get("userId"), workspaceId);

    return c.json(
      await createCheckout({
        workspaceId,
        kind,
        plan,
        interval,
        userEmail: c.get("userEmail") ?? "",
      }),
      200,
    );
  })
  .openapi(createPortalRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    await requireBillingManager(c.get("userId"), workspaceId);

    const billingRow = await getOrCreateWorkspaceBilling(workspaceId);
    if (!billingRow.creemCustomerId) {
      throw new HTTPException(400, {
        message: "No billing customer exists for this workspace yet",
      });
    }

    return c.json(
      await createCustomerPortalLink(billingRow.creemCustomerId),
      200,
    );
  });

export default billing;
