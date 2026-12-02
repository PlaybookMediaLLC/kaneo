// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { HTTPException } from "hono/http-exception";
import { z } from "../../openapi";
import type { ticketTypes } from "../../database/quills/schema/ticket-types";

type Field = (typeof ticketTypes.$inferSelect)["fields"][number];
export type AttributeValue = string | number | boolean | null;

const TEXT_MAX = 4000;
export const FIELD_TYPES = [
  "text",
  "long_text",
  "number",
  "select",
  "date",
  "checkbox",
] as const;

/** One intake-form field, as the source's ticket form schema checks it. */
export const fieldSchema = z
  .object({
    key: z
      .string()
      .min(1)
      .max(64)
      .regex(
        /^[a-z0-9_]+$/,
        "Key must be lowercase letters, digits, and underscores",
      )
      .openapi({
        description:
          "Machine key of the field, 1 to 64 lowercase letters, digits and underscores. Answers are stored on the ticket's custom attributes under this key, and stay stored if the field is later removed.",
        example: "order_number",
      }),
    label: z.string().trim().min(1).max(120).openapi({
      description: "Label shown on the form, 1 to 120 characters.",
      example: "Order number",
    }),
    type: z.enum(FIELD_TYPES).openapi({
      description:
        "Input type, which decides how answers are checked. `text` and `long_text`: up to 4000 characters; `number`: a finite number (a numeric string is converted); `select`: one of `options`; `date`: an ISO 8601 date (`2026-03-14`) or date-time; `checkbox`: a boolean.",
      example: "text",
    }),
    required: z.boolean().openapi({
      description:
        "Whether an answer is required. A required `checkbox` must be checked.",
      example: true,
    }),
    visibleToCustomer: z.boolean().openapi({
      description:
        "Whether the field appears on the requester's intake form in the portal and widget. Teammate forms always show every field.",
      example: true,
    }),
    order: z.number().int().min(-100000).max(100000).openapi({
      description:
        "Sort order on the form, an integer from -100000 to 100000; lower values come first.",
      example: 10,
    }),
    options: z
      .array(z.string().trim().min(1).max(200))
      .max(100)
      .optional()
      .openapi({
        description:
          "Choices for a `select` field, up to 100 strings of 1 to 200 characters. Required (at least one) for `select`; ignored for other types.",
        example: ["Billing", "Shipping", "Returns"],
      }),
  })
  .refine((f) => f.type !== "select" || (f.options?.length ?? 0) > 0, {
    message: "A select field must define at least one option",
    path: ["options"],
  });
export const fieldsSchema = z
  .array(fieldSchema)
  .max(50)
  .refine(
    (fields) => new Set(fields.map((f) => f.key)).size === fields.length,
    "Each field key can appear only once",
  )
  .openapi({
    description:
      "Intake form fields of the ticket type, up to 50, each with a unique `key`. Sending the list replaces the whole form.",
  });

/** Free-form attributes for a ticket with no registry type. */
export const attributesInput = z
  .record(
    z.string().min(1).max(64),
    z.union([z.string().max(TEXT_MAX), z.number(), z.boolean(), z.null()]),
  )
  .refine((value) => Object.keys(value).length <= 50, "At most 50 attributes")
  .openapi({
    description:
      "Map of attribute key (1 to 64 characters) to value: a string of up to 4000 characters, a number, a boolean, or null. At most 50 keys.",
    example: { order_number: "A-10442", priority_customer: true },
  });

function isIsoDate(value: string) {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const day = new Date(Date.UTC(y!, m! - 1, d));
  const real =
    day.getUTCFullYear() === y &&
    day.getUTCMonth() === m! - 1 &&
    day.getUTCDate() === d;
  const iso =
    /^\d{4}-\d{2}-\d{2}$/.test(value) ||
    (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/.test(
      value,
    ) &&
      !Number.isNaN(Date.parse(value)));
  return iso && real;
}

/**
 * Checks answers against a type's form (every field, customer-hidden included, as the teammate form
 * shows them) and returns only the form's keys, coerced to each field's type. Unknown keys are dropped.
 */
export function validateFieldValues(
  form: Field[],
  values: Record<string, AttributeValue>,
): Record<string, string | number | boolean> {
  const errors: string[] = [];
  const cleaned: Record<string, string | number | boolean> = {};
  for (const field of form) {
    const raw = values[field.key];
    const missing =
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && !raw.trim());
    if (missing && field.type !== "checkbox") {
      if (field.required) errors.push(`${field.label} is required`);
      continue;
    }
    const text = typeof raw === "string" ? raw : String(raw ?? "");
    switch (field.type) {
      case "text":
      case "long_text":
        if (text.length > TEXT_MAX)
          errors.push(`${field.label} must be ${TEXT_MAX} characters or less`);
        else cleaned[field.key] = text;
        break;
      case "number": {
        const n =
          typeof raw === "number"
            ? raw
            : typeof raw === "string"
              ? Number(raw)
              : Number.NaN;
        if (Number.isFinite(n)) cleaned[field.key] = n;
        else errors.push(`${field.label} must be a number`);
        break;
      }
      case "select":
        if ((field.options ?? []).includes(text)) cleaned[field.key] = text;
        else errors.push(`${field.label} is not a valid option`);
        break;
      case "date":
        if (typeof raw === "string" && isIsoDate(raw)) cleaned[field.key] = raw;
        else errors.push(`${field.label} must be a valid date`);
        break;
      case "checkbox": {
        const checked = raw === true || raw === "true";
        if (field.required && !checked)
          errors.push(`${field.label} is required`);
        else cleaned[field.key] = checked;
        break;
      }
    }
  }
  if (errors.length)
    throw new HTTPException(400, { message: errors.join("; ") });
  return cleaned;
}
