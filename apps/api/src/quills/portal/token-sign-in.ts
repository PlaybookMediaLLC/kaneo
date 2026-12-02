import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
import { verifyIdentityToken } from "../framework/audience";
import { defineQuillsRoute } from "../framework/define-route";
import {
  mintGrant,
  readGrant,
  safePortalPath,
} from "../framework/portal-sign-in";
import { digest, unauthorized, type SignedVerifier } from "../framework/signed";
import { identifyCustomer } from "../widget/identify-customer";
import { requirePortal } from "./feedback/viewer";
import { portalPaths } from "./paths";
import { portalSignIn } from "./sign-in-settings";

// The first step of a portal token sign-in (gaps G-17 and G-24). The browser arrives with either
// the widget's one-time code (widget/portal-sign-in.ts) or, in SSO mode, a token that the host app
// signed with the widget secret. This route checks it, finds the customer, and hands Kaneo's
// sign-in (utils/quills-portal-session.ts) a one-minute grant. Each code or token works once. The
// grant carries the browser state from the start page (utils/quills-portal-sign-in-start.ts), so
// only the browser that started the sign-in can finish it.

type Credential =
  | { kind: "handoff"; customerId: string; next: string; state: string }
  | {
      kind: "sso";
      raw: NonNullable<ReturnType<typeof verifyIdentityToken>>;
      next: string;
      state: string;
    };

const portalTokenSignIn: SignedVerifier<Credential> = {
  name: "portal-token-sign-in",
  locate: ({ query }) => {
    if (query.code) {
      const code = readGrant("handoff", query.code);
      // The query names the same workspace, so a failure page can still find the portal.
      if (!code || code.workspaceId !== query.workspace) throw unauthorized();
      return {
        scope: { workspace: code.workspaceId },
        deliveryId: `handoff:${code.nonce}`,
        claims: {
          customerId: code.customerId,
          next: code.next,
          state: code.state,
        },
      };
    }
    // The SSO return carries the state that the browser's sign-in page added to return_to.
    if (
      !query.token ||
      !query.workspace ||
      !/^[0-9a-f]{64}$/.test(query.state ?? "")
    )
      throw unauthorized();
    // The token is checked against the named workspace's widget secret in `verify`.
    return {
      scope: { workspace: query.workspace },
      deliveryId: `sso:${digest(query.token)}`,
    };
  },
  verify: async (db, { query }, located) => {
    if (located.claims?.customerId)
      return {
        kind: "handoff",
        customerId: located.claims.customerId,
        next: located.claims.next ?? "",
        state: located.claims.state ?? "",
      };
    const [row] = await db
      .select({ widgetSecret: settings.widgetSecret })
      .from(settings)
      .limit(1);
    const raw = row?.widgetSecret
      ? verifyIdentityToken(query.token ?? "", row.widgetSecret)
      : null;
    if (!raw) throw unauthorized();
    return {
      kind: "sso",
      raw,
      next: safePortalPath(query.next),
      state: query.state!,
    };
  },
};

const API_BASE = () =>
  new URL(process.env.KANEO_API_URL || "http://localhost:1337").origin;
const portalHome = (workspace: string | undefined) =>
  portalPaths.home(workspace ?? "");

const tokenSignIn = defineQuillsRoute({
  audience: "signed",
  verifier: portalTokenSignIn,
  method: "get",
  path: "/portal-sign-in",
  operationId: "startQuillsPortalTokenSignIn",
  summary: "Sign in to the portal with a widget link or an SSO token",
  description:
    "Starts a portal token sign-in from a browser navigation. Needs no session: the code or token is the credential. `code` is the widget's one-time link (widget sign-in on). `token` is a token that the host app signed with the widget secret, as for widget identify, when the portal's sign-in mode is sso; `next` is then the portal path to open, and `state` the value that the browser's sign-in page put in return_to. Each works once. The browser continues to the account sign-in, which finishes only in the browser that started the sign-in (login CSRF) and signs in only to a portal-only account that token sign-in created for this customer; another account with the email means the sign-in page. A browser GET is redirected (303) to the account sign-in with the grant, or to the portal home with signIn=failed when the code or token is invalid, already used or refused. Records no event.",
  action: "create",
  query: z.object({
    workspace: z.string().min(1).max(100).openapi({
      description:
        "The workspace ID whose portal to sign in to. With code, it must match the workspace the code was issued for.",
      example: "pfh0haxfpzowht3oi213cqos",
    }),
    code: z.string().max(2000).optional().openapi({
      description:
        "The one-time code from a widget portal link (createQuillsWidgetPortalSignIn). Valid for 2 minutes and once. Send code or token.",
    }),
    token: z.string().max(8192).optional().openapi({
      description:
        "A customer identity token that the host app signed with the widget secret, as for widget identify. Accepted only when the portal's sign-in mode is sso. Works once.",
    }),
    next: z.string().max(300).optional().openapi({
      description:
        "With token: the portal path to open after sign-in. An unsafe path falls back to the portal home.",
      example: "/my-feedback",
    }),
    state: z.string().max(64).optional().openapi({
      description:
        "With token: the 64-character hex value that the browser's sign-in page put in return_to. Binds the sign-in to the browser that started it.",
    }),
  }),
  response: z.object({
    grant: z.string().openapi({
      description:
        "A one-minute signed grant for the account sign-in. Empty when the code or token was already used.",
    }),
  }),
  responseDescription: "The grant for the account sign-in",
  errors: {
    403: "The matching token sign-in (widget link or sso) is off, or the customer has no email or is blocked",
    404: "The portal is off",
  },
  // A code or token that already signed someone in opens the portal signed out.
  replay: { grant: "" },
  redirect: {
    success: ({ grant }, { query }) =>
      grant
        ? `${API_BASE()}/api/auth/quills/portal-session?${new URLSearchParams({ grant })}`
        : `${portalHome(query?.workspace)}?signIn=failed`,
    failure: (_status, { query }) =>
      `${portalHome(query?.workspace)}?signIn=failed`,
  },
  event: {
    none: "The account sign-in owns the session; this records the receipt only",
  },
  handler: async ({ db, credential, workspaceId }) => {
    await requirePortal(db);
    const policy = await portalSignIn(db);
    if (
      credential.kind === "handoff"
        ? !policy.widgetSignIn
        : policy.mode !== "sso"
    )
      throw new HTTPException(403, {
        message: "Token sign-in is off for this portal",
      });
    const customerId =
      credential.kind === "handoff"
        ? credential.customerId
        : (await identifyCustomer(db, credential.raw)).identity.id;
    const [person] = await db
      .select({
        email: customer.email,
        name: customer.name,
        blockedAt: principal.blockedAt,
      })
      .from(customer)
      .innerJoin(principal, eq(principal.userId, customer.id))
      .where(eq(customer.id, customerId as typeof customer.$inferSelect.id));
    if (!person?.email || person.blockedAt)
      throw new HTTPException(403, { message: "This person cannot sign in" });
    return {
      grant: mintGrant("session", {
        workspaceId,
        customerId,
        next: credential.next,
        state: credential.state,
        email: person.email.toLowerCase(),
        name: person.name,
      }),
    };
  },
});

export default apiRouter().openapi(...tokenSignIn);
