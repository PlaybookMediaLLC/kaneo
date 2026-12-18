import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { parseJson } from "./area";
import branding from "./branding";
import brands from "./brands";
import products from "../products/settings";
import developer from "./developer";
import labs, { resolveFlags } from "./labs";
import notificationDefaults from "./notification-defaults";
import portal from "./portal";
import presets from "./presets";
import receipts from "./receipts";
import widget from "./widget";

const overview = defineQuillsRoute({
  method: "get",
  path: "/settings",
  operationId: "listQuillsSettings",
  summary: "Get the workspace settings overview",
  description:
    "Returns the workspace name and slug, which product modules are on, and the settings areas that have their own routes. The name and slug belong to the workspace and are read-only here. Secrets are never included. Requires the `read` permission.",
  action: "read",
  response: z.object({
    name: z
      .string()
      .openapi({ description: "The workspace name", example: "Acme" }),
    slug: z.string().openapi({
      description: "The workspace slug, used in portal and API URLs",
      example: "acme",
    }),
    modules: z
      .object({
        feedback: z.boolean().openapi({
          description:
            "Whether feedback boards are on. Always true: feedback is the portal home page.",
          example: true,
        }),
        roadmap: z
          .boolean()
          .openapi({ description: "Whether the roadmap is on", example: true }),
        changelog: z.boolean().openapi({
          description: "Whether the changelog is on",
          example: true,
        }),
        helpCenter: z.boolean().openapi({
          description: "Whether the help center is on",
          example: true,
        }),
        supportInbox: z.boolean().openapi({
          description: "Whether the support inbox (conversations) is on",
          example: true,
        }),
        supportTickets: z.boolean().openapi({
          description: "Whether support tickets are on",
          example: true,
        }),
        statusPage: z.boolean().openapi({
          description: "Whether the status page is on",
          example: true,
        }),
        surveys: z
          .boolean()
          .openapi({ description: "Whether surveys are on", example: false }),
        ai: z.boolean().openapi({
          description: "Whether AI features are on",
          example: false,
        }),
      })
      .openapi({
        description:
          "Product modules and whether each is on. Turning a module off hides it; its data stays.",
      }),
    areas: z.array(z.string()).openapi({
      description:
        "The settings areas, each read with GET /settings/{area} and changed with PUT /settings/{area}",
      example: ["portal", "branding", "widget", "developer", "labs"],
    }),
  }),
  responseDescription: "Settings overview",
  handler: async ({ db }) => {
    const [row] = await db
      .select({
        name: settings.name,
        slug: settings.slug,
        featureFlags: settings.featureFlags,
      })
      .from(settings)
      .limit(1);
    if (!row) throw new Error("Albus settings were not initialized");
    return {
      name: row.name,
      slug: row.slug,
      modules: resolveFlags(parseJson(row.featureFlags)),
      areas: ["portal", "branding", "widget", "developer", "labs"],
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...overview)
  .route("/", portal)
  .route("/", branding)
  .route("/", brands)
  .route("/", products)
  .route("/", widget)
  .route("/", developer)
  .route("/", labs)
  .route("/", presets)
  .route("/", notificationDefaults)
  .route("/", receipts);
