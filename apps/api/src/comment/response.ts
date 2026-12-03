import { responseTimestamp, z } from "../openapi";

export const commentSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the comment, which is the ID of its activity row.",
      example: "si3jh727m8v762jwwzngo8cn",
    }),
    taskId: z.string().openapi({
      description: "ID of the task the comment is on.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    userId: z.string().openapi({
      description: "ID of the user who wrote the comment.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    content: z.string().openapi({
      description: "Comment body as produced by the editor.",
      example: "Deployed to staging, ready for review.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the comment was posted, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the comment was last edited, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    user: z
      .object({
        name: z.string().openapi({
          description: "Display name of the author.",
          example: "Ada Lovelace",
        }),
        image: z.string().nullable().openapi({
          description: "Avatar URL of the author. Null when none is set.",
          example: null,
        }),
      })
      .openapi("CommentAuthor", { description: "Author of a comment." }),
  })
  .openapi("Comment", {
    description: "A comment on a task, with its author's name and avatar.",
  });

export const commentListSchema = z.array(commentSchema);
