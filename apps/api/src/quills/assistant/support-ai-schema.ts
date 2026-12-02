// Zod request and response schemas, with their OpenAPI metadata, for the conversation and ticket AI routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { nullableResponseTimestamp, z } from "../../openapi";

export const conversationParams = z.object({
  conversationId: flexibleToTypeIdSchema("conversation").openapi({
    description: "The conversation's ID (TypeID or UUID)",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
});
export const ticketParams = z.object({
  ticketId: flexibleToTypeIdSchema("ticket").openapi({
    description: "The ticket's ID (TypeID or UUID)",
    example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
  }),
});
export const requested = z.object({
  requested: z.literal(true).openapi({
    description: "Always true: the request was recorded for a worker",
    example: true,
  }),
});

export const ticketSummaryResponse = z.object({
  ticketId: z.string().openapi({
    description: "The ticket's ID",
    example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
  }),
  summary: z.string().nullable().openapi({
    description: "The AI summary. Null when none was written yet.",
    example:
      "The customer cannot export invoices; the team confirmed a bug and promised a fix this week.",
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description: "When the summary was last written. Null when none exists.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

export const attributeDraftBody = z.object({
  label: z.string().trim().min(1).max(80).openapi({
    description: "The attribute's label",
    example: "Plan",
  }),
  fieldType: z.string().trim().min(1).max(40).openapi({
    description:
      "The attribute's field type, for example text, number, select, multi_select, checkbox or date",
    example: "select",
  }),
  options: z
    .array(z.string().trim().min(1).max(100))
    .max(50)
    .default([])
    .openapi({
      description:
        "The attribute's allowed values, for select types. Default: none.",
      example: ["free", "pro", "enterprise"],
    }),
});
