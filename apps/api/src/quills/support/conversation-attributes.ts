import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { conversations } from "../../database/quills/schema/conversation";
import { conversationAttributeDefinitions as definitions } from "../../database/quills/schema/conversation-attributes";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { someField } from "../feedback/schemas";
import {
  attributeEntries,
  attributeEntry,
  conflict,
  uniqueConflict,
  conversationParams,
  findConversation,
  notFound,
  notTestConversation,
} from "./conversation-model";

const attributeParams = z.object({
  attributeId: flexibleToTypeIdSchema("conv_attr").openapi({
    description:
      "Conversation attribute definition ID. Accepts the TypeID or its UUID.",
    example: "conv_attr_01m8rzdgxqecrb410c7gx47pba",
  }),
});
const key = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/\s+/g, "_"))
  .pipe(
    z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9_]+$/, "Use letters, digits and underscores"),
  )
  .openapi({
    description:
      "Machine key the values are stored under. Trimmed, lowercased and with whitespace runs turned into `_`; the result must be 1 to 64 lowercase letters, digits and underscores. Must be unique in the workspace, archived definitions included. Can't be changed later.",
    example: "plan_tier",
  });
const fieldTypes = definitions.fieldType.enumValues;
const fieldTypeDescription =
  "Kind of value the attribute holds. `text`: a string; `number`: a finite number; `select`: one option ID; `multi_select`: an array of option IDs; `checkbox`: true or false; `date`: a date string.";
const selectTypes = new Set(["select", "multi_select"]);
const description = z.string().trim().max(512).nullable().optional();
const optionInput = z.object({
  label: z.string().trim().min(1).max(100).openapi({
    description:
      "Option label shown to teammates, 1 to 100 characters after trimming.",
    example: "Enterprise",
  }),
  description: description.openapi({
    description:
      "Optional help text for the option, up to 512 characters. Null or empty stores none.",
    example: "Annual contract with a dedicated account manager.",
  }),
});
const option = z.object({
  id: z.string().openapi({
    description:
      "Stable option ID: the value stored on conversations. It never changes when the label does.",
    example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
  }),
  label: z.string().openapi({
    description: "Option label shown to teammates.",
    example: "Enterprise",
  }),
  description: z.string().nullish().openapi({
    description: "Help text for the option. Null or absent when there is none.",
    example: "Annual contract with a dedicated account manager.",
  }),
});
const sourceHintDescription =
  "Display-only hint of who is expected to fill the attribute. `ai`: AI detection; `workflow`: a workflow; `agent`: a teammate. Null for no hint. It doesn't restrict who can write values.";
const attribute = z
  .object({
    id: z.string().openapi({
      description: "Conversation attribute definition ID (TypeID).",
      example: "conv_attr_01m8rzdgxqecrb410c7gx47pba",
    }),
    key: z.string().openapi({
      description:
        "Machine key the values are stored under on each conversation. Never changes, and stays reserved after archiving.",
      example: "plan_tier",
    }),
    label: z.string().openapi({
      description: "Label shown to teammates.",
      example: "Plan tier",
    }),
    description: z.string().nullable().openapi({
      description:
        "Help text shown with the attribute. Null when there is none.",
      example: "The customer's billing plan.",
    }),
    fieldType: z.enum(fieldTypes).openapi({
      description: `${fieldTypeDescription} Never changes after creation.`,
      example: "select",
    }),
    options: z.array(option).nullable().openapi({
      description:
        "Choices of a `select` or `multi_select` attribute, in display order. Null for the other field types.",
    }),
    requiredToClose: z.boolean().openapi({
      description:
        "Whether the attribute must have a value before a teammate closes a conversation. Closing without it returns 409 naming the missing attributes.",
      example: false,
    }),
    sourceHint: z.string().nullable().openapi({
      description: sourceHintDescription,
      example: "ai",
    }),
    aiDetect: z.boolean().openapi({
      description:
        "Whether the attribute is opted in to AI detection, which picks one of its options for a conversation. `select` attributes only.",
      example: true,
    }),
    detectOnClose: z.boolean().openapi({
      description:
        "Whether AI detection should also run when a teammate closes a conversation. `select` attributes only; meaningful with `aiDetect`.",
      example: false,
    }),
    archivedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the definition was archived, in ISO 8601 UTC. Null while it's active. Archived definitions leave pickers but their stored values stay readable.",
      example: null,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the definition was created, in ISO 8601 UTC.",
      example: "2026-03-02T15:04:11.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the definition last changed, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
  })
  .openapi({ description: "A conversation attribute definition." });
const attributeMissing =
  "The attribute definition doesn't exist in this workspace";
const fields = {
  id: definitions.id,
  key: definitions.key,
  label: definitions.label,
  description: definitions.description,
  fieldType: definitions.fieldType,
  options: definitions.options,
  requiredToClose: definitions.requiredToClose,
  sourceHint: definitions.sourceHint,
  aiDetect: definitions.aiDetect,
  detectOnClose: definitions.detectOnClose,
  archivedAt: definitions.archivedAt,
  createdAt: definitions.createdAt,
  updatedAt: definitions.updatedAt,
};
const sourceHint = z
  .enum(["ai", "workflow", "agent"])
  .nullable()
  .optional()
  .openapi({
    description: `${sourceHintDescription} On create, omitted means no hint; on update, omit it to keep the current hint.`,
    example: "ai",
  });
type AttributeId = TypeId<"conv_attr">;
const toOption = (input: z.output<typeof optionInput>, id?: string) => ({
  // The stable stored value; labels can change.
  id: id ?? `opt_${crypto.randomUUID()}`,
  label: input.label,
  description: input.description || null,
});
const invalid = (message: string) => new HTTPException(400, { message });

/** A definition of this workspace, or 404. `lock` holds the row so parallel option edits cannot drop an option. */
async function findAttribute(db: Database, id: AttributeId, lock = false) {
  const query = db
    .select(fields)
    .from(definitions)
    .where(eq(definitions.id, id));
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw notFound("Attribute");
  return row;
}

/** AI detection is for select attributes only, as in the source. */
function checkAiDetect(
  fieldType: string,
  flags: { aiDetect?: boolean; detectOnClose?: boolean },
) {
  if ((flags.aiDetect || flags.detectOnClose) && fieldType !== "select")
    throw invalid("AI detection is only available on select attributes");
}

const listAttributes = defineQuillsRoute({
  method: "get",
  path: "/conversation-attributes",
  operationId: "listQuillsConversationAttributes",
  summary: "List conversation attribute definitions",
  description:
    "Lists the workspace's conversation attribute definitions, ordered by label, at most 500 with no pagination. Archived definitions are left out unless `includeArchived=true`. Requires the `read` permission.",
  action: "read",
  query: z.object({
    includeArchived: z.enum(["true", "false"]).default("false").openapi({
      description:
        "Whether to include archived definitions. Defaults to `false`.",
      example: "false",
    }),
  }),
  response: z.object({
    items: z
      .array(attribute)
      .openapi({ description: "Attribute definitions, ordered by label." }),
  }),
  responseDescription: "The attribute definitions",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db, query }) => ({
    items: await db
      .select(fields)
      .from(definitions)
      .where(
        query.includeArchived === "true"
          ? undefined
          : isNull(definitions.archivedAt),
      )
      .orderBy(asc(definitions.label), asc(definitions.id))
      .limit(500),
  }),
});

const createAttribute = defineQuillsRoute({
  method: "post",
  path: "/conversation-attributes",
  operationId: "createQuillsConversationAttribute",
  summary: "Create a conversation attribute definition",
  description:
    "Creates a conversation attribute definition. The key is normalized to snake_case and must be unused, archived definitions included. `select` and `multi_select` attributes need at least one option, and each option gets a generated stable ID; other field types take none (400). AI detection (`aiDetect`, `detectOnClose`) is only for `select` attributes (400 otherwise). Requires the `manage_settings` permission. Records a `conversation_attribute.created` event with the key.",
  action: "manage_settings",
  body: z.object({
    key,
    label: z.string().trim().min(1).max(128).openapi({
      description:
        "Label shown to teammates, 1 to 128 characters after trimming.",
      example: "Plan tier",
    }),
    description: description.openapi({
      description:
        "Optional help text shown with the attribute, up to 512 characters. Null or empty stores none.",
      example: "The customer's billing plan.",
    }),
    fieldType: z.enum(fieldTypes).openapi({
      description: `${fieldTypeDescription} Can't be changed later.`,
      example: "select",
    }),
    options: z.array(optionInput).max(100).optional().openapi({
      description:
        "Choices in display order, up to 100. Required (at least one) for `select` and `multi_select`; must be omitted or empty for the other field types.",
    }),
    requiredToClose: z.boolean().default(false).openapi({
      description:
        "Whether the attribute must have a value before a teammate closes a conversation. Defaults to `false`.",
      example: false,
    }),
    sourceHint,
    aiDetect: z.boolean().optional().openapi({
      description:
        "Whether to opt the attribute in to AI detection. Only `true` on a `select` attribute. Omitted means `true` for `select` attributes and `false` otherwise.",
      example: true,
    }),
    detectOnClose: z.boolean().default(false).openapi({
      description:
        "Whether AI detection should also run when a teammate closes a conversation. Only `true` on a `select` attribute. Defaults to `false`.",
      example: false,
    }),
  }),
  response: attribute,
  responseDescription: "The new attribute definition",
  errors: {
    404: "Not returned by this route",
    409: "An attribute definition with that key already exists, archived ones included",
  },
  event: (_input, result) => ({
    type: "conversation_attribute.created",
    entityType: "conversation_attribute",
    entityId: result.id,
    payload: { key: result.key },
  }),
  handler: async ({ db, body }) => {
    const select = selectTypes.has(body.fieldType);
    if (select && !body.options?.length)
      throw invalid("Select attributes need at least one option");
    if (!select && body.options?.length)
      throw invalid("Only select attributes can have options");
    checkAiDetect(body.fieldType, body);
    const [taken] = await db
      .select({ id: definitions.id })
      .from(definitions)
      .where(eq(definitions.key, body.key));
    if (taken) throw conflict("An attribute with that key already exists");
    const [row] = await db
      .insert(definitions)
      .values({
        key: body.key,
        label: body.label,
        description: body.description || null,
        fieldType: body.fieldType,
        options: select ? body.options!.map((o) => toOption(o)) : null,
        requiredToClose: body.requiredToClose,
        sourceHint: body.sourceHint ?? null,
        aiDetect: body.aiDetect ?? body.fieldType === "select",
        detectOnClose: body.detectOnClose,
      })
      .returning(fields)
      .catch(uniqueConflict("An attribute with that key already exists"));
    return row!;
  },
});

const updateAttribute = defineQuillsRoute({
  method: "patch",
  path: "/conversation-attributes/{attributeId}",
  operationId: "updateQuillsConversationAttribute",
  summary: "Update a conversation attribute definition",
  description:
    "Updates a conversation attribute definition, archived or not. Send at least one field; omitted fields keep their value. The key and field type never change. `options` replaces the option list and must name every existing option ID exactly once, because stored values use them: existing options can be relabeled and reordered, and entries without an ID are added with a generated ID (400 for an unknown, repeated or missing ID, or on a non-select attribute). AI detection is only for `select` attributes (400 otherwise). Requires the `manage_settings` permission. Records a `conversation_attribute.updated` event with the key.",
  action: "manage_settings",
  params: attributeParams,
  body: z
    .object({
      label: z.string().trim().min(1).max(128).optional().openapi({
        description:
          "New label shown to teammates, 1 to 128 characters after trimming.",
        example: "Plan tier",
      }),
      description: description.openapi({
        description:
          "New help text, up to 512 characters. Null or empty clears it; omit to keep it.",
        example: "The customer's billing plan.",
      }),
      options: z
        .array(
          optionInput.extend({
            id: z.string().min(1).max(64).optional().openapi({
              description:
                "ID of the existing option this entry updates. Omit to add a new option.",
              example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
            }),
          }),
        )
        .max(100)
        .optional()
        .openapi({
          description:
            "Full new option list in display order, up to 100, for `select` and `multi_select` attributes. Must include every existing option by ID; options can't be removed.",
        }),
      requiredToClose: z.boolean().optional().openapi({
        description:
          "Whether the attribute must have a value before a teammate closes a conversation.",
        example: true,
      }),
      sourceHint,
      aiDetect: z.boolean().optional().openapi({
        description:
          "Whether the attribute is opted in to AI detection. Only `true` on a `select` attribute.",
        example: true,
      }),
      detectOnClose: z.boolean().optional().openapi({
        description:
          "Whether AI detection should also run when a teammate closes a conversation. Only `true` on a `select` attribute.",
        example: false,
      }),
    })
    .refine(someField, {
      message: "Provide at least one field",
    }),
  response: attribute,
  responseDescription: "The updated attribute definition",
  errors: {
    404: attributeMissing,
    409: "Not returned by this route",
  },
  event: ({ params }, result) => ({
    type: "conversation_attribute.updated",
    entityType: "conversation_attribute",
    entityId: params.attributeId,
    payload: { key: result.key },
  }),
  handler: async ({ db, params, body }) => {
    const current = await findAttribute(db, params.attributeId, true);
    checkAiDetect(current.fieldType, body);
    let options = current.options;
    if (body.options !== undefined) {
      if (!selectTypes.has(current.fieldType))
        throw invalid("Only select attributes can have options");
      const existing = new Map((current.options ?? []).map((o) => [o.id, o]));
      const kept = new Set<string>();
      options = body.options.map((o) => {
        if (o.id !== undefined) {
          if (!existing.has(o.id) || kept.has(o.id))
            throw invalid(`Unknown or repeated option ID ${o.id}`);
          kept.add(o.id);
        }
        return toOption(o, o.id);
      });
      if (kept.size !== existing.size)
        throw invalid("Options cannot be removed: stored values may use them");
      if (!options.length)
        throw invalid("Select attributes need at least one option");
    }
    const [row] = await db
      .update(definitions)
      .set({
        label: body.label,
        description:
          body.description === undefined ? undefined : body.description || null,
        options,
        requiredToClose: body.requiredToClose,
        sourceHint: body.sourceHint,
        aiDetect: body.aiDetect,
        detectOnClose: body.detectOnClose,
      })
      .where(eq(definitions.id, current.id))
      .returning(fields);
    return row!;
  },
});

const archiving = <A extends "archive" | "restore">(action: A) =>
  defineQuillsRoute({
    method: "post",
    path: `/conversation-attributes/{attributeId}/${action}`,
    operationId:
      action === "archive"
        ? "archiveQuillsConversationAttribute"
        : "restoreQuillsConversationAttribute",
    summary:
      action === "archive"
        ? "Archive a conversation attribute definition"
        : "Restore an archived conversation attribute definition",
    description:
      action === "archive"
        ? "Archives a conversation attribute definition. It leaves pickers, is no longer required to close, and new values can't be set (409); stored values stay readable and the key stays reserved. Requires the `manage_settings` permission. Records a `conversation_attribute.archived` event with the key."
        : "Restores an archived conversation attribute definition, so it's offered in pickers and accepts values again. Requires the `manage_settings` permission. Records a `conversation_attribute.restored` event with the key.",
    action: "manage_settings",
    params: attributeParams,
    response: attribute,
    responseDescription:
      action === "archive"
        ? "The archived attribute definition"
        : "The restored attribute definition",
    errors: {
      404: attributeMissing,
      409:
        action === "archive"
          ? "The attribute definition is already archived"
          : "The attribute definition is already active",
    },
    event: ({ params }, result) => ({
      type:
        action === "archive"
          ? "conversation_attribute.archived"
          : "conversation_attribute.restored",
      entityType: "conversation_attribute",
      entityId: params.attributeId,
      payload: { key: result.key },
    }),
    handler: async ({ db, params }) => {
      const current = await findAttribute(db, params.attributeId, true);
      if ((current.archivedAt !== null) === (action === "archive"))
        throw conflict(
          `The attribute is already ${action === "archive" ? "archived" : "active"}`,
        );
      const [row] = await db
        .update(definitions)
        .set({ archivedAt: action === "archive" ? new Date() : null })
        .where(eq(definitions.id, current.id))
        .returning(fields);
      return row!;
    },
  });

const valueCounts = defineQuillsRoute({
  method: "get",
  path: "/conversation-attributes/{attributeId}/value-counts",
  operationId: "attributeQuillsValueCounts",
  summary: "Count conversations per option of a select attribute",
  description:
    "Counts the conversations created in the last `sinceDays` days per option of a `select` attribute, excluding test customers' conversations. Returns one bucket per option in display order, then a last `Not set` bucket (`optionId` null) for conversations with no value or a value that matches no current option. Works on archived definitions too. Requires the `read` permission.",
  action: "read",
  params: attributeParams,
  query: z.object({
    sinceDays: pagingNumber(1, 365, 30).openapi({
      description:
        "Size of the window in days, counted back from now, by conversation creation time. From 1 to 365. Defaults to 30.",
      example: 30,
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          optionId: z.string().nullable().openapi({
            description:
              "Option ID the bucket counts. Null for the last `Not set` bucket.",
            example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
          }),
          label: z.string().openapi({
            description:
              "Current option label, or `Not set` for the last bucket.",
            example: "Enterprise",
          }),
          count: z.number().openapi({
            description: "Number of conversations in the bucket.",
            example: 37,
          }),
        }),
      )
      .openapi({
        description:
          "One bucket per option in display order, followed by the `Not set` bucket.",
      }),
  }),
  responseDescription: "Conversation counts per option",
  errors: {
    404: attributeMissing,
    409: "The attribute isn't a `select` attribute (including `multi_select`)",
  },
  handler: async ({ db, params, query }) => {
    const current = await findAttribute(db, params.attributeId);
    if (current.fieldType !== "select")
      throw conflict("Value counts are only available for select attributes");
    const value = sql<
      string | null
    >`(${conversations.customAttributes} -> ${current.key} ->> 'v')`;
    const rows = await db
      .select({ optionId: value, count: sql<number>`count(*)::int` })
      .from(conversations)
      .where(
        and(
          gte(
            conversations.createdAt,
            new Date(Date.now() - query.sinceDays * 86400000),
          ),
          eq(conversations.visibility, "shared"),
          notTestConversation,
        ),
      )
      // By position: the key is a parameter, and two parameters are two expressions to PostgreSQL.
      .groupBy(sql`1`);
    const options = current.options ?? [];
    const known = new Set(options.map((o) => o.id));
    const counts = new Map(rows.map((row) => [row.optionId, row.count]));
    return {
      items: [
        ...options.map((o) => ({
          optionId: o.id,
          label: o.label,
          count: counts.get(o.id) ?? 0,
        })),
        {
          optionId: null,
          label: "Not set",
          count: rows
            .filter((row) => row.optionId === null || !known.has(row.optionId))
            .reduce((sum, row) => sum + row.count, 0),
        },
      ],
    };
  },
});

/** Checks a value against its definition; '' and [] unset it (null). */
export function normalize(
  definition: Pick<
    Awaited<ReturnType<typeof findAttribute>>,
    "key" | "options" | "fieldType"
  >,
  value: unknown,
): unknown {
  if (value === null || value === "") return null;
  const fail = (expected: string): never => {
    throw invalid(`Attribute '${definition.key}' expects ${expected}`);
  };
  const ids = new Set((definition.options ?? []).map((o) => o.id));
  switch (definition.fieldType) {
    case "text":
      return typeof value === "string"
        ? value.trim() || null
        : fail("a text value");
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? value
        : fail("a number");
    case "checkbox":
      return typeof value === "boolean" ? value : fail("true or false");
    case "date":
      return typeof value === "string" && !Number.isNaN(Date.parse(value))
        ? value.trim()
        : fail("a date");
    case "select":
      return typeof value === "string" && ids.has(value)
        ? value
        : fail("one of its option IDs");
    case "multi_select": {
      if (
        !Array.isArray(value) ||
        !value.every((v) => typeof v === "string" && ids.has(v))
      )
        return fail("an array of its option IDs");
      const unique = [...new Set(value as string[])];
      return unique.length ? unique : null;
    }
  }
}

const setValue = defineQuillsRoute({
  method: "put",
  path: "/conversations/{conversationId}/attributes/{key}",
  operationId: "setQuillsConversationAttributeValue",
  summary: "Set or clear an attribute value on a conversation",
  description:
    "Sets or clears one custom attribute value on a conversation, checked against the attribute's definition by key. The value must match the field type (400 otherwise): `text` takes a string (trimmed; empty clears it), `number` a finite number, `checkbox` a boolean, `date` a parseable date string, `select` one option ID and `multi_select` an array of option IDs (duplicates removed). Null, an empty string and an empty array clear the value. The value is stored with source `teammate` and the current time; other keys are kept. Requires the `update` permission. Records a `conversation.attribute_changed` event with the key.",
  action: "update",
  params: conversationParams.extend({
    key: z
      .string()
      .min(1)
      .max(64)
      // Imported keys may also carry dots and hyphens; new keys are snake_case.
      .regex(/^[a-z0-9_.-]+$/)
      .openapi({
        description:
          "Key of the attribute definition, 1 to 64 lowercase letters, digits, `_`, `.` or `-`.",
        example: "plan_tier",
      }),
  }),
  body: z.object({
    value: z
      .union([
        z.string().max(1000),
        z.number(),
        z.boolean(),
        z.array(z.string().max(100)).max(100),
      ])
      .nullable()
      .openapi({
        description:
          'New value: a string up to 1,000 characters, a number, a boolean, or an array of up to 100 option IDs (each up to 100 characters), as the field type requires. Null, `""` or `[]` clears the value.',
        example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
      }),
  }),
  response: z.object({
    conversationId: z.string().openapi({
      description: "Conversation ID (TypeID).",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
    attributes: z.array(attributeEntry).openapi({
      description:
        "Every custom attribute value stored on the conversation after the change. Values of an invalid shape are left out.",
    }),
  }),
  responseDescription: "The conversation's attribute values after the change",
  errors: {
    404: "The conversation doesn't exist in this workspace, or no attribute definition has this key",
    409: "The attribute definition is archived",
  },
  event: ({ params }) => ({
    type: "conversation.attribute_changed",
    entityType: "conversation",
    entityId: params.conversationId,
    payload: { key: params.key },
  }),
  handler: async ({ db, params, body }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    return {
      conversationId: conversation.id,
      attributes: attributeEntries(
        await writeAttributeValue(db, conversation.id, params.key, body.value),
      ),
    };
  },
});

/**
 * Sets or clears (null, '' or []) one attribute value as a teammate value, checked against the live
 * definition: 404 for an unknown key, 409 for an archived one. Returns the stored attributes.
 */
export async function writeAttributeValue(
  db: Database,
  conversationId: string,
  key: string,
  input: unknown,
) {
  const [definition] = await db
    .select(fields)
    .from(definitions)
    .where(eq(definitions.key, key));
  if (!definition) throw notFound("Attribute");
  if (definition.archivedAt) throw conflict(`Attribute '${key}' is archived`);
  const value = normalize(definition, input);
  // One statement merges the key, so a parallel write to another key is kept.
  const patch =
    value === null
      ? sql`${conversations.customAttributes} - ${key}::text`
      : sql`${conversations.customAttributes} || ${JSON.stringify({
          [key]: { v: value, src: "teammate", at: new Date().toISOString() },
        })}::jsonb`;
  const [row] = await db
    .update(conversations)
    .set({ customAttributes: patch, updatedAt: new Date() })
    .where(eq(conversations.id, conversationId as never))
    .returning({ customAttributes: conversations.customAttributes });
  return row!.customAttributes;
}

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listAttributes)
  .openapi(...createAttribute)
  .openapi(...updateAttribute)
  .openapi(...archiving("archive"))
  .openapi(...archiving("restore"))
  .openapi(...valueCounts)
  .openapi(...setValue);
