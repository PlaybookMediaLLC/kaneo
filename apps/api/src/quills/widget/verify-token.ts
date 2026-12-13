import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { verifyIdentityToken, widgetEnabled } from "../framework/audience";
import {
  attributeClaims,
  claimedAttributes,
  previewClaimedCompany,
  previewClaimedSegments,
  type IdentifyWarning,
} from "./identify-claims";
import { parseCoreIdentityClaims } from "./identify-customer";
import { bool, parseJson } from "../settings/area";

// Read-only dry-run verification of a host-signed ssoToken. Host developers, CI checks and AI
// install agents use it to verify their JWT signer and workspace attribute/segment mapping
// without creating test customers, principals or widget sessions.

const verifyToken = defineQuillsRoute({
  audience: "widget",
  signIn: false,
  method: "post",
  path: "/widget/verify-token",
  operationId: "verifyQuillsWidgetToken",
  summary: "Verify a host-signed widget identity token without creating a user",
  description:
    "Checks a host app's HS256 ssoToken as identifyQuillsWidgetVisitor would, without creating a customer, principal or widget session. Validates signature, expiry, required claims (sub and email) and optional attributes, manual segments and company claims without reading or writing customer rows (does not check blocked accounts or existing email collisions). Needs no widget session. Writes nothing. Limited to 30 attempts per client IP and workspace per 15 minutes.",
  action: "read",
  rateLimit: { limit: 30, windowSeconds: 15 * 60 },
  body: z.object({
    ssoToken: z.string().min(1).max(8192).openapi({
      description:
        "An HS256 JWT that the host app's backend signed with the widget secret",
      example:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjdXN0LTQyIiwiZW1haWwiOiJqYW5lQGV4YW1wbGUuY29tIiwiZXhwIjoxNzk2MTM4MDAwfQ.c2lnbmF0dXJl",
    }),
  }),
  response: z.object({
    valid: z.literal(true).openapi({
      description: "Always true: an invalid token answers 403",
      example: true,
    }),
    claims: z
      .object({
        sub: z.string().openapi({
          description: "The host app's user ID (sub or id claim)",
          example: "cust-42",
        }),
        email: z.string().openapi({
          description: "The email claim",
          example: "jane@example.com",
        }),
        name: z.string().nullable().openapi({
          description:
            "The name, from name or firstName and lastName. Null when absent.",
          example: "Jane Doe",
        }),
        avatarUrl: z.string().nullable().openapi({
          description: "The avatar URL claim. Null when absent.",
          example: "https://cdn.example.com/avatars/jane.png",
        }),
        attributes: z
          .array(
            z.object({
              key: z.string().openapi({
                description: "A user attribute key that a definition matches",
                example: "plan_tier",
              }),
              value: z.union([z.string(), z.number(), z.boolean()]).openapi({
                description: "The value identify would store",
                example: "pro",
              }),
            }),
          )
          .openapi({ description: "The custom attributes identify would set" }),
        segments: z.array(z.string()).openapi({
          description: "The manual segment slugs identify would apply",
          example: ["beta-testers"],
        }),
        company: z
          .object({
            id: z.string().openapi({
              description: "The company's ID in the host app (external ID)",
              example: "acct-981",
            }),
            name: z.string().openapi({
              description: "The company name",
              example: "Example Corp",
            }),
            domain: z.string().nullable().openapi({
              description:
                "The company domain. Null when absent or ignored (see warnings).",
              example: "example.com",
            }),
          })
          .nullable()
          .openapi({
            description:
              "The company identify would link: the first of the companies claim. Null when none applies.",
          }),
      })
      .openapi({ description: "The claims as identify would apply them" }),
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
                "ATTRIBUTE_IGNORED: a custom attribute matched no user attribute definition, or exceeded the limit. SEGMENT_IGNORED: a segment slug would not be applied. COMPANY_IGNORED: a company claim would not be applied (only the first company is used). COMPANY_DOMAIN_IGNORED: the company's domain is invalid or belongs to another company.",
              example: "SEGMENT_IGNORED",
            }),
          field: z.string().openapi({
            description:
              "The claim that would not be applied, such as an attribute key, segments:<slug> or companies[1]",
            example: "segments:vip",
          }),
        }),
      )
      .openapi({
        description:
          "Claims that identify would receive but not apply; the token is still valid",
      }),
  }),
  responseDescription: "The verified token claims and any non-fatal warnings",
  errors: {
    403: "The widget is off, no widget secret is set, or the ssoToken is invalid or expired",
  },
  event: {
    none: "Read-only dry-run token verification creates no database rows.",
  },
  handler: async ({ db, body }) => {
    const [config] = await db
      .select({
        widgetConfig: settings.widgetConfig,
        widgetSecret: settings.widgetSecret,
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

    const core = parseCoreIdentityClaims(raw);

    const storedWidget = parseJson(config.widgetConfig);
    const warnings: IdentifyWarning[] = [];
    const { set: attributes, ignored: ignoredAttributes } =
      await claimedAttributes(db, attributeClaims(raw), {
        autoRegister: bool(storedWidget.autoRegisterTraits, false),
        dryRun: true,
      });
    for (const field of ignoredAttributes)
      warnings.push({ code: "ATTRIBUTE_IGNORED", field });

    const { applied: appliedSegments, ignored: ignoredSegments } =
      await previewClaimedSegments(db, raw.segments);
    for (const slug of ignoredSegments)
      warnings.push({ code: "SEGMENT_IGNORED", field: `segments:${slug}` });

    const { company, warnings: companyWarnings } = await previewClaimedCompany(
      db,
      raw.companies,
    );
    warnings.push(...companyWarnings);

    return {
      valid: true as const,
      claims: {
        sub: core.sub,
        email: core.email,
        name: core.name ?? null,
        avatarUrl: core.avatarUrl ?? null,
        attributes: Object.entries(attributes).map(([key, value]) => ({
          key,
          value,
        })),
        segments: appliedSegments,
        company,
      },
      warnings,
    };
  },
});

export default apiRouter().openapi(...verifyToken);
