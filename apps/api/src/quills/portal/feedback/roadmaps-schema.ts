// Zod schemas, with their OpenAPI metadata, for the public portal roadmap routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { pagingNumber, z } from "../../../openapi";

export const column = z.object({
  id: z.string().openapi({
    description: "Roadmap column ID",
    example: "roadmap_col_01m8rxmftrfzvv1wbgz6kkgr6z",
  }),
  statusId: z.string().openapi({
    description: "The post status whose posts fill the column",
    example: "post_status_01m8rxmftrfzvv1w9k18evzkhr",
  }),
  name: z.string().openapi({ description: "Column name", example: "Planned" }),
  icon: z.string().nullable().openapi({
    description: "Column icon set by the team. Null: none.",
  }),
  color: z.string().openapi({
    description: "Column color as a hex code",
    example: "#a855f7",
  }),
  position: z.number().openapi({
    description: "Column order on the roadmap, lowest first",
    example: 1,
  }),
});

export const listRoadmapsResponse = z.object({
  roadmaps: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Roadmap ID",
          example: "roadmap_01m8rxmftrfzvv1wb9wbyjegc5",
        }),
        name: z.string().openapi({
          description: "Roadmap name",
          example: "Product roadmap",
        }),
        slug: z.string().openapi({
          description: "URL slug of the roadmap",
          example: "product-roadmap",
        }),
        description: z.string().nullable().openapi({
          description: "Roadmap description. Null: none.",
          example: "What we are working on next",
        }),
        type: z.enum(["column", "date"]).openapi({
          description:
            "column: one column per post status. date: posts grouped into date buckets by their ETA.",
          example: "column",
        }),
        frequency: z
          .enum(["monthly", "quarterly", "semiannual"])
          .nullable()
          .openapi({
            description:
              "Bucket size of a date roadmap. Null for a column roadmap.",
            example: "quarterly",
          }),
        position: z.number().openapi({
          description: "Roadmap order, lowest first",
          example: 0,
        }),
        columns: z
          .array(column)
          .openapi({ description: "The roadmap's columns, by position" }),
      }),
    )
    .openapi({
      description: "The roadmaps that the caller may see, in position order",
    }),
});

export const bucket = z.object({
  id: z.string().openapi({
    description:
      "Bucket ID to pass as bucketId: YYYY-MM (monthly), YYYY-Qn (quarterly), YYYY-Hn (semiannual), or no-eta",
    example: "2026-Q4",
  }),
  label: z.string().openapi({
    description: "Bucket name in English",
    example: "Q4 2026",
  }),
  start: z.string().nullable().openapi({
    description:
      "Start of the bucket as an ISO 8601 UTC timestamp, inclusive. Null for the no-ETA bucket.",
    example: "2026-10-01T00:00:00.000Z",
  }),
  end: z.string().nullable().openapi({
    description:
      "End of the bucket as an ISO 8601 UTC timestamp, exclusive. Null for the no-ETA bucket.",
    example: "2027-01-01T00:00:00.000Z",
  }),
  targetMonth: z.string().nullable().openapi({
    description:
      "First day of the bucket's last month as an ISO 8601 UTC timestamp. Null for the no-ETA bucket.",
    example: "2026-12-01T00:00:00.000Z",
  }),
  noEta: z.boolean().openapi({
    description: "Whether this is the bucket of posts without an ETA",
  }),
});

export const roadmapPostsQuery = z.object({
  statusId: flexibleToTypeIdSchema("post_status").optional().openapi({
    description:
      "Column roadmap: only posts in this column's status, which must be one of the roadmap's columns (404 otherwise). Absent: every column.",
    example: "post_status_01m8rxmftrfzvv1w9k18evzkhr",
  }),
  bucketId: z.string().max(20).optional().openapi({
    description:
      "Date roadmap: only posts whose ETA falls in this bucket (an id from buckets); no-eta selects posts without an ETA. 400 when it does not fit the roadmap's frequency. Absent: every post.",
    example: "2026-Q4",
  }),
  search: z.string().trim().min(1).max(200).optional().openapi({
    description:
      "Search text matched against titles and bodies: web search syntax (quoted phrases, OR, -word to exclude), word prefixes and close spellings of title words",
    example: "export",
  }),
  sort: z.enum(["votes", "newest", "oldest"]).default("votes").openapi({
    description:
      "votes: most votes first. newest and oldest: by creation time. Ties go to the newest post.",
    example: "votes",
  }),
  offset: pagingNumber(0, 10000000, 0).openapi({
    description: "Number of posts to skip",
    example: 0,
  }),
  limit: pagingNumber(1, 100, 20).openapi({
    description: "Maximum number of posts to return",
    example: 20,
  }),
});
