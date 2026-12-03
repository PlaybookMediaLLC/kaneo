// Zod schemas of the post demand route.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";

export const demandSchema = z.object({
  voters: z.number().openapi({
    description:
      "Number of distinct people who voted on the post or on live posts merged into it, without test customers and votes on boards the caller cannot see",
    example: 37,
  }),
  companies: z
    .number()
    .openapi({ description: "Distinct voter companies", example: 12 }),
  mrrCents: z.number().nullable().openapi({
    description:
      "The monthly revenue of the voters' companies, in cents. Each company counts once. Null without the quills:view_revenue permission.",
    example: 1250000,
  }),
  importance: z
    .object({
      nice: z.number().openapi({
        description: "Voters who marked the post as nice to have",
        example: 20,
      }),
      important: z.number().openapi({
        description: "Voters who marked the post as important",
        example: 12,
      }),
      critical: z.number().openapi({
        description: "Voters who marked the post as critical",
        example: 5,
      }),
    })
    .openapi({
      description:
        "Number of voters per importance they gave. Voters who gave none are counted only in `voters`.",
    }),
});

export const demandParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID",
    example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
  }),
});

export const demandResponse = demandSchema.extend({
  postId: z.string().openapi({
    description:
      "ID of the requested post. For a merged post, the counts are those of the post it was merged into.",
    example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
  }),
  segments: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Segment ID",
          example: "segment_05p0q2s6v8x1y3z5a7b9c1d4e6",
        }),
        name: z.string().openapi({
          description: "Segment name",
          example: "Enterprise",
        }),
        voters: z.number().openapi({
          description: "Number of the post's voters in this segment",
          example: 9,
        }),
      }),
    )
    .openapi({
      description:
        "Up to five live segments with the most voters, most voters first, then by name",
    }),
});
