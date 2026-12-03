import { apiRouter, z } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import { evaluatePortalAccess } from "../framework/audience";
import { requirePortal } from "./feedback/viewer";
import { SIGN_IN_MODES } from "../framework/portal-sign-in";
import { portalSignIn } from "./sign-in-settings";

// The private-portal gate for the calling Kaneo account. Only the decision leaves the server;
// the policy (allowed domains and segments) does not.

const decision = z.object({
  granted: z.boolean().openapi({
    description: "Whether the caller may open the portal",
    example: true,
  }),
  reason: z
    .enum([
      "public",
      "team",
      "domain",
      "segment",
      "invite",
      "widget",
      "unauthenticated",
      "unauthorized",
    ])
    .openapi({
      description:
        "Why access was granted or denied. public: the portal is public. team: the caller is a workspace member. domain: the caller's verified email domain is allowed. segment: the caller belongs to an allowed segment. invite: the caller accepted a portal invite. widget: the caller signed in through widget token sign-in. unauthenticated: the portal is private and the caller is not signed in. unauthorized: the portal is private and no rule admits the signed-in caller.",
      example: "domain",
    }),
});

const myAccess = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/portal/access",
  operationId: "evaluateQuillsMyPortalAccess",
  summary: "Evaluate the caller's portal access",
  description:
    "Returns whether the caller may open this workspace's portal and how the portal's sign-in button works. The caller authenticates with their session cookie; the route also answers without sign-in, with reason public or unauthenticated. Only the decision is returned, never the allowed domains or segments. A workspace member is granted with the reason team but still acts as a customer on portal routes.",
  action: "read",
  response: decision.extend({
    /** How this portal's sign-in button works (gap G-24). ssoUrl is the host app's login page. */
    signIn: z
      .object({
        mode: z.enum(SIGN_IN_MODES).openapi({
          description:
            "account: the sign-in button opens the sign-in page. sso: it opens ssoUrl, the host app's login page. disabled: customers cannot sign in to the portal.",
          example: "account",
        }),
        ssoUrl: z.string().nullable().openapi({
          description: "The host app's login page. Null unless mode is sso.",
          example: null,
        }),
      })
      .openapi({ description: "How the portal's sign-in button works" }),
  }),
  responseDescription: "The access decision and the sign-in mode",
  handler: async ({ db, caller }) => {
    await requirePortal(db);
    const { mode, ssoUrl } = await portalSignIn(db);
    return {
      ...(await evaluatePortalAccess(db, caller)),
      signIn: { mode, ssoUrl: mode === "sso" ? ssoUrl : null },
    };
  },
});

const recordDenied = defineQuillsRoute({
  audience: "portal",
  method: "post",
  path: "/portal/access-denied",
  operationId: "recordQuillsPortalAccessDenied",
  summary: "Record that the portal denied the caller",
  description:
    "Evaluates the caller's portal access again and, when it is denied, records a `portal.access_denied` event with the reason. A caller who has access records nothing. The caller must be signed in with their session cookie. Limited to 20 attempts per client IP and workspace per 10 minutes.",
  action: "update",
  rateLimit: { limit: 20, windowSeconds: 600 },
  response: z.object({
    recorded: z.boolean().openapi({
      description:
        "Whether a denial was recorded. False when the caller has access.",
      example: true,
    }),
    reason: decision.shape.reason,
  }),
  responseDescription: "Whether a denial was recorded, and the access reason",
  event: ({ workspaceId }, result) =>
    result.recorded && {
      type: "portal.access_denied",
      entityType: "settings",
      entityId: workspaceId,
      payload: { reason: result.reason },
    },
  handler: async ({ db, caller }) => {
    await requirePortal(db);
    const access = await evaluatePortalAccess(db, caller);
    return { recorded: !access.granted, reason: access.reason };
  },
});

export default apiRouter()
  .openapi(...myAccess)
  .openapi(...recordDenied);
