import { refreshLockedSegment } from "./segment-refresh";
import {
  changedSchedule,
  intervalSchema,
  intervalFor,
  evaluationFields,
} from "./segment-schedule";
import { and, asc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";

import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import { segments, userSegments } from "../../database/quills/schema/segments";
import { defineQuillsRoute } from "../framework/define-route";
import { isCustomer, type PrincipalId } from "./customer";
import {
  fromStored,
  MAX_DYNAMIC_MEMBERS,
  rulesOutput,
  validRulesSchema,
  toStored,
  type Db,
} from "./segment-rules";
import { revenueDenied, seesRevenue } from "../feedback/schemas";

const memberCount = sql<number>`(select count(*)::int from ${userSegments} m where m.segment_id = ${segments.id})`;
const segmentFields = {
  id: segments.id,
  name: segments.name,
  slug: segments.slug,
  description: segments.description,
  type: segments.type,
  color: segments.color,
  rules: segments.rules,
  evaluationSchedule: segments.evaluationSchedule,
  lastEvaluatedAt: segments.lastEvaluatedAt,
  nextEvaluationAt: segments.nextEvaluationAt,
  evaluationStatus: segments.evaluationStatus,
  evaluationError: segments.evaluationError,
  lastMemberCount: segments.lastMemberCount,
  memberCount,
  createdAt: segments.createdAt,
  updatedAt: segments.updatedAt,
};
const segment = z
  .object({
    id: z.string().openapi({
      description: "Segment ID (TypeID).",
      example: "segment_01m8rz8c9mfk282gfr0xyb5ha1",
    }),
    name: z.string().openapi({
      description: "Display name of the segment.",
      example: "Enterprise customers",
    }),
    slug: z.string().openapi({
      description:
        "Stable identifier made from the name when the segment was created: lowercase letters, digits and hyphens, with `-2`, `-3`… added when taken. Renaming the segment doesn't change it. Signed widget identities name segments by slug in their `segments` claim.",
      example: "enterprise-customers",
    }),
    description: z.string().nullable().openapi({
      description: "Free-text description. Null when unset.",
      example: "Customers on the Enterprise plan.",
    }),
    type: z.string().openapi({
      description:
        "How members are chosen. `manual`: teammates add and remove them; `dynamic`: they come from `rules` each time the segment is evaluated.",
      example: "dynamic",
    }),
    color: z.string().openapi({
      description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
      example: "#6b7280",
    }),
    rules: rulesOutput.nullable(),
    ...evaluationFields,
    memberCount: z.number().openapi({
      description:
        "Number of customers in the segment. For a dynamic segment, as of its last evaluation.",
      example: 42,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the segment was created, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the segment was last changed, in ISO 8601 UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
  })
  .openapi({
    description:
      "A segment: a named group of customers, chosen by hand (`manual`) or by rules (`dynamic`).",
  });
type Row = Awaited<ReturnType<typeof loadSegment>>;
const toSegment = ({ evaluationSchedule, ...row }: Row) => ({
  evaluationInterval:
    row.type === "dynamic" ? intervalFor(evaluationSchedule) : null,
  ...row,
  rules: fromStored(row.rules),
  memberCount: Number(row.memberCount),
});
const params = z.object({
  segmentId: flexibleToTypeIdSchema("segment").openapi({
    description:
      "Segment ID. Accepts the TypeID or its UUID. Deleted segments are not found.",
    example: "segment_01m8rz8c9mfk282gfr0xyb5ha1",
  }),
});
const notFound = {
  404: "No segment with this ID in the workspace, or it was deleted",
};
type SegmentId = typeof segments.$inferSelect.id;
const color = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .optional()
  .openapi({
    description:
      "Badge color as a six-digit hex code in `#RRGGBB` form. Defaults to `#6b7280` on create; omitting it on update keeps it.",
    example: "#6366f1",
  });
const evaluation = z.object({
  segmentId: z.string().openapi({
    description: "ID of the evaluated segment (TypeID).",
    example: "segment_01m8rz8c9mfk282gfr0xyb5ha1",
  }),
  added: z.number().openapi({
    description: "Number of customers who joined the segment.",
    example: 5,
  }),
  removed: z.number().openapi({
    description: "Number of customers who left the segment.",
    example: 2,
  }),
  members: z.number().openapi({
    description:
      "Number of customers who match the rules, which is the segment's member count after the evaluation.",
    example: 42,
  }),
});
/** A rule on company revenue groups people by it, so it needs quills:view_revenue (#79). */
const onRevenue = (rules?: { conditions: { attribute: string }[] }) =>
  Boolean(rules?.conditions.some((c) => c.attribute === "company_mrr"));

async function loadSegment(db: Db, id: string, lock = false) {
  const query = db
    .select(segmentFields)
    .from(segments)
    .where(and(eq(segments.id, id as SegmentId), isNull(segments.deletedAt)))
    .limit(1);
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw new HTTPException(404, { message: "Segment not found" });
  return row;
}

/** A unique live slug from the name. */
async function slugFor(db: Db, name: string) {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "segment";
  const taken = await db
    .select({ slug: segments.slug })
    .from(segments)
    .where(
      and(
        isNull(segments.deletedAt),
        sql`${segments.slug} ~ ${`^${base}(-[0-9]+)?$`}`,
      ),
    );
  const used = new Set(taken.map((row) => row.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

const listSegments = defineQuillsRoute({
  method: "get",
  path: "/segments",
  operationId: "listQuillsSegments",
  summary: "List segments with member counts",
  description:
    "Lists the workspace's segments that aren't deleted, sorted by name, with their rules and member counts. Returns at most 500 segments, with no paging. Requires the `read` permission.",
  action: "read",
  response: z.object({
    segments: z.array(segment).openapi({
      description: "Segments sorted by name, up to 500.",
    }),
  }),
  responseDescription: "Live segments, up to 500",
  handler: async ({ db }) => ({
    segments: (
      await db
        .select(segmentFields)
        .from(segments)
        .where(isNull(segments.deletedAt))
        .orderBy(asc(segments.name))
        .limit(500)
    ).map(toSegment),
  }),
});

const attributeValues = defineQuillsRoute({
  method: "get",
  path: "/segments/attribute-values",
  operationId: "listQuillsSegmentAttributeValues",
  summary: "Suggest existing values for a segment rule attribute",
  description:
    "Suggests values for a segment rule from the existing values of a customer field: the most common values among identified customers first, then in alphabetical order. Leads, teammates, test customers and unset (null) values are left out. Requires the `read` permission.",
  action: "read",
  query: z.object({
    attribute: z.enum(["country", "locale", "name", "email"]).openapi({
      description:
        "Customer field to suggest values for. `country`: country code; `locale`: locale code; `name`: display name; `email`: email address.",
      example: "country",
    }),
    query: z.string().trim().max(200).default("").openapi({
      description:
        "Prefix that values must start with, ignoring case. Up to 200 characters after trimming. Defaults to empty, which matches every value.",
      example: "u",
    }),
    limit: z.coerce.number().int().min(1).max(50).default(20).openapi({
      description:
        "Maximum number of values to return, from 1 to 50. Defaults to 20.",
      example: 20,
    }),
  }),
  response: z.object({
    values: z
      .array(
        z.object({
          value: z.string().openapi({
            description: "A value of the field, as stored.",
            example: "US",
          }),
          count: z.number().openapi({
            description: "Number of identified customers with this value.",
            example: 318,
          }),
        }),
      )
      .openapi({
        description: "Values sorted by count (highest first), then by value.",
      }),
  }),
  responseDescription: "The most common values among identified customers",
  handler: async ({ db, query }) => {
    const column = {
      country: user.country,
      locale: user.locale,
      name: user.name,
      email: user.email,
    }[query.attribute];
    const rows = await db
      .select({ value: column, count: sql<number>`count(*)::int` })
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          isCustomer,
          eq(principal.type, "user"),
          sql`${column} is not null`,
          query.query
            ? sql`lower(${column}) like ${`${query.query.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`}`
            : undefined,
        ),
      )
      .groupBy(column)
      .orderBy(sql`count(*) desc`, asc(column))
      .limit(query.limit);
    return {
      values: rows.map((row) => ({
        value: String(row.value),
        count: Number(row.count),
      })),
    };
  },
});

const createSegment = defineQuillsRoute({
  method: "post",
  path: "/segments",
  operationId: "createQuillsSegment",
  summary: "Create a segment",
  description:
    "Creates a segment. Its slug is made from the name, with a number added when taken. A dynamic segment needs `rules` and a manual segment must not have them (400 otherwise). A new dynamic segment is due on the next worker tick unless scheduling is off. A rule on `company_mrr` requires the `view_revenue` permission (403 otherwise). Records a `segment.created` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  callerActions: true,
  body: z
    .object({
      name: z.string().trim().min(1).max(100).openapi({
        description:
          "Display name, 1 to 100 characters after trimming. It also seeds the slug.",
        example: "Enterprise customers",
      }),
      description: z.string().trim().max(500).nullable().optional().openapi({
        description:
          "Free-text description, up to 500 characters after trimming. Null or omitted leaves it unset.",
        example: "Customers on the Enterprise plan.",
      }),
      type: z.enum(["manual", "dynamic"]).openapi({
        description:
          "How members are chosen. `manual`: teammates add and remove them; `dynamic`: they come from `rules`. The type can't change later.",
        example: "dynamic",
      }),
      color,
      rules: validRulesSchema.optional(),
      evaluationInterval: intervalSchema.optional(),
    })
    .refine(
      (b) => b.type === "dynamic" || !b.evaluationInterval,
      "Only dynamic segments have schedules",
    )
    .refine((b) => (b.type === "dynamic") === Boolean(b.rules), {
      message: "A dynamic segment needs rules; a manual segment has none",
    }),
  response: segment,
  responseDescription: "The new segment",
  event: (_input, result) => ({
    type: "segment.created",
    entityType: "segment",
    entityId: result.id,
  }),
  handler: async ({ db, body, actions }) => {
    if (onRevenue(body.rules) && !seesRevenue(actions)) throw revenueDenied();
    const [row] = await db
      .insert(segments)
      .values({
        name: body.name,
        slug: await slugFor(db, body.name),
        description: body.description,
        type: body.type,
        color: body.color,
        rules: body.rules ? toStored(body.rules) : null,
        ...(body.type === "dynamic" &&
          changedSchedule(body.evaluationInterval ?? "1h", true)),
      })
      .returning({ id: segments.id });
    return toSegment(await loadSegment(db, row!.id));
  },
});

const updateSegment = defineQuillsRoute({
  method: "put",
  path: "/segments/{segmentId}",
  operationId: "updateQuillsSegment",
  summary: "Update a segment",
  description:
    "Changes the fields that are sent; send at least one. The type can't change, and renaming doesn't change the slug. `rules` replaces the rules of a dynamic segment (409 for a manual segment); members change only at the next evaluation. A rule on `company_mrr` requires the `view_revenue` permission (403 otherwise). Records a `segment.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  callerActions: true,
  params,
  body: z
    .object({
      name: z.string().trim().min(1).max(100).optional().openapi({
        description:
          "New display name, 1 to 100 characters after trimming. Omit it to keep the current name.",
        example: "Enterprise accounts",
      }),
      description: z.string().trim().max(500).nullable().optional().openapi({
        description:
          "New description, up to 500 characters after trimming. Null clears it; omitting it keeps it.",
        example: "Customers on the Enterprise plan.",
      }),
      color,
      rules: validRulesSchema.optional(),
      evaluationInterval: intervalSchema.optional(),
    })
    .refine((b) => Object.keys(b).length > 0, "Send at least one field"),
  response: segment,
  responseDescription: "The updated segment",
  errors: {
    ...notFound,
    409: "The segment is manual; only a dynamic segment has rules",
  },
  event: ({ params }) => ({
    type: "segment.updated",
    entityType: "segment",
    entityId: params.segmentId,
  }),
  handler: async ({ db, params, body, actions }) => {
    if (onRevenue(body.rules) && !seesRevenue(actions)) throw revenueDenied();
    const current = await loadSegment(db, params.segmentId, true);
    if ((body.rules || body.evaluationInterval) && current.type !== "dynamic")
      throw new HTTPException(409, {
        message: "Rules and schedules belong to dynamic segments only",
      });
    await db
      .update(segments)
      .set({
        name: body.name,
        description: body.description,
        color: body.color,
        rules: body.rules ? toStored(body.rules) : undefined,
        ...((body.rules || body.evaluationInterval) &&
          changedSchedule(
            body.evaluationInterval ?? intervalFor(current.evaluationSchedule),
            Boolean(body.rules),
          )),
      })
      .where(eq(segments.id, params.segmentId));
    return toSegment(await loadSegment(db, params.segmentId));
  },
});

const deleteSegment = defineQuillsRoute({
  method: "delete",
  path: "/segments/{segmentId}",
  operationId: "deleteQuillsSegment",
  summary: "Delete a segment",
  description:
    "Soft-deletes a segment and removes all its memberships. A deleted segment is left out of lists and is not found by the other segment routes. Records a `segment.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted segment (TypeID).",
      example: "segment_01m8rz8c9mfk282gfr0xyb5ha1",
    }),
  }),
  responseDescription: "The deleted segment",
  errors: notFound,
  event: ({ params }) => ({
    type: "segment.deleted",
    entityType: "segment",
    entityId: params.segmentId,
  }),
  handler: async ({ db, params }) => {
    await loadSegment(db, params.segmentId, true);
    await db
      .update(segments)
      .set({ deletedAt: new Date() })
      .where(eq(segments.id, params.segmentId));
    await db
      .delete(userSegments)
      .where(eq(userSegments.segmentId, params.segmentId));
    return { id: params.segmentId };
  },
});

const members = z.object({
  principalIds: z
    .array(flexibleToTypeIdSchema("principal"))
    .min(1)
    .max(100)
    .openapi({
      description:
        "Principal IDs of the customers, 1 to 100. Each accepts the TypeID or its UUID; repeated IDs count once. Leads can be members; teammates and test customers can't.",
      example: [
        "principal_01m8rz8c9mfk282gfax7mg8256",
        "principal_01m8rz8c9mfk282gfp8y4nkwnm",
      ],
    }),
});

/** Every ID must be a customer of this workspace, or nothing changes. */
async function assertCustomers(db: Db, ids: PrincipalId[]) {
  const unique = [...new Set(ids)];
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(principal)
    .innerJoin(user, eq(user.id, principal.userId))
    .where(and(isCustomer, inArray(principal.id, unique)));
  if (Number(row?.n) !== unique.length)
    throw new HTTPException(404, { message: "Person not found" });
  return unique;
}

async function manualSegment(db: Db, id: string) {
  const current = await loadSegment(db, id, true);
  if (current.type !== "manual")
    throw new HTTPException(409, {
      message: "Members of a dynamic segment come from its rules",
    });
}

const addMembers = defineQuillsRoute({
  method: "post",
  path: "/segments/{segmentId}/members",
  operationId: "addQuillsSegmentMembers",
  summary: "Add customers to a manual segment",
  description:
    "Adds customers to a manual segment. All or nothing: if any ID isn't a customer of the workspace, nothing changes (404). Customers already in the segment are skipped. Records a `segment.members_added` event with the number added. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: members,
  response: z.object({
    segmentId: z.string().openapi({
      description: "ID of the segment (TypeID).",
      example: "segment_01m8rz8c9mfk282gfr0xyb5ha1",
    }),
    added: z.number().openapi({
      description:
        "Number of customers added. Customers who were already members aren't counted.",
      example: 2,
    }),
  }),
  responseDescription: "How many memberships were added",
  errors: {
    404: "No live segment with this ID, or an ID in `principalIds` isn't a customer of the workspace",
    409: "The segment is dynamic; its members come from its rules",
  },
  event: ({ params }, result) => ({
    type: "segment.members_added",
    entityType: "segment",
    entityId: params.segmentId,
    payload: { added: String(result.added) },
  }),
  handler: async ({ db, params, body }) => {
    await manualSegment(db, params.segmentId);
    const ids = await assertCustomers(db, body.principalIds);
    const rows = await db
      .insert(userSegments)
      .values(
        ids.map((principalId) => ({
          principalId,
          segmentId: params.segmentId,
          addedBy: "manual" as const,
        })),
      )
      .onConflictDoNothing()
      .returning({ principalId: userSegments.principalId });
    return { segmentId: params.segmentId, added: rows.length };
  },
});

const removeMembers = defineQuillsRoute({
  method: "delete",
  path: "/segments/{segmentId}/members",
  operationId: "removeQuillsSegmentMembers",
  summary: "Remove customers from a manual segment",
  description:
    "Removes customers from a manual segment. All or nothing: if any ID isn't a customer of the workspace, nothing changes (404). Customers who aren't members are skipped. Records a `segment.members_removed` event with the number removed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: members,
  response: z.object({
    segmentId: z.string().openapi({
      description: "ID of the segment (TypeID).",
      example: "segment_01m8rz8c9mfk282gfr0xyb5ha1",
    }),
    removed: z.number().openapi({
      description:
        "Number of customers removed. Customers who weren't members aren't counted.",
      example: 1,
    }),
  }),
  responseDescription: "How many memberships were removed",
  errors: {
    404: "No live segment with this ID, or an ID in `principalIds` isn't a customer of the workspace",
    409: "The segment is dynamic; its members come from its rules",
  },
  event: ({ params }, result) => ({
    type: "segment.members_removed",
    entityType: "segment",
    entityId: params.segmentId,
    payload: { removed: String(result.removed) },
  }),
  handler: async ({ db, params, body }) => {
    await manualSegment(db, params.segmentId);
    const ids = await assertCustomers(db, body.principalIds);
    const rows = await db
      .delete(userSegments)
      .where(
        and(
          eq(userSegments.segmentId, params.segmentId),
          inArray(userSegments.principalId, ids),
        ),
      )
      .returning({ principalId: userSegments.principalId });
    return { segmentId: params.segmentId, removed: rows.length };
  },
});

function evaluationConflict(raw: unknown) {
  return raw &&
    typeof raw === "object" &&
    "conflict" in raw &&
    raw.conflict instanceof HTTPException
    ? raw.conflict
    : null;
}

const evaluateOne = defineQuillsRoute({
  method: "post",
  path: "/segments/{segmentId}/evaluate",
  operationId: "evaluateQuillsSegment",
  summary: "Rebuild the members of a dynamic segment from its rules",
  description: `Rebuilds the members of a dynamic segment from its current rules: adds the identified customers who match and removes the members who no longer do. Invalid stored rules return 409 without changing membership. Also returns 409 when the rules match more than ${MAX_DYNAMIC_MEMBERS} people. Records a \`segment.evaluated\` event with the numbers added and removed. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  params,
  response: evaluation,
  responseDescription: "The membership change",
  errors: {
    ...notFound,
    409: `The segment is manual, its stored rules are invalid, or its rules match more than ${MAX_DYNAMIC_MEMBERS} people`,
  },
  failure: (_called, raw) => evaluationConflict(raw),
  event: ({ params }, result, raw) =>
    evaluationConflict(raw)
      ? false
      : {
          type: "segment.evaluated",
          entityType: "segment",
          entityId: params.segmentId,
          payload: {
            added: String(result.added),
            removed: String(result.removed),
          },
        },
  handler: async ({ db, params }) => {
    const current = await loadSegment(db, params.segmentId, true);
    if (current.type !== "dynamic")
      throw new HTTPException(409, { message: "The segment is not dynamic" });
    const result = await refreshLockedSegment(db, current);
    // Preserve the failed refresh status and retry time without a membership event.
    return (
      result.counts ?? {
        segmentId: current.id,
        added: 0,
        removed: 0,
        members: Number(current.memberCount),
        conflict: new HTTPException(409, { message: result.error }),
      }
    );
  },
});

const EVALUATE_ALL_LIMIT = 25;

const evaluateAll = defineQuillsRoute({
  method: "post",
  path: "/segments/evaluate",
  operationId: "evaluateQuillsAllSegments",
  summary: "Rebuild the members of the dynamic segments",
  description: `Rebuilds the members of the workspace's dynamic segments from their rules, as \`POST /segments/{segmentId}/evaluate\` does for one: the first ${EVALUATE_ALL_LIMIT} segments that aren't deleted, in ID order. \`truncated\` says that more exist. The remaining segments are queued for a full refresh. A segment with invalid rules or more than ${MAX_DYNAMIC_MEMBERS} matching people is skipped and keeps its members. Records one \`segment.evaluated_all\` event with the number of segments evaluated. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  response: z.object({
    results: z
      .array(
        evaluation.extend({
          skipped: z.boolean().openapi({
            description: `Whether the segment was skipped because its rules are invalid or match more than ${MAX_DYNAMIC_MEMBERS} people. A skipped segment keeps its members, and its counts are 0.`,
            example: false,
          }),
        }),
      )
      .openapi({
        description: "One result per evaluated segment, in ID order.",
      }),
    truncated: z.boolean().openapi({
      description: `Whether more than ${EVALUATE_ALL_LIMIT} dynamic segments exist, so some were not evaluated.`,
      example: false,
    }),
  }),
  responseDescription: "The membership change per segment",
  event: ({ workspaceId }, result) => ({
    type: "segment.evaluated_all",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { segments: String(result.results.length) },
  }),
  handler: async ({ db }) => {
    const rows = await db
      .select({
        id: segments.id,
        rules: segments.rules,
        evaluationSchedule: segments.evaluationSchedule,
      })
      .from(segments)
      .where(and(eq(segments.type, "dynamic"), isNull(segments.deletedAt)))

      .orderBy(asc(segments.id))
      .limit(EVALUATE_ALL_LIMIT + 1)
      .for("update");
    const results = [];
    for (const row of rows.slice(0, EVALUATE_ALL_LIMIT)) {
      const { counts: result } = await refreshLockedSegment(db, row);
      results.push(
        result
          ? { ...result, skipped: false }
          : {
              segmentId: row.id,
              added: 0,
              removed: 0,
              members: 0,
              skipped: true,
            },
      );
    }
    if (rows.length > EVALUATE_ALL_LIMIT)
      await db
        .update(segments)
        .set({ nextEvaluationAt: sql`now()`, updatedAt: segments.updatedAt })
        .where(
          and(
            eq(segments.type, "dynamic"),
            isNull(segments.deletedAt),
            gte(segments.id, rows[EVALUATE_ALL_LIMIT]!.id),
          ),
        );
    return { results, truncated: rows.length > EVALUATE_ALL_LIMIT };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listSegments)
  .openapi(...attributeValues)
  .openapi(...createSegment)
  .openapi(...evaluateAll)
  .openapi(...updateSegment)
  .openapi(...deleteSegment)
  .openapi(...addMembers)
  .openapi(...removeMembers)
  .openapi(...evaluateOne);
