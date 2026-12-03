// Zod schemas of the post status routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { responseTimestamp, z } from "../../openapi";
import { STATUS_CATEGORIES } from "../../database/quills/schema/statuses";

export const categoryNote =
  "Status group. `active`: open work. `complete`: shipped. `closed`: no longer pursued, for example declined.";

export const showOnRoadmapNote =
  "Whether posts in this status show on the public roadmap. A new column roadmap also starts with one column per status that has it.";

const defaultNote =
  "Whether this is the default status, which new posts get when none is named. At most one status is the default.";

export const status = z
  .object({
    id: z.string().openapi({
      description: "Post status ID",
      example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    name: z
      .string()
      .openapi({ description: "Status name", example: "In progress" }),
    slug: z.string().openapi({
      description:
        "Stable key of the status: lowercase letters, digits and underscores, unique in the workspace",
      example: "in_progress",
    }),
    color: z.string().openapi({
      description: "Color as a six-digit hex code in `#RRGGBB` form",
      example: "#3b82f6",
    }),
    category: z
      .enum(STATUS_CATEGORIES)
      .openapi({ description: categoryNote, example: "active" }),
    position: z.number().openapi({
      description:
        "Sort position within the category, lowest first. Reordering sets it to the status's 0-based index in the new order.",
      example: 2,
    }),
    showOnRoadmap: z.boolean().openapi({ description: showOnRoadmapNote }),
    isDefault: z.boolean().openapi({ description: defaultNote }),
    createdAt: responseTimestamp.openapi({
      description: "When the status was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsStatus");

export const params = z.object({
  statusId: flexibleToTypeIdSchema("post_status").openapi({
    description: "Post status ID",
    example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});

export const name = z.string().trim().min(1).max(50);
