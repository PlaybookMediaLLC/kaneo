import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { z } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { postExternalLinks } from "../../database/quills/schema/external-links";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { email } from "../directory/people";
import { filterConditions, sorts } from "../feedback/post-filters";
import type { Database } from "../framework/define-route";

// The app's view of posts and of the external items that it links to them.

/** Link types that other features write with no integration: conversation links and import markers. */
const RESERVED_TYPES = ["live_chat", "import"];

export const externalType = z
  .string()
  .trim()
  .toLowerCase()
  .max(50)
  .regex(/^[a-z][a-z0-9_-]*$/)
  .refine((value) => !RESERVED_TYPES.includes(value), "This type is reserved")
  .openapi({
    description:
      "The kind of external item: lowercase letters, digits, `_` and `-`, starting with a letter. `live_chat` and `import` are reserved.",
    example: "zendesk",
  });
export const externalKey = z.string().trim().min(1).max(500).openapi({
  description:
    "The item's key in the external system, such as a ticket number. Together with `externalType` it names one item.",
  example: "48213",
});
export const externalUrl = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .optional()
  .openapi({
    description: "An https link to the item in the external system.",
    example: "https://acme.zendesk.com/agent/tickets/48213",
  });
export const requester = z
  .object({
    email: email.openapi({
      description:
        "The customer's email address. An existing customer with this address is updated; otherwise a customer is created. It must not belong to a teammate.",
      example: "jane@example.com",
    }),
    name: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "The customer's display name. Left out: the stored name stays.",
      example: "Jane Cooper",
    }),
  })
  .optional()
  .openapi({
    description: "The customer who asked: identified, then the post's voter",
  });

/** Links that an app owns: no integration and no sync scope. */
export const appLinks = and(
  isNull(postExternalLinks.integrationId),
  eq(postExternalLinks.syncScope, ""),
)!;

export const appPost = z.object({
  id: z.string().openapi({
    description: "The post ID.",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
  title: z.string().openapi({
    description: "The post title.",
    example: "Export invoices as PDF",
  }),
  voteCount: z.number().openapi({
    description: "The number of votes on the post.",
    example: 42,
  }),
  boardName: z.string().openapi({
    description: "The name of the post's board.",
    example: "Feature requests",
  }),
  statusName: z.string().nullable().openapi({
    description: "The name of the post's status. Null when it has none.",
    example: "Planned",
  }),
  statusColor: z.string().nullable().openapi({
    description:
      "The status's display color. Null when the post has no status.",
    example: "#3b82f6",
  }),
});

/** Posts with their board and status names. The caller adds the visibility rule. */
export const selectAppPosts = <F extends object>(db: Database, extra: F) =>
  db
    .select({
      id: posts.id,
      title: posts.title,
      voteCount: posts.voteCount,
      boardName: boards.name,
      statusName: postStatuses.name,
      statusColor: postStatuses.color,
      ...extra,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId));

/** Visible, unmerged posts that match `text`, most voted first. */
export const searchPosts = (
  db: Database,
  text: string,
  limit: number,
  projects: string[],
) =>
  selectAppPosts(db, {})
    .where(
      filterConditions(db, { search: text, showDeleted: "false" }, projects),
    )
    .orderBy(...sorts.votes.order)
    .limit(limit);

/**
 * Visible, unmerged posts that share a word with `text`, best match first: the suggest fallback.
 * Ticket text has many words, and a post rarely holds all of them.
 */
export function anyWordPosts(
  db: Database,
  text: string,
  limit: number,
  projects: string[],
) {
  const words = sql`replace(plainto_tsquery('english', ${text})::text, ' & ', ' | ')::tsquery`;
  return selectAppPosts(db, {})
    .where(
      and(
        filterConditions(db, { showDeleted: "false" }, projects),
        sql`${posts.searchVector} @@ ${words}`,
      ),
    )
    .orderBy(
      desc(sql`ts_rank(${posts.searchVector}, ${words})`),
      ...sorts.votes.order,
    )
    .limit(limit);
}

/** The vote count of a post. */
export async function voteCountOf(db: Database, postId: TypeId<"post">) {
  const [row] = await db
    .select({ voteCount: posts.voteCount })
    .from(posts)
    .where(eq(posts.id, postId));
  return row!.voteCount;
}
