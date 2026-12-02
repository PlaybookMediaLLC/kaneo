// Zod schemas of the post vote and voter routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { pagingNumber, responseTimestamp, z } from "../../openapi";
import { postVotes } from "../../database/quills/schema/posts";

export const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID, as a TypeID or a UUID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});

export const voterParams = postParams.extend({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description:
      "Principal ID of the voter: a customer, visitor or teammate, not a service principal",
    example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
  }),
});

export const voteResult = z.object({
  /** The post that holds the vote: the requested post, or the post it was merged into. */
  postId: z.string().openapi({
    description:
      "ID of the post that holds the vote: the requested post, or the post it was merged into",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  changed: z.boolean().openapi({
    description:
      "Whether the request added or removed a vote; false when the vote already was in the requested state",
  }),
  voteCount: z.number().openapi({
    description:
      "Vote count of the post that holds the vote, after the request. A test customer's vote is stored but not counted.",
    example: 43,
  }),
});

export const voterListQuery = z.object({
  offset: pagingNumber(0, 1000000, 0).openapi({
    description:
      "Number of voters to skip before the page starts. Pass the previous response's `nextOffset` to get the next page.",
    example: 0,
  }),
  limit: pagingNumber(1, 100, 50).openapi({
    description: "Maximum number of voters to return in the page",
    example: 50,
  }),
});

export const voterListResponse = z.object({
  items: z
    .array(
      z.object({
        principalId: z.string().openapi({
          description: "Principal ID of the voter",
          example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
        }),
        displayName: z.string().nullable().openapi({
          description:
            "Display name of the voter; null for an anonymous voter or a voter without a name",
          example: "Ada Park",
        }),
        avatarUrl: z.string().nullable().openapi({
          description:
            "Avatar image URL of the voter; null for an anonymous voter or a voter without one",
          example: "https://example.com/avatars/ada.png",
        }),
        isAnonymous: z.boolean().openapi({
          description: "Whether the voter is an anonymous visitor",
        }),
        sourceType: z.string().nullable().openapi({
          description:
            "Where the teammate who added the vote heard it, such as `call`, `meeting`, `email`, `chat` or `other`; null for a vote the person cast",
          example: "call",
        }),
        addedByPrincipalId: z.string().nullable().openapi({
          description:
            "Principal ID of the teammate who added the vote for the voter; null for a vote the person cast",
          example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
        }),
        addedByName: z.string().nullable().openapi({
          description:
            "Display name of the teammate who added the vote; null when none did or the teammate has no name",
          example: "Sam Rivera",
        }),
        importance: z.enum(postVotes.importance.enumValues).nullable().openapi({
          description:
            "How much the voter needs the post: `nice`, `important` or `critical`; null when the voter did not say",
          example: "important",
        }),
        createdAt: responseTimestamp.openapi({
          description: "When the vote was cast",
          example: "2026-11-18T14:32:05.000Z",
        }),
      }),
    )
    .openapi({ description: "Voters of this page" }),
  nextOffset: z.number().nullable().openapi({
    description: "Offset of the next page; null when this is the last page",
    example: 50,
  }),
});
