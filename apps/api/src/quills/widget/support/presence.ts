import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { apiRouter, z } from "../../../openapi";
import { principal, settings } from "../../../database/quills/schema/auth";
import { widgetEnabled } from "../../framework/audience";
import { bool, parseJson, record } from "../../settings/area";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { httpUrl } from "../../portal/feedback/viewer";
import { notFound } from "../../support/customer/model";
import { presenceSchema, teamPresence } from "../../support/presence";

// Workspace-wide messenger reads that need no visitor: team availability and the avatar cluster.
// Both are public while the widget is on. Neither returns an ID or an email.

/** 404 while the widget is off; otherwise its stored config. */
async function requireWidget(db: Database) {
  const [row] = await db
    .select({ widgetConfig: settings.widgetConfig })
    .from(settings)
    .limit(1);
  if (!widgetEnabled(row?.widgetConfig ?? null)) throw notFound("Widget");
  return parseJson(row!.widgetConfig);
}

const presence = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/widget/presence",
  operationId: "getQuillsWidgetPresence",
  summary: "Get the team's messenger availability",
  description:
    "Returns whether the support team is available in the messenger. Needs no credential and returns no ID or email. agentsOnline is true while a teammate who is not set to away has the inbox open (sendQuillsAgentHeartbeat). withinOfficeHours follows the workspace office hours. Answers 404 while the widget is off.",
  action: "read",
  response: presenceSchema,
  responseDescription: "The team's availability",
  handler: async ({ db }) => {
    await requireWidget(db);
    return teamPresence(db);
  },
});

const avatars = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/widget/team-avatars",
  operationId: "listQuillsWidgetTeamAvatars",
  summary: "List up to four teammate avatars for the widget header",
  description:
    "Lists the display name and avatar of up to four teammate principals, oldest first: never a customer, a visitor or a service principal. Needs no credential and returns no ID or email. Empty while Home's team avatars are off. Answers 404 while the widget is off.",
  action: "read",
  response: z.object({
    items: z
      .array(
        z.object({
          name: z.string().openapi({
            description: "The teammate's display name",
            example: "Sam Lee",
          }),
          avatarUrl: z.string().nullable().openapi({
            description: "The teammate's avatar URL. Null when none is set.",
            example: "https://cdn.example.com/avatars/sam.png",
          }),
        }),
      )
      .openapi({ description: "Up to four teammates" }),
  }),
  responseDescription: "Teammate avatars",
  handler: async ({ db }) => {
    const stored = await requireWidget(db);
    if (!bool(record(stored.home).showTeamAvatars, true)) return { items: [] };
    // ponytail: a former member keeps a teammate principal and can appear; a public route has no platform read for the roster.
    const rows = await db
      .select({ name: principal.displayName, avatarUrl: principal.avatarUrl })
      .from(principal)
      .where(
        and(
          isNotNull(principal.kaneoUserId),
          eq(principal.type, "user"),
          isNull(principal.testOwnerPrincipalId),
          isNotNull(principal.displayName),
        ),
      )
      .orderBy(asc(principal.createdAt), asc(principal.id))
      .limit(4);
    return {
      items: rows.map((row) => ({
        name: row.name!,
        avatarUrl: httpUrl(row.avatarUrl),
      })),
    };
  },
});

export default apiRouter()
  .openapi(...presence)
  .openapi(...avatars);
