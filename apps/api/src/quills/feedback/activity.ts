import type { TypeId } from "@kaneo/ids";
import { z } from "../../openapi";
import { postActivity } from "../../database/quills/schema/activity";
import type { Database, QuillsActor } from "../framework/define-route";

type Text = string | null;

/** The source's activity types and their metadata, as the post timeline reads them. */
type Activity =
  | {
      type: "post.created";
      /** On behalf of a customer (#73): the author and where the teammate heard the request. */
      metadata: {
        boardName: string;
        authorPrincipalId?: string;
        authorName?: Text;
        source?: string;
      };
    }
  | { type: "post.deleted" | "post.restored"; metadata?: undefined }
  | {
      type: "status.changed";
      metadata: {
        fromName: Text;
        fromColor: Text;
        toName: string;
        toSlug: string;
        toColor: Text;
      };
    }
  | {
      type: "post.board_changed";
      metadata: {
        fromBoardId: string;
        fromBoardName: string;
        toBoardId: string;
        toBoardName: string;
      };
    }
  | {
      type: "owner.assigned";
      metadata: { ownerName: Text; previousOwnerName?: Text };
    }
  | { type: "owner.unassigned"; metadata: { previousOwnerName: Text } }
  | { type: "tags.added" | "tags.removed"; metadata: { tagNames: string[] } }
  | { type: "comments.locked" | "comments.unlocked"; metadata?: undefined }
  | { type: "post.hidden" | "post.shown"; metadata?: undefined }
  | {
      type: "vote.proxy" | "vote.removed";
      metadata: { voterPrincipalId: string; voterName: Text; source?: string };
    }
  | { type: "comment.pinned"; metadata: { commentId: string } }
  | { type: "comment.unpinned"; metadata?: undefined }
  | {
      type: "comment.deleted" | "comment.removed" | "comment.restored";
      metadata: { commentId: string; commentAuthorPrincipalId: string };
    }
  // RFC 0005: a Kaneo task made from the request, or why the board rule made none. No task fields:
  // the request page shows the task only to teammates who can open its project.
  | { type: "task.created"; metadata: { source: "manual" | "rule" } }
  | { type: "task.create_failed"; metadata: { reason: string } };

/** Records one post activity row in the request transaction. */
export async function recordActivity(
  db: Database,
  actor: Pick<QuillsActor, "principalId">,
  postId: TypeId<"post">,
  activity: Activity,
) {
  await db.insert(postActivity).values({
    postId,
    principalId: actor.principalId,
    type: activity.type,
    metadata: activity.metadata ?? {},
  });
}

const text = z.string().nullable().optional();
/** Every metadata key above. Rows written by other modules keep only these keys; a row that does not fit reads as {}. */
export const activityMetadata = z
  .object({
    boardName: text.openapi({
      description: "`post.created`: name of the board the post was created on",
      example: "Feature requests",
    }),
    fromName: text.openapi({
      description:
        "`status.changed`: name of the previous status; null when there was none",
      example: "Under review",
    }),
    fromColor: text.openapi({
      description: "`status.changed`: hex color of the previous status",
      example: "#6b7280",
    }),
    toName: text.openapi({
      description: "`status.changed`: name of the new status",
      example: "Planned",
    }),
    toSlug: text.openapi({
      description: "`status.changed`: slug of the new status",
      example: "planned",
    }),
    toColor: text.openapi({
      description: "`status.changed`: hex color of the new status",
      example: "#3b82f6",
    }),
    fromBoardId: text.openapi({
      description: "`post.board_changed`: ID of the previous board",
      example: "board_01jd3k9p4s6v8x0z2b4d6f8h0j",
    }),
    fromBoardName: text.openapi({
      description: "`post.board_changed`: name of the previous board",
      example: "Ideas",
    }),
    toBoardId: text.openapi({
      description: "`post.board_changed`: ID of the new board",
      example: "board_01jd3kh7r9t1w3y5a7c9e1g3j5",
    }),
    toBoardName: text.openapi({
      description: "`post.board_changed`: name of the new board",
      example: "Feature requests",
    }),
    ownerName: text.openapi({
      description: "`owner.assigned`: display name of the new owner",
      example: "Sam Rivera",
    }),
    previousOwnerName: text.openapi({
      description:
        "`owner.assigned` and `owner.unassigned`: display name of the previous owner",
      example: "Ada Park",
    }),
    tagNames: z
      .array(z.string())
      .optional()
      .openapi({
        description: "`tags.added` and `tags.removed`: names of the tags",
        example: ["Reporting", "Mobile"],
      }),
    voterPrincipalId: text.openapi({
      description:
        "`vote.proxy` and `vote.removed`: principal ID of the person whose vote was added or removed",
      example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
    }),
    voterName: text.openapi({
      description: "`vote.proxy` and `vote.removed`: display name of the voter",
      example: "Ada Park",
    }),
    authorPrincipalId: text.openapi({
      description:
        "`post.created` on a customer's behalf: principal ID of the customer the post is attributed to",
      example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
    }),
    authorName: text.openapi({
      description:
        "`post.created` on a customer's behalf: display name of that customer",
      example: "Ada Park",
    }),
    source: text.openapi({
      description:
        "Where the request or vote came from: `call`, `meeting`, `email`, `chat`, `other`, `conversation`, `ticket` or `app`; for `task.created`, `manual` or `rule`",
      example: "call",
    }),
    commentId: text.openapi({
      description: "Comment activity: ID of the comment",
      example: "post_comment_01jd3kf1m3p5r7t9w1y3a5c7e9",
    }),
    commentAuthorPrincipalId: text.openapi({
      description:
        "`comment.deleted`, `comment.removed` and `comment.restored`: principal ID of the comment's author",
      example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
    }),
    reason: text.openapi({
      description:
        "`task.create_failed`: why the board rule made no task. `forbidden`: the teammate cannot create tasks in the project. `archived`: the project is archived. `column_missing`: the target column no longer exists. `plan`: the plan does not allow it. `failed`: the task could not be created.",
      example: "archived",
    }),
  })
  .openapi({
    description:
      "Details of the activity. Which keys are present depends on `type`; others are absent.",
  });
