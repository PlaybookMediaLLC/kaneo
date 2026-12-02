import { and, eq, inArray, isNull } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { segments } from "../../database/quills/schema/segments";
import { defineQuillsRoute } from "../framework/define-route";
import { parseJson, record } from "../settings/area";

// Teammate writer for the private-portal policy that evaluateQuillsMyPortalAccess reads.

/** Lowercase, strip a leading "@", drop entries that are not a bare domain. */
function normalizeDomains(raw: string[]) {
  const domains = new Set<string>();
  for (const entry of raw) {
    const domain = entry.trim().toLowerCase().replace(/^@/, "");
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) domains.add(domain);
  }
  return [...domains];
}

const access = z.object({
  visibility: z.enum(["public", "private"]).openapi({
    description:
      "Who may open the portal. public: anyone. private: only workspace members and the customers that allowedDomains, allowedSegmentIds, an accepted portal invite or widget token sign-in admit.",
    example: "private",
  }),
  allowedDomains: z.array(z.string()).openapi({
    description:
      "Email domains, lowercase and without a leading @, whose signed-in customers with a verified email may open a private portal.",
    example: ["example.com"],
  }),
  allowedSegmentIds: z.array(z.string()).openapi({
    description:
      "Customer segments whose members (with a verified email) may open a private portal.",
    example: ["segment_01m8rxfrbhfzr9r837k90wcggm"],
  }),
});

const updateAccess = defineQuillsRoute({
  method: "put",
  path: "/settings/portal/access",
  operationId: "updateQuillsPortalAccess",
  summary: "Update who may open a private portal",
  description:
    "Replaces the private-portal access policy that evaluateQuillsMyPortalAccess applies. Requires the `manage_settings` permission. visibility is always set; allowedDomains and allowedSegmentIds keep their stored value when omitted. Domains are trimmed, lowercased and stripped of a leading @, and entries that are not a bare domain are dropped. Unknown or deleted segments are dropped. A workspace member always has access. Records a `settings.portal_access_updated` event.",
  action: "manage_settings",
  body: z.object({
    visibility: z.enum(["public", "private"]).openapi({
      description:
        "public: anyone may open the portal. private: only workspace members and admitted customers.",
      example: "private",
    }),
    allowedDomains: z
      .array(z.string().max(253))
      .max(100)
      .optional()
      .openapi({
        description:
          "Email domains whose verified customers may open a private portal, such as example.com or @example.com. Replaces the stored list; omit to keep it.",
        example: ["example.com"],
      }),
    allowedSegmentIds: z
      .array(flexibleToTypeIdSchema("segment"))
      .max(100)
      .optional()
      .openapi({
        description:
          "Segments whose members may open a private portal. Replaces the stored list; omit to keep it, send [] to clear it.",
        example: ["segment_01m8rxfrbhfzr9r837k90wcggm"],
      }),
  }),
  response: access,
  responseDescription: "The portal access policy",
  event: ({ workspaceId }, result) => ({
    type: "settings.portal_access_updated",
    entityType: "settings",
    entityId: workspaceId,
    payload: { visibility: result.visibility },
  }),
  handler: async ({ db, body }) => {
    const [row] = await db
      .select({ id: settings.id, portalConfig: settings.portalConfig })
      .from(settings)
      .limit(1)
      .for("update");
    if (!row) throw new Error("Albus settings were not initialized");
    const config = parseJson(row.portalConfig);
    const before = record(config.access);
    const strings = (value: unknown) =>
      Array.isArray(value)
        ? value.filter((v): v is string => typeof v === "string")
        : [];
    const requested = [...new Set(body.allowedSegmentIds ?? [])];
    const next = {
      ...before,
      visibility: body.visibility,
      allowedDomains: body.allowedDomains
        ? normalizeDomains(body.allowedDomains)
        : strings(before.allowedDomains),
      allowedSegmentIds: body.allowedSegmentIds
        ? requested.length
          ? (
              await db
                .select({ id: segments.id })
                .from(segments)
                .where(
                  and(
                    inArray(segments.id, requested),
                    isNull(segments.deletedAt),
                  ),
                )
            ).map((segment) => segment.id as string)
          : []
        : strings(before.allowedSegmentIds),
    };
    await db
      .update(settings)
      .set({ portalConfig: JSON.stringify({ ...config, access: next }) })
      .where(eq(settings.id, row.id));
    return {
      visibility: next.visibility,
      allowedDomains: next.allowedDomains,
      allowedSegmentIds: next.allowedSegmentIds,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...updateAccess,
);
