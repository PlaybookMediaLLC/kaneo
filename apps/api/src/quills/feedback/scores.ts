import { eq } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { posts } from "../../database/quills/schema/posts";
import { defineQuillsRoute } from "../framework/define-route";
import { loadPost, postSchema } from "./post-view";
import { findPost, loadProjects } from "./visibility";

// RICE inputs of a post (RFC 0003, D5). The table checks the same bounds.
const score = z.object({
  reach: z.number().int().min(0).max(2147483647).nullable().openapi({
    description:
      "Reach: people or events affected in a period, 0 or more. Null clears it.",
    example: 1200,
  }),
  impact: z
    .union([
      z.literal(0.25),
      z.literal(0.5),
      z.literal(1),
      z.literal(2),
      z.literal(3),
    ])
    .nullable()
    .openapi({
      description:
        "Impact on each person reached: 0.25 minimal, 0.5 low, 1 medium, 2 high, 3 massive. Null clears it.",
      example: 2,
    }),
  confidence: z.number().int().min(0).max(100).nullable().openapi({
    description:
      "Confidence in the estimates, as a whole percent from 0 to 100. Null clears it.",
    example: 80,
  }),
  effort: z.number().min(0.01).max(10000).nullable().openapi({
    description: "Effort in person-weeks, from 0.01 to 10,000. Null clears it.",
    example: 3,
  }),
});

const setScore = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/score",
  operationId: "setQuillsPostScore",
  summary: "Set a post's RICE inputs",
  description:
    "Sets the four RICE inputs (reach, impact, confidence, effort) of a post. Desired state: send all four; null clears one. The response is the updated post, whose score includes its RICE value. Requires the `quills:update` permission and a post the caller can see. Records a `post.scored` event.",
  action: "update",
  params: z.object({
    postId: flexibleToTypeIdSchema("post").openapi({
      description: "ID of the post to score",
      example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  body: score,
  response: postSchema,
  responseDescription: "Updated post",
  errors: { 404: "No post with this ID that the caller can see" },
  event: ({ params }) => ({
    type: "post.scored",
    entityType: "post",
    entityId: params.postId,
  }),
  load: loadProjects,
  handler: async ({ db, params, body, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    await db
      .update(posts)
      .set({
        scoreReach: body.reach,
        scoreImpact: body.impact,
        scoreConfidence: body.confidence,
        scoreEffort: body.effort,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, post.id));
    return loadPost(db, post.id);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...setScore,
);
