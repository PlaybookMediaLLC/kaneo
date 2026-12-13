import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import {
  mintWidgetSession,
  verifyIdentityToken,
  widgetEnabled,
} from "../framework/audience";
import { mergeAnonymousSession } from "./anonymous-merge";
import { votedPostIds } from "./identify-claims";
import { identifyCustomer } from "./identify-customer";
import { portalSignIn } from "../portal/sign-in-settings";
import { httpUrl } from "../portal/feedback/viewer";
import { signInLinkAvailable } from "../framework/sign-in-link";
import { bool, parseJson, portalOn } from "../settings/area";

// Verified-only identify: the host app's backend signs an HS256 JWT with the widget secret,
// and only that token can name a customer. There is no unverified email path.

/** How the widget can take an identified visitor to the portal, while the portal is on. */
async function handoff(
  db: Parameters<typeof portalSignIn>[0],
  portalConfig: string | null,
) {
  const open = portalOn(portalConfig);
  const portalSignInOn = open && (await portalSignIn(db)).widgetSignIn;
  return {
    canPortalHandoff: portalSignInOn || (open && signInLinkAvailable()),
    portalSignIn: portalSignInOn,
  };
}

const identify = defineQuillsRoute({
  audience: "widget",
  signIn: false,
  method: "post",
  path: "/widget/identify",
  operationId: "identifyQuillsWidgetVisitor",
  summary: "Identify a widget visitor with a signed token",
  description:
    "Creates or updates the customer that the host app's signed ssoToken names and returns a 7-day widget session token to send as `Authorization: Bearer <token>`. Works without a session; an anonymous session token sent as the Bearer token and as previousToken is merged into the identified person. The token needs sub (or id), email and exp, at most one hour after iat (or after now without iat); a future iat is refused. Optional claims: name, or firstName and lastName; avatarURL (or avatar); custom attributes, top level or in a traits object, that match a user attribute definition (at most 50; others are dropped and reported in warnings); companies (the first, by its id, becomes the person's company), segments (at most 50 manual segment slugs; it replaces the widget-sourced memberships, and a missing claim removes them). Identify also subscribes the person to the changelog when the workspace auto-subscribes. A profile that a portal sign-in linked to an account resolves only by its sub and email together, and the token never changes its name, email or avatar. canPortalHandoff is true while the portal is on and the widget can take the visitor there: portalSignIn says it signs them in at once (POST /widget/portal-sign-in, when a teammate turned widget sign-in on); otherwise POST /widget/portal-link mails a sign-in link, when the instance can mail one (mail delivery on, login form on, no captcha). Records a `user.identified` event, and a `user.lead_merged` event when an anonymous session was merged. Limited to 60 attempts per client IP and workspace per 15 minutes.",
  action: "create",
  rateLimit: { limit: 60, windowSeconds: 15 * 60 },
  body: z.object({
    ssoToken: z.string().min(1).max(8192).openapi({
      description:
        "An HS256 JWT that the host app's backend signed with the widget secret",
      example:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjdXN0LTQyIiwiZW1haWwiOiJqYW5lQGV4YW1wbGUuY29tIiwiZXhwIjoxNzk2MTM4MDAwfQ.c2lnbmF0dXJl",
    }),
    /**
     * The widget's anonymous session token, sent also as the Bearer token: its conversations,
     * votes and other activity move to the identified person, and the anonymous session ends.
     */
    previousToken: z.string().min(1).max(200).optional().openapi({
      description:
        "The widget's anonymous session token, also sent as the Bearer token. Its activity moves to the identified person and the anonymous session ends. Omit when there was no anonymous session.",
    }),
  }),
  response: z.object({
    sessionToken: z.string().openapi({
      description:
        "The widget session token for `Authorization: Bearer <token>`, valid for 7 days",
      example: "Xk2v9QpL0sR4tW8yZ1aB3cD5eF7gH9jK2mN4pQ6rS8u",
    }),
    principalId: z.string().openapi({
      description: "The identified person's principal ID",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
    /** The anonymous principal whose activity moved to this person, or null. */
    mergedPrincipalId: z.string().nullable().openapi({
      description:
        "The anonymous principal whose activity moved to this person. Null when nothing was merged.",
      example: null,
    }),
    user: z
      .object({
        id: z.string().openapi({
          description: "The customer ID",
          example: "user_01m8rxfrbhfzr9r84qkepvgcsq",
        }),
        name: z.string().openapi({
          description: "The customer's name",
          example: "Jane Doe",
        }),
        email: z.string().nullable().openapi({
          description: "The customer's email. Null when none is stored.",
          example: "jane@example.com",
        }),
        avatarUrl: z.string().nullable().openapi({
          description: "The customer's avatar URL. Null when none is set.",
          example: "https://cdn.example.com/avatars/jane.png",
        }),
      })
      .openapi({ description: "The identified customer" }),
    canPortalHandoff: z.boolean().openapi({
      description:
        "Whether the widget can take the visitor to the portal, by instant sign-in or a mailed link",
      example: true,
    }),
    /** The portal opens with this visitor signed in (gap G-17); else the link is mailed. */
    portalSignIn: z.boolean().openapi({
      description:
        "Whether the portal opens with this visitor signed in (createQuillsWidgetPortalSignIn). False: the widget mails a sign-in link instead.",
      example: false,
    }),
    /** The live posts the person voted on, newest first, at most 500. */
    votedPostIds: z.array(z.string()).openapi({
      description:
        "The posts that the person voted on and that are not deleted, newest vote first, at most 500",
      example: ["post_01m8rxfrbhfzr9r837k90wcggm"],
    }),
    /** Claims that were received but not applied; the identify still succeeded. */
    warnings: z
      .array(
        z.object({
          code: z
            .enum([
              "ATTRIBUTE_IGNORED",
              "SEGMENT_IGNORED",
              "COMPANY_IGNORED",
              "COMPANY_DOMAIN_IGNORED",
            ])
            .openapi({
              description:
                "ATTRIBUTE_IGNORED: a custom attribute matched no user attribute definition, or exceeded the limit. SEGMENT_IGNORED: a segment slug was not applied. COMPANY_IGNORED: a company claim was not applied (only the first company is used). COMPANY_DOMAIN_IGNORED: the company's domain was invalid or belongs to another company.",
              example: "ATTRIBUTE_IGNORED",
            }),
          field: z.string().openapi({
            description:
              "The claim that was not applied, such as an attribute key, segments:<slug> or companies[1]",
            example: "plan_tier",
          }),
        }),
      )
      .openapi({
        description:
          "Claims that were received but not applied; the identify still succeeded",
      }),
  }),
  responseDescription: "The widget session and the identified customer",
  errors: {
    403: "The widget is off, no widget secret is set, the ssoToken is invalid or expired, or the person is blocked",
    409: "The email belongs to another customer",
  },
  allowKeys: ["sessionToken"],
  event: (_input, result) => [
    {
      type: "user.identified",
      entityType: "principal",
      entityId: result.principalId,
    },
    ...(result.mergedPrincipalId
      ? [
          {
            type: "user.lead_merged" as const,
            entityType: "principal" as const,
            entityId: result.principalId,
            payload: { leadPrincipalId: result.mergedPrincipalId },
          },
        ]
      : []),
  ],
  handler: async ({ db, body, caller }) => {
    const [config] = await db
      .select({
        widgetConfig: settings.widgetConfig,
        widgetSecret: settings.widgetSecret,
        portalConfig: settings.portalConfig,
      })
      .from(settings)
      .limit(1);
    if (!widgetEnabled(config?.widgetConfig ?? null))
      throw new HTTPException(403, { message: "Widget is not enabled" });
    if (!config?.widgetSecret)
      throw new HTTPException(403, {
        message: "Widget identify is not configured",
      });
    const raw = verifyIdentityToken(body.ssoToken, config.widgetSecret);
    if (!raw)
      throw new HTTPException(403, { message: "Invalid or expired ssoToken" });
    const storedWidget = parseJson(config.widgetConfig);
    const { identity, person, warnings } = await identifyCustomer(db, raw, {
      autoRegisterTraits: bool(storedWidget.autoRegisterTraits, false),
    });
    // The Bearer resolved to the caller's anonymous session; the body names the same session.
    const mergedPrincipalId =
      body.previousToken && caller.principalId
        ? await mergeAnonymousSession(
            db,
            body.previousToken,
            caller.principalId,
            person.id,
          )
        : null;
    const session = await mintWidgetSession(
      db,
      { principalId: person.id, customerId: identity.id },
      config.widgetSecret,
    );
    return {
      sessionToken: session.token,
      principalId: person.id,
      mergedPrincipalId,
      user: {
        id: identity.id,
        name: identity.name,
        email: identity.email,
        avatarUrl: httpUrl(identity.image),
      },
      // Gap G-17: widget/portal-sign-in.ts signs the visitor in at once; else portal-link.ts mails a
      // Kaneo sign-in link and the portal links the profiles (portal/widget-link.ts).
      ...(await handoff(db, config.portalConfig)),
      votedPostIds: await votedPostIds(db, person.id),
      warnings,
    };
  },
});

export default apiRouter().openapi(...identify);
