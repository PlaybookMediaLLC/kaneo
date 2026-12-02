import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { ticketTypes } from "../../database/quills/schema/ticket-types";
import { tickets } from "../../database/quills/schema/tickets";
import { hexColor } from "../feedback/schemas";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { FIELD_TYPES, fieldsSchema } from "./ticket-fields";
import { uniqueSlug } from "./ticket-statuses";
import { TICKET_KINDS } from "./ticket-view";

const params = z.object({
  ticketTypeId: flexibleToTypeIdSchema("ticket_type").openapi({
    description: "Ticket type ID. Accepts the TypeID or its UUID.",
    example: "ticket_type_01m8rxs1h9fk3s7qpfdw6vvggn",
  }),
});
const categoryDescription =
  "Fixed ticket category the type belongs to, which decides ticket behavior. `customer`: a request from a customer, paired with their conversation and shown to them in the portal; `back_office`: internal work that customers don't see; `tracker`: an issue that groups other tickets, whose status changes and replies can cascade to the tickets it tracks.";
const typeSchema = z.object({
  id: z.string().openapi({
    description: "Ticket type ID (TypeID).",
    example: "ticket_type_01m8rxs1h9fk3s7qpfdw6vvggn",
  }),
  name: z.string().openapi({
    description: "Display name of the type.",
    example: "Refund request",
  }),
  slug: z.string().openapi({
    description:
      "Unique machine name: lowercase letters, digits and underscores.",
    example: "refund_request",
  }),
  category: z.enum(TICKET_KINDS).openapi({
    description: categoryDescription,
    example: "customer",
  }),
  icon: z.string().nullable().openapi({
    description:
      "Icon name shown next to the type. Null when the type has no icon.",
    example: "receipt",
  }),
  color: z.string().openapi({
    description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
    example: "#6b7280",
  }),
  fields: z
    .array(
      z.object({
        key: z.string().openapi({
          description:
            "Machine key of the field. Answers are stored on the ticket's custom attributes under this key.",
          example: "order_number",
        }),
        label: z.string().openapi({
          description: "Label shown on the form.",
          example: "Order number",
        }),
        type: z.enum(FIELD_TYPES).openapi({
          description:
            "Input type. `text` and `long_text`: free text; `number`: a number; `select`: one of `options`; `date`: an ISO 8601 date or date-time; `checkbox`: a boolean.",
          example: "text",
        }),
        required: z.boolean().openapi({
          description: "Whether an answer is required.",
          example: true,
        }),
        visibleToCustomer: z.boolean().openapi({
          description:
            "Whether the field appears on the requester's intake form in the portal and widget.",
          example: true,
        }),
        order: z.number().openapi({
          description: "Sort order on the form; lower values come first.",
          example: 10,
        }),
        options: z
          .array(z.string())
          .optional()
          .openapi({
            description: "Choices of a `select` field. Absent for other types.",
            example: ["Billing", "Shipping", "Returns"],
          }),
      }),
    )
    .openapi({ description: "Intake form fields of the type." }),
  isDefault: z.boolean().openapi({
    description:
      "Whether this is its category's default type, preselected when a teammate creates a ticket of that category. Each category has at most one non-archived default.",
    example: true,
  }),
  position: z.number().openapi({
    description:
      "Sort position within the category; lists order by category, then position, then name.",
    example: 0,
  }),
  intakeVisible: z.boolean().openapi({
    description:
      "Whether customers can pick the type when they open a ticket in the portal or widget. Only applies to `customer` types.",
    example: true,
  }),
  archived: z.boolean().openapi({
    description:
      "Whether the type is archived. Archived types keep their tickets but aren't offered for new tickets.",
    example: false,
  }),
  ticketCount: z.number().openapi({
    description: "Number of non-deleted tickets that use the type.",
    example: 42,
  }),
});
type Row = typeof ticketTypes.$inferSelect;
const slug = z
  .string()
  .trim()
  .max(50)
  .regex(
    /^[a-z0-9][a-z0-9_]*$/,
    "Use lowercase letters, digits and underscores",
  )
  .openapi({
    description:
      "Unique machine name, up to 50 characters: a lowercase letter or digit followed by lowercase letters, digits and underscores.",
    example: "refund_request",
  });
const editable = {
  name: z.string().trim().min(1).max(50).openapi({
    description: "Display name, 1 to 50 characters after trimming.",
    example: "Refund request",
  }),
  icon: z.string().trim().max(50).nullable().openapi({
    description:
      "Icon name, up to 50 characters. Null or an empty string removes the icon.",
    example: "receipt",
  }),
  color: hexColor,
  fields: fieldsSchema,
  intakeVisible: z.boolean().openapi({
    description:
      "Whether customers can pick the type when they open a ticket in the portal or widget. Only applies to `customer` types.",
    example: true,
  }),
  position: z.number().int().min(0).max(10000).openapi({
    description:
      "Sort position within the category, an integer from 0 to 10000.",
    example: 1,
  }),
};

const usage = async (db: Database, id: Row["id"]) =>
  (
    await db
      .select({ n: sql<number>`count(*)::int` })
      .from(tickets)
      .where(and(eq(tickets.ticketTypeId, id), isNull(tickets.deletedAt)))
  )[0]!.n;
const view = async (db: Database, row: Row) => ({
  ...row,
  archived: row.deletedAt !== null,
  ticketCount: await usage(db, row.id),
});
/** One live default per category: the caller demotes the current one first. */
const demoteDefault = (db: Database, category: Row["category"]) =>
  db
    .update(ticketTypes)
    .set({ isDefault: false })
    .where(
      and(
        eq(ticketTypes.category, category),
        eq(ticketTypes.isDefault, true),
        isNull(ticketTypes.deletedAt),
      ),
    );
async function findType(db: Database, id: Row["id"], archived = false) {
  const [row] = await db
    .select()
    .from(ticketTypes)
    .where(
      and(
        eq(ticketTypes.id, id),
        archived
          ? isNotNull(ticketTypes.deletedAt)
          : isNull(ticketTypes.deletedAt),
      ),
    )
    .for("update");
  if (!row) throw new HTTPException(404, { message: "Ticket type not found" });
  return row;
}

const listTypes = defineQuillsRoute({
  method: "get",
  path: "/ticket-types",
  operationId: "listQuillsTicketTypes",
  summary: "List ticket types and their form fields",
  description:
    "Lists the workspace's ticket types with their intake fields and ticket counts, ordered by category (`customer`, `back_office`, `tracker`), then position, then name. Returns at most 500 types, with no pagination. Requires the `read` permission.",
  action: "read",
  query: z.object({
    includeArchived: z.enum(["true", "false"]).default("false").openapi({
      description: "`true` also returns archived types. Defaults to `false`.",
      example: "false",
    }),
    category: z.enum(TICKET_KINDS).optional().openapi({
      description: "Only return types of this category. Omit for all.",
      example: "customer",
    }),
  }),
  response: z.object({
    items: z
      .array(typeSchema)
      .openapi({ description: "Ticket types in display order." }),
  }),
  responseDescription: "The ticket types",
  handler: async ({ db, query }) => {
    const rows = await db
      .select()
      .from(ticketTypes)
      .where(
        and(
          query.includeArchived === "true"
            ? undefined
            : isNull(ticketTypes.deletedAt),
          query.category && eq(ticketTypes.category, query.category),
        ),
      )
      .orderBy(
        sql`case ${ticketTypes.category} when 'customer' then 0 when 'back_office' then 1 else 2 end`,
        asc(ticketTypes.position),
        asc(ticketTypes.name),
      )
      // ponytail: a type registry is tens of rows; the cap only bounds a broken import.
      .limit(500);
    const counts = new Map(
      (
        await db
          .select({ id: tickets.ticketTypeId, n: sql<number>`count(*)::int` })
          .from(tickets)
          .where(
            and(isNotNull(tickets.ticketTypeId), isNull(tickets.deletedAt)),
          )
          .groupBy(tickets.ticketTypeId)
      ).map((r) => [r.id, r.n]),
    );
    return {
      items: rows.map((row) => ({
        ...row,
        archived: row.deletedAt !== null,
        ticketCount: counts.get(row.id) ?? 0,
      })),
    };
  },
});

const createType = defineQuillsRoute({
  method: "post",
  path: "/ticket-types",
  operationId: "createQuillsTicketType",
  summary: "Create a ticket type",
  description:
    "Creates a ticket type at the end of its category. Without a `slug`, one is derived from the name, with a numeric suffix when taken. `isDefault: true` makes it the category's default and demotes the current default. Requires the `manage_settings` permission. Records a `ticket_type.created` event.",
  action: "manage_settings",
  body: z.object({
    name: editable.name,
    category: z.enum(TICKET_KINDS).openapi({
      description: `${categoryDescription} Can't change later while tickets use the type.`,
      example: "customer",
    }),
    slug: slug.optional(),
    icon: editable.icon.optional(),
    color: editable.color.optional().openapi({
      description:
        "Badge color as a six-digit hex code in `#RRGGBB` form. Defaults to `#6b7280`.",
      example: "#2563eb",
    }),
    fields: editable.fields.optional(),
    intakeVisible: z.boolean().optional().openapi({
      description:
        "Whether customers can pick the type when they open a ticket in the portal or widget. Only applies to `customer` types. Defaults to `true`.",
      example: true,
    }),
    isDefault: z.boolean().optional().openapi({
      description:
        "`true` makes the new type its category's default, demoting the current one. Defaults to `false`.",
      example: false,
    }),
  }),
  response: typeSchema,
  responseDescription: "The new ticket type",
  errors: {
    404: "Not returned by this route",
    409: "Another ticket type already uses the slug",
  },
  event: (_input, type) => ({
    type: "ticket_type.created",
    entityType: "ticket_type",
    entityId: type.id,
  }),
  handler: async ({ db, body }) => {
    const { next } = (
      await db
        .select({
          next: sql<number>`coalesce(max(${ticketTypes.position}) + 1, 0)::int`,
        })
        .from(ticketTypes)
        .where(
          and(
            eq(ticketTypes.category, body.category),
            isNull(ticketTypes.deletedAt),
          ),
        )
    )[0]!;
    if (body.isDefault) await demoteDefault(db, body.category);
    const [row] = await db
      .insert(ticketTypes)
      .values({
        name: body.name,
        slug:
          body.slug ?? (await uniqueSlug(db, ticketTypes, body.name, "type")),
        category: body.category,
        icon: body.icon || null,
        color: body.color ?? "#6b7280",
        fields: body.fields ?? [],
        intakeVisible: body.intakeVisible ?? true,
        isDefault: body.isDefault ?? false,
        position: next,
      })
      .onConflictDoNothing()
      .returning();
    if (!row)
      throw new HTTPException(409, {
        message: "A ticket type with this slug already exists",
      });
    return view(db, row);
  },
});

const updateType = defineQuillsRoute({
  method: "patch",
  path: "/ticket-types/{ticketTypeId}",
  operationId: "updateQuillsTicketType",
  summary: "Update a ticket type",
  description:
    "Changes the fields you send and leaves the others as they are. Send at least one field. The category can change only while no non-deleted ticket uses the type, and never for the category's default type. A default can't be unset directly: make another type the default instead. Replacing `fields` doesn't rewrite answers already stored on tickets. Archived types can't be updated. Requires the `manage_settings` permission. Records a `ticket_type.updated` event.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: editable.name.optional(),
      slug: slug.optional(),
      icon: editable.icon.optional(),
      color: editable.color.optional(),
      fields: editable.fields.optional(),
      intakeVisible: editable.intakeVisible.optional(),
      position: editable.position.optional(),
      category: z
        .enum(TICKET_KINDS)
        .optional()
        .openapi({
          description: `${categoryDescription} Only changes while no ticket uses the type.`,
          example: "back_office",
        }),
      isDefault: z.boolean().optional().openapi({
        description:
          "`true` makes the type its category's default and demotes the current one. `false` is refused for the current default.",
        example: true,
      }),
    })
    .refine(
      (b) => Object.values(b).some((v) => v !== undefined),
      "Send at least one field",
    ),
  response: typeSchema,
  responseDescription: "The updated ticket type",
  errors: {
    404: "Ticket type not found or archived",
    409: "Tickets use the type and the category changed, the change unsets or moves the category default, or another type uses the slug",
  },
  event: ({ params }) => ({
    type: "ticket_type.updated",
    entityType: "ticket_type",
    entityId: params.ticketTypeId,
  }),
  handler: async ({ db, params, body }) => {
    const existing = await findType(db, params.ticketTypeId);
    const category = body.category ?? existing.category;
    if (category !== existing.category && (await usage(db, existing.id)) > 0)
      throw new HTTPException(409, {
        message:
          "Tickets use this type. Archive it and create a new type instead.",
      });
    if (body.isDefault === false && existing.isDefault)
      throw new HTTPException(409, {
        message:
          "Cannot unset the category default. Set another type as default instead.",
      });
    if (existing.isDefault && category !== existing.category)
      throw new HTTPException(409, {
        message:
          "Set another default for this category before moving its default type.",
      });
    const promote = body.isDefault === true && !existing.isDefault;
    if (promote) await demoteDefault(db, category);
    const [row] = await db
      .update(ticketTypes)
      .set({
        name: body.name,
        slug: body.slug,
        icon: body.icon === undefined ? undefined : body.icon || null,
        color: body.color,
        fields: body.fields,
        intakeVisible: body.intakeVisible,
        position: body.position,
        category,
        ...(promote && { isDefault: true }),
      })
      .where(eq(ticketTypes.id, existing.id))
      .returning()
      .catch((error: { cause?: { code?: string }; code?: string }) => {
        if ((error.cause?.code ?? error.code) === "23505")
          throw new HTTPException(409, {
            message: "Another ticket type uses this slug",
          });
        throw error;
      });
    return view(db, row!);
  },
});

const archiveType = defineQuillsRoute({
  method: "post",
  path: "/ticket-types/{ticketTypeId}/archive",
  operationId: "archiveQuillsTicketType",
  summary: "Archive a ticket type",
  description:
    "Archives a ticket type. Tickets keep the type, but it's no longer offered for new tickets. Archiving the category's default leaves the category without a default until another type is made the default. Requires the `manage_settings` permission. Records a `ticket_type.archived` event.",
  action: "manage_settings",
  params,
  response: typeSchema,
  responseDescription: "The archived ticket type",
  errors: {
    404: "Ticket type not found or already archived",
    409: "Not returned by this route",
  },
  event: ({ params }) => ({
    type: "ticket_type.archived",
    entityType: "ticket_type",
    entityId: params.ticketTypeId,
  }),
  handler: async ({ db, params }) => {
    const existing = await findType(db, params.ticketTypeId);
    const [row] = await db
      .update(ticketTypes)
      .set({ deletedAt: new Date() })
      .where(eq(ticketTypes.id, existing.id))
      .returning();
    return view(db, row!);
  },
});

const restoreType = defineQuillsRoute({
  method: "post",
  path: "/ticket-types/{ticketTypeId}/restore",
  operationId: "restoreQuillsTicketType",
  summary: "Restore an archived ticket type",
  description:
    "Restores an archived ticket type so it's offered for new tickets again. It comes back as its category's default only when it was the default and the category has no other non-archived default now. Requires the `manage_settings` permission. Records a `ticket_type.restored` event.",
  action: "manage_settings",
  params,
  response: typeSchema,
  responseDescription: "The restored ticket type",
  errors: {
    404: "Ticket type not found or not archived",
    409: "Not returned by this route",
  },
  event: ({ params }) => ({
    type: "ticket_type.restored",
    entityType: "ticket_type",
    entityId: params.ticketTypeId,
  }),
  handler: async ({ db, params }) => {
    const existing = await findType(db, params.ticketTypeId, true);
    const [liveDefault] = existing.isDefault
      ? await db
          .select({ id: ticketTypes.id })
          .from(ticketTypes)
          .where(
            and(
              eq(ticketTypes.category, existing.category),
              eq(ticketTypes.isDefault, true),
              isNull(ticketTypes.deletedAt),
            ),
          )
      : [];
    const [row] = await db
      .update(ticketTypes)
      .set({ deletedAt: null, isDefault: existing.isDefault && !liveDefault })
      .where(eq(ticketTypes.id, existing.id))
      .returning();
    return view(db, row!);
  },
});

/** Teammate routes for the ticket type registry and its intake forms. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listTypes)
  .openapi(...createType)
  .openapi(...updateType)
  .openapi(...archiveType)
  .openapi(...restoreType);
