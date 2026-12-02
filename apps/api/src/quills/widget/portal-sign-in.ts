import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { principal, user as customer } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { mintGrant, safePortalPath } from "../framework/portal-sign-in";
import { signedUrl } from "../integrations/oauth-providers";
import { requirePortal } from "../portal/feedback/viewer";
import { portalSignIn } from "../portal/sign-in-settings";

// The widget opens the portal with the visitor signed in (gap G-17). The host app identified the
// visitor with its signed token; this route turns that widget session into a one-time link. The
// link's signed route (portal/token-sign-in.ts) and Kaneo's sign-in (auth/quills-portal-session.ts)
// finish it. Off until a teammate turns on widget sign-in.

const handoff = defineQuillsRoute({
  audience: "widget",
  method: "post",
  path: "/widget/portal-sign-in",
  operationId: "createQuillsWidgetPortalSignIn",
  summary: "Get a link that opens the portal signed in",
  description:
    "Returns a one-time link that opens the portal with the visitor signed in, for a visitor that the host app identified, when widget sign-in is on. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. The link leads to startQuillsPortalTokenSignIn. The link works once, for two minutes, and only in the browser whose sign-in page sent `state`: the tab that the widget opened at the account sign-in start. `next` is a portal path such as /boards/b1; an empty or other value opens the portal home. Records no event. Limited to 20 attempts per client IP and workspace per 10 minutes.",
  action: "create",
  rateLimit: { limit: 20, windowSeconds: 600 },
  body: z.object({
    next: z.string().max(300).openapi({
      description:
        "The portal path to open after sign-in. Empty or unsafe: the portal home.",
      example: "/my-feedback",
    }),
    state: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .openapi({
        description:
          "The 64-character hex browser state from the account sign-in start page in the tab that the widget opened",
        example:
          "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      }),
  }),
  response: z.object({
    url: z.string().openapi({
      description:
        "The signed one-time link to open in that tab. Valid for two minutes.",
    }),
  }),
  responseDescription: "The one-time sign-in link",
  errors: {
    403: "Widget sign-in is off, or the visitor was not identified by the host app or has no email",
    404: "The portal is off",
  },
  event: { none: "Issues a link; the sign-in records nothing in Albus" },
  handler: async ({ db, caller, body, workspaceId }) => {
    await requirePortal(db);
    if (!(await portalSignIn(db)).widgetSignIn)
      throw new HTTPException(403, {
        message: "Widget sign-in is off for this portal",
      });
    const [visitor] = await db
      .select({
        type: principal.type,
        externalId: customer.externalId,
        email: customer.email,
      })
      .from(principal)
      .innerJoin(customer, eq(customer.id, principal.userId))
      .where(eq(principal.id, caller.principalId!));
    if (visitor?.type !== "user" || !visitor.externalId || !visitor.email)
      throw new HTTPException(403, {
        message: "Only a visitor that the host app identified signs in here",
      });
    const code = mintGrant("handoff", {
      workspaceId,
      customerId: caller.customerId!,
      next: safePortalPath(body.next),
      state: body.state,
    });
    return {
      url: signedUrl(
        `/portal-sign-in?${new URLSearchParams({ workspace: workspaceId, code })}`,
      ),
    };
  },
});

export default apiRouter().openapi(...handoff);
