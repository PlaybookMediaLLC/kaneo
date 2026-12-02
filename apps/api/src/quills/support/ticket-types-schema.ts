// Zod schemas of the ticket type routes, with their OpenAPI descriptions and examples.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";
import { hexColor } from "../feedback/schemas";
import { FIELD_TYPES, fieldsSchema } from "./ticket-fields";
import { TICKET_KINDS } from "./ticket-view";

export const params = z.object({
  ticketTypeId: flexibleToTypeIdSchema("ticket_type").openapi({
    description: "Ticket type ID. Accepts the TypeID or its UUID.",
    example: "ticket_type_01m8rxs1h9fk3s7qpfdw6vvggn",
  }),
});
export const categoryDescription =
  "Fixed ticket category the type belongs to, which decides ticket behavior. `customer`: a request from a customer, paired with their conversation and shown to them in the portal; `back_office`: internal work that customers don't see; `tracker`: an issue that groups other tickets, whose status changes and replies can cascade to the tickets it tracks.";
export const typeSchema = z.object({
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
export const slug = z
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
export const editable = {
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
