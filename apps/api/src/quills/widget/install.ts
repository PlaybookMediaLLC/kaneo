import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { kvStore } from "../../database/quills/schema/kv";
import { segments } from "../../database/quills/schema/segments";
import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import { defineQuillsRoute } from "../framework/define-route";
import { readPortalSignIn } from "../framework/portal-sign-in";
import { parseJson, portalOn } from "../settings/area";
import { widgetTabs } from "../settings/widget-tabs";

// Redeems the pairing code that mintQuillsWidgetInstallCode stores hashed. The code is the
// teammate's grant: a host-app install agent trades it, at most twice within 15 minutes, for
// the widget signing secret and non-sensitive workspace setup metadata, keeping the secret
// in a server-only environment variable.

const redeem = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/widget/install-context",
  operationId: "redeemQuillsWidgetInstallCode",
  summary: "Redeem a widget install pairing code",
  description:
    "Returns the widget signing secret and workspace setup metadata (enabled tabs, portal sign-in flags, defined user attributes and manual segment slugs) to the holder of a live pairing code, and turns the widget on. Needs no other credential: the code from mintQuillsWidgetInstallCode is the grant, redeemable at most twice within 15 minutes. Keep the secret in a server-only environment variable and use HTTPS. Records a `settings.widget_install_code_redeemed` event. Limited to 20 attempts per client IP and workspace per 15 minutes.",
  action: "update",
  rateLimit: { limit: 20, windowSeconds: 15 * 60 },
  body: z.object({
    code: z.string().trim().min(8).max(80).openapi({
      description: "The pairing code that a teammate minted",
    }),
  }),
  response: z.object({
    signingSecret: z.string().openapi({
      description:
        "The widget secret that signs identify tokens (HS256). Keep it server-side.",
    }),
    tabs: z
      .object({
        home: z
          .boolean()
          .openapi({ description: "The home tab", example: true }),
        messenger: z.boolean().openapi({
          description: "The messenger (chat) tab",
          example: true,
        }),
        feedback: z.boolean().openapi({
          description: "The feedback tab",
          example: true,
        }),
        changelog: z.boolean().openapi({
          description: "The changelog tab",
          example: true,
        }),
        help: z.boolean().openapi({
          description: "The help center tab",
          example: false,
        }),
        tickets: z.boolean().openapi({
          description: "The tickets tab",
          example: true,
        }),
      })
      .openapi({ description: "Which widget tabs are on" }),
    portalEnabled: z.boolean().openapi({
      description: "Whether the portal is on",
      example: true,
    }),
    widgetSignIn: z.boolean().openapi({
      description:
        "Whether the widget may open the portal already signed in. False while the portal is off.",
      example: false,
    }),
    userAttributes: z
      .array(
        z.object({
          key: z.string().openapi({
            description: "The attribute key to use as an identify claim",
            example: "plan_tier",
          }),
          label: z.string().openapi({
            description: "The attribute's display label",
            example: "Plan tier",
          }),
          type: z.string().openapi({
            description:
              "The attribute's value type: string, number, boolean, date or currency",
            example: "string",
          }),
        }),
      )
      .openapi({
        description:
          "The defined user attributes, by key, at most 50; identify claims with these keys are stored",
      }),
    manualSegments: z
      .array(
        z.object({
          slug: z.string().openapi({
            description: "The segment slug to send in the segments claim",
            example: "beta-testers",
          }),
          name: z.string().openapi({
            description: "The segment name",
            example: "Beta testers",
          }),
        }),
      )
      .openapi({
        description:
          "Manual segments that identify can assign, by slug, at most 50",
      }),
  }),
  responseDescription: "The widget signing secret and workspace setup metadata",
  errors: {
    404: "The code is unknown, expired or already redeemed twice, or no widget secret exists",
  },
  allowKeys: ["signingSecret"],
  event: ({ workspaceId }) => ({
    type: "settings.widget_install_code_redeemed",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) => {
    const used = await db
      .update(kvStore)
      .set({
        value: sql`jsonb_set(${kvStore.value}, '{remaining}', to_jsonb((${kvStore.value}->>'remaining')::int - 1))`,
      })
      .where(
        and(
          eq(kvStore.workspaceKey, "_"),
          eq(
            kvStore.key,
            sql`'widget:install-pairing:' || encode(sha256(convert_to(${body.code}, 'UTF8')), 'hex')`,
          ),
          sql`${kvStore.expiresAt} > now()`,
          sql`coalesce((${kvStore.value}->>'remaining')::int, 0) > 0`,
        ),
      )
      .returning({ key: kvStore.key });
    if (!used.length)
      throw new HTTPException(404, {
        message: "Invalid or expired install code",
      });
    const [row] = await db
      .select({
        id: settings.id,
        widgetSecret: settings.widgetSecret,
        widgetConfig: settings.widgetConfig,
        portalConfig: settings.portalConfig,
      })
      .from(settings)
      .limit(1)
      .for("update");
    // The mint route creates the secret; a missing one means it was never minted here.
    if (!row?.widgetSecret)
      throw new HTTPException(404, {
        message: "Invalid or expired install code",
      });
    const nextWidgetConfig = {
      ...parseJson(row.widgetConfig),
      enabled: true,
    };
    await db
      .update(settings)
      .set({
        widgetConfig: JSON.stringify(nextWidgetConfig),
      })
      .where(eq(settings.id, row.id));
    const attrs = await db
      .select({
        key: userAttributeDefinitions.key,
        label: userAttributeDefinitions.label,
        type: userAttributeDefinitions.type,
      })
      .from(userAttributeDefinitions)
      .orderBy(asc(userAttributeDefinitions.key))
      .limit(50);
    const segs = await db
      .select({
        slug: segments.slug,
        name: segments.name,
      })
      .from(segments)
      .where(and(eq(segments.type, "manual"), isNull(segments.deletedAt)))
      .orderBy(asc(segments.slug))
      .limit(50);
    const portalEnabled = portalOn(row.portalConfig);
    const signIn = readPortalSignIn(row.portalConfig);
    return {
      signingSecret: row.widgetSecret,
      tabs: widgetTabs(nextWidgetConfig),
      portalEnabled,
      widgetSignIn: portalEnabled && signIn.widgetSignIn,
      userAttributes: attrs,
      manualSegments: segs,
    };
  },
});

export default apiRouter().openapi(...redeem);
