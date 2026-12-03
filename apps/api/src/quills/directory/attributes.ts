import { asc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { companyAttributeDefinitions } from "../../database/quills/schema/company-attributes";
import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import { defineQuillsRoute } from "../framework/define-route";

// User and company attribute definitions share one shape and one set of routes.

const types = ["string", "number", "boolean", "date", "currency"] as const;
const currencies = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "CHF",
  "CNY",
  "INR",
  "BRL",
] as const;
const typeDescription =
  "Data type that values are converted to when they are set. `string`: text; `number`: a number; `boolean`: `true` or `false` (the strings `true` and `false` are accepted); `date`: a date or time, stored as an ISO 8601 UTC timestamp; `currency`: a number, in the currency of `currencyCode`.";
const definition = z
  .object({
    id: z.string().openapi({
      description:
        "Attribute definition ID: a TypeID with the `user_attr` prefix for a user attribute, or `company_attr` for a company attribute.",
      example: "user_attr_01m8rz8c9mfk282gg5mnrnbnra",
    }),
    key: z.string().openapi({
      description:
        "Key that values are stored under: in a customer's attributes for a user attribute, in a company's custom attributes for a company attribute. Unique per kind in the workspace. It can't change.",
      example: "seats",
    }),
    label: z.string().openapi({
      description: "Display name shown to teammates.",
      example: "Seats",
    }),
    description: z.string().nullable().openapi({
      description: "Free-text description. Null when unset.",
      example: "Number of paid seats on the account.",
    }),
    type: z.enum(types).openapi({
      description: typeDescription,
      example: "number",
    }),
    currencyCode: z.string().nullable().openapi({
      description:
        "ISO 4217 currency code, used by `currency` attributes. Null when unset.",
      example: null,
    }),
    externalKey: z.string().nullable().openapi({
      description:
        "Name of the matching field in an external source, such as a customer data platform trait. For a user attribute, an inbound identify from an integration reads the value under this name, or under `key` when it is null. Null when unset.",
      example: "seat_count",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the definition was created, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the definition was last changed, in ISO 8601 UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
  })
  .openapi({
    description:
      "An attribute definition: a typed custom field for customers (user attribute) or companies (company attribute). Setting an attribute value needs a definition with that key.",
  });
const editable = {
  label: z.string().trim().min(1).max(128).openapi({
    description:
      "Display name shown to teammates, 1 to 128 characters after trimming.",
    example: "Seats",
  }),
  description: z.string().trim().max(512).nullable().optional().openapi({
    description:
      "Free-text description, up to 512 characters after trimming. Null clears it; on update, omitting it keeps it.",
    example: "Number of paid seats on the account.",
  }),
  type: z.enum(types).openapi({
    description: `${typeDescription} Changing the type on update doesn't convert values already stored.`,
    example: "number",
  }),
  currencyCode: z.enum(currencies).nullable().optional().openapi({
    description:
      "ISO 4217 currency code for a `currency` attribute. On create, it is stored only when `type` is `currency`; an update stores it as sent. Null clears it; on update, omitting it keeps it.",
    example: "USD",
  }),
  externalKey: z.string().trim().max(256).nullable().optional().openapi({
    description:
      "Name of the matching field in an external source, such as a customer data platform trait, up to 256 characters after trimming. For a user attribute, an inbound identify from an integration reads the value under this name instead of `key`. Null clears it; on update, omitting it keeps it.",
    example: "seat_count",
  }),
};

function attributeRoutes<K extends "user" | "company">(kind: K) {
  const table =
    kind === "user" ? userAttributeDefinitions : companyAttributeDefinitions;
  const fields = {
    id: table.id,
    key: table.key,
    label: table.label,
    description: table.description,
    type: table.type,
    currencyCode: table.currencyCode,
    externalKey: table.externalKey,
    createdAt: table.createdAt,
    updatedAt: table.updatedAt,
  };
  const Kind = kind === "user" ? "User" : "Company";
  // Literal path types keep the typed client's route tree intact.
  const path = `/${kind}-attributes` as const;
  const holder = kind === "user" ? "customers" : "companies";
  const params = z.object({
    attributeId: flexibleToTypeIdSchema(
      kind === "user" ? "user_attr" : "company_attr",
    ).openapi({
      description: `${Kind} attribute definition ID. Accepts the TypeID (\`${kind === "user" ? "user_attr" : "company_attr"}\` prefix) or its UUID.`,
      example:
        kind === "user"
          ? "user_attr_01m8rz8c9mfk282gg5mnrnbnra"
          : "company_attr_01m8rz8c9mfk282ggca7jfq2kc",
    }),
  });
  const notFound = {
    404: `No ${kind} attribute definition with this ID in the workspace`,
  };
  const entityType = `${kind}_attribute` as const;

  const list = defineQuillsRoute({
    method: "get",
    path,
    operationId: `listQuills${Kind}Attributes`,
    summary: `List ${kind} attribute definitions`,
    description: `Lists the workspace's ${kind} attribute definitions, the typed custom fields of ${holder}, sorted by label. Returns at most 500, with no paging. Requires the \`read\` permission.`,
    action: "read",
    response: z.object({
      attributes: z.array(definition).openapi({
        description: "Attribute definitions sorted by label, up to 500.",
      }),
    }),
    responseDescription: "Attribute definitions, up to 500",
    handler: async ({ db }) => ({
      attributes: await db
        .select(fields)
        .from(table)
        .orderBy(asc(table.label))
        .limit(500),
    }),
  });

  const create = defineQuillsRoute({
    method: "post",
    path,
    operationId: `createQuills${Kind}Attribute`,
    summary: `Create a ${kind} attribute definition`,
    description: `Creates a ${kind} attribute definition, so ${holder} can hold values under its key. Records a \`${entityType}.created\` event with the key. Requires the \`manage_settings\` permission.`,
    action: "manage_settings",
    body: z.object({
      // Keys starting with "_" are reserved for internal metadata.
      key: z
        .string()
        .trim()
        .min(1)
        .max(64)
        .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/)
        .openapi({
          description:
            "Key that values are stored under, 1 to 64 characters after trimming: letters, digits, `_`, `.` and `-`, starting with a letter or digit (keys starting with `_` are reserved). Must be unused by another definition of this kind (409 otherwise). It can't change later.",
          example: "seats",
        }),
      ...editable,
    }),
    response: definition,
    responseDescription: "The new definition",
    errors: {
      409: `Another ${kind} attribute definition in the workspace already has this key`,
    },
    event: (_input, result) => ({
      type: `${entityType}.created`,
      entityType,
      entityId: result.id,
      payload: { key: result.key },
    }),
    handler: async ({ db, body }) => {
      const [taken] = await db
        .select({ id: table.id })
        .from(table)
        .where(eq(table.key, body.key))
        .limit(1);
      if (taken)
        throw new HTTPException(409, {
          message: "An attribute with that key already exists",
        });
      const [row] = await db
        .insert(table)
        .values({
          key: body.key,
          label: body.label,
          description: body.description,
          type: body.type,
          currencyCode: body.type === "currency" ? body.currencyCode : null,
          externalKey: body.externalKey,
        })
        .returning(fields);
      return row!;
    },
  });

  const update = defineQuillsRoute({
    method: "put",
    path: `${path}/{attributeId}` as const,
    operationId: `updateQuills${Kind}Attribute`,
    summary: `Update a ${kind} attribute definition`,
    description: `Changes the fields that are sent; send at least one. The key can't change. Changing \`type\` doesn't convert values already stored on ${holder}. Records a \`${entityType}.updated\` event. Requires the \`manage_settings\` permission.`,
    action: "manage_settings",
    params,
    body: z
      .object(editable)
      .partial()
      .refine((b) => Object.keys(b).length > 0, "Send at least one field"),
    response: definition,
    responseDescription: "The updated definition",
    errors: notFound,
    event: ({ params }) => ({
      type: `${entityType}.updated`,
      entityType,
      entityId: params.attributeId,
    }),
    handler: async ({ db, params, body }) => {
      const [row] = await db
        .update(table)
        .set({
          label: body.label,
          description: body.description,
          type: body.type,
          currencyCode: body.currencyCode,
          externalKey: body.externalKey,
          updatedAt: new Date(),
        })
        .where(eq(table.id, params.attributeId))
        .returning(fields);
      if (!row)
        throw new HTTPException(404, { message: "Attribute not found" });
      return row;
    },
  });

  const remove = defineQuillsRoute({
    method: "delete",
    path: `${path}/{attributeId}` as const,
    operationId: `deleteQuills${Kind}Attribute`,
    summary: `Delete a ${kind} attribute definition`,
    description: `Deletes a ${kind} attribute definition for good. Values already stored under its key stay on ${holder}, but the directory routes refuse a new value for that key (400) until a definition with the key exists again. Records a \`${entityType}.deleted\` event. Requires the \`manage_settings\` permission.`,
    action: "manage_settings",
    params,
    response: z.object({
      id: z.string().openapi({
        description: "ID of the deleted definition (TypeID).",
        example:
          kind === "user"
            ? "user_attr_01m8rz8c9mfk282gg5mnrnbnra"
            : "company_attr_01m8rz8c9mfk282ggca7jfq2kc",
      }),
    }),
    responseDescription: "The deleted definition",
    errors: notFound,
    event: ({ params }) => ({
      type: `${entityType}.deleted`,
      entityType,
      entityId: params.attributeId,
    }),
    handler: async ({ db, params }) => {
      const rows = await db
        .delete(table)
        .where(eq(table.id, params.attributeId))
        .returning({ id: table.id });
      if (!rows.length)
        throw new HTTPException(404, { message: "Attribute not found" });
      return rows[0]!;
    },
  });

  return apiRouter<BaseVariables & { workspaceId: string }>()
    .openapi(...list)
    .openapi(...create)
    .openapi(...update)
    .openapi(...remove);
}

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .route("/", attributeRoutes("user"))
  .route("/", attributeRoutes("company"));
