// Zod schemas of the ticket status and stage label routes, with their OpenAPI descriptions and examples.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";
import { hexColor } from "../feedback/schemas";
import { CATEGORIES, DEFAULT_STAGE_LABELS, STAGES } from "./ticket-view";

export const statusParams = z.object({
  statusId: flexibleToTypeIdSchema("ticket_status").openapi({
    description:
      "Ticket status ID. Accepts the TypeID or its UUID. Deleted statuses are not found.",
    example: "ticket_status_01m8rxs1h8fk3s7qnra8n1c4x3",
  }),
});
export const categoryDescription =
  "Coarse category the status rolls up to, used for reporting and the ticket lifecycle. `open`: work is waiting on the team; `pending`: waiting on someone else, such as the requester; `closed`: the ticket is done. Moving a ticket into a `closed` status closes it, and moving it out reopens it.";
export const stageDescription =
  "Requester-facing stage the status projects to. `received`: the request was logged; `in_progress`: the team is working on it; `awaiting_requester`: the team needs a reply from the requester; `resolved`: the request is done. Requesters see the stage's label (see the stage labels routes), never the status name. Null keeps the status internal: requesters don't see it.";
export const statusSchema = z.object({
  id: z.string().openapi({
    description: "Ticket status ID (TypeID).",
    example: "ticket_status_01m8rxs1h8fk3s7qnra8n1c4x3",
  }),
  name: z.string().openapi({
    description: "Display name shown to teammates.",
    example: "Waiting on engineering",
  }),
  slug: z.string().openapi({
    description:
      "Stable machine name derived from the name when the status was created: lowercase letters, digits and underscores, with `_2`, `_3`… added when taken. Renaming the status doesn't change it.",
    example: "waiting_on_engineering",
  }),
  color: z.string().openapi({
    description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
    example: "#6b7280",
  }),
  category: z.enum(CATEGORIES).openapi({
    description: categoryDescription,
    example: "pending",
  }),
  position: z.number().openapi({
    description:
      "Sort position within the catalogue. Lists order statuses by category (`open`, `pending`, `closed`), then by ascending position.",
    example: 2,
  }),
  isDefault: z.boolean().openapi({
    description:
      "Whether this is the workspace's default status. The default status can't be deleted.",
    example: false,
  }),
  publicStage: z.enum(STAGES).nullable().openapi({
    description: stageDescription,
    example: "in_progress",
  }),
});
export const name = z.string().trim().min(1).max(50).openapi({
  description:
    "Display name shown to teammates, 1 to 50 characters after trimming. On create, it also seeds the status's slug.",
  example: "Waiting on engineering",
});
export const updateStatusBody = z
  .object({
    name: name.optional(),
    color: hexColor.optional(),
    category: z
      .enum(CATEGORIES)
      .optional()
      .openapi({
        description: `${categoryDescription} Omit it to keep the current category.`,
        example: "closed",
      }),
    publicStage: z
      .enum(STAGES)
      .nullable()
      .optional()
      .openapi({
        description: `${stageDescription} Omit it to keep the current stage.`,
        example: "resolved",
      }),
    position: z.number().int().min(0).max(10000).optional().openapi({
      description:
        "New sort position, an integer from 0 to 10000. Other statuses keep their positions; use the reorder route to rewrite the whole order.",
      example: 3,
    }),
  })
  .refine(
    (b) => Object.values(b).some((v) => v !== undefined),
    "Send at least one field",
  );
export const labelsSchema = z.object(
  Object.fromEntries(
    STAGES.map((stage) => [
      stage,
      z.string().openapi({
        description: `Label requesters see for the \`${stage}\` stage. Defaults to "${DEFAULT_STAGE_LABELS[stage]}".`,
        example: DEFAULT_STAGE_LABELS[stage],
      }),
    ]),
  ) as Record<(typeof STAGES)[number], z.ZodString>,
);
export const stageLabelsBody = z
  .object(
    Object.fromEntries(
      STAGES.map((stage) => [
        stage,
        z
          .string()
          .trim()
          .min(1)
          .max(60)
          .optional()
          .openapi({
            description: `Label requesters see for the \`${stage}\` stage, 1 to 60 characters after trimming. Omit it to use the default, "${DEFAULT_STAGE_LABELS[stage]}".`,
            example: DEFAULT_STAGE_LABELS[stage],
          }),
      ]),
    ),
  )
  .refine(
    (b) => Object.values(b).some((v) => v !== undefined),
    "Send at least one label",
  );
