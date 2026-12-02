import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { isTypeId } from "@kaneo/ids";
import { apiRouter, nullableResponseTimestamp, z } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { changelogEntries } from "../../database/quills/schema/changelog";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import type { QuillsCaller } from "../framework/audience";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  openHelpCenter,
  visibleArticles,
} from "../content/public/help-center/visibility";
import { entryVisible, shownAt } from "../portal/feedback/changelog";
import { portalPaths } from "../portal/paths";
import {
  postVisible,
  title,
  viewerFor,
  visibleBoards,
  type Viewer,
} from "../portal/feedback/viewer";
import { preview } from "./conversation-model";
import { requireSurface, type Customer } from "./customer/model";
import { mine } from "./customer/tickets";
import { stageLabels } from "./ticket-view";

// Embed previews for customers: a card for a post, a changelog entry, a help-center article or a
// ticket that rich text or a message embeds. Each kind reuses the customer read rule of its own
// routes, so a card never shows what the caller could not open. A record the caller may not see,
// or that does not exist, answers { unavailable: true } and names nothing.

const card = z.object({
  title: z.string().openapi({
    description: "Title of the post, changelog entry, article or ticket.",
    example: "Export conversations to CSV",
  }),
  url: z.string().nullable().openapi({
    description:
      "Link to the record's portal page. Null for a ticket without a support conversation.",
    example:
      "https://app.example.com/portal/cfklow33tpuxgpxko9nxqllg/posts/post_01m8rzgvbkeh787gg7n4dxh1eg",
  }),
});
const response = z.object({
  unavailable: z.boolean().openapi({
    description:
      "Whether the record is unavailable: missing, or not visible to the caller. When true, every card is null.",
    example: false,
  }),
  post: card
    .extend({
      postId: z.string().openapi({
        description: "ID of the post.",
        example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
      }),
      excerpt: z.string().nullable().openapi({
        description:
          "Start of the post's body, on one line and cut to 140 characters with a trailing `…`. Null when the body is empty.",
        example: "Dana needs a monthly CSV export of all conversations.",
      }),
      voteCount: z.number().openapi({
        description: "Number of votes on the post.",
        example: 24,
      }),
      statusName: z.string().nullable().openapi({
        description:
          "Name of the post's status. Null when it has none or the status was deleted.",
        example: "Planned",
      }),
      statusColor: z.string().nullable().openapi({
        description:
          "Color of the post's status, as stored (a hex code). Null when the post has no live status.",
        example: "#3b82f6",
      }),
      boardName: z.string().openapi({
        description: "Name of the post's board.",
        example: "Feature requests",
      }),
      boardSlug: z.string().openapi({
        description: "URL slug of the post's board.",
        example: "feature-requests",
      }),
      createdAt: nullableResponseTimestamp.openapi({
        description: "Time the post was created, in ISO 8601 UTC.",
        example: "2026-02-03T15:20:00.000Z",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Post card, when `kind` is `post` and the post is available. Null otherwise.",
    }),
  changelog: card
    .extend({
      entryId: z.string().openapi({
        description: "ID of the changelog entry.",
        example: "changelog_01m8rzgvbkeh787ggem6sxnwd6",
      }),
      publishedAt: nullableResponseTimestamp.openapi({
        description:
          "Date shown for the entry, in ISO 8601 UTC: its display date when set, else its publish time.",
        example: "2026-03-10T12:00:00.000Z",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Changelog entry card, when `kind` is `changelog` and the entry is available. Null otherwise.",
    }),
  article: card
    .extend({
      articleId: z.string().openapi({
        description: "ID of the help-center article.",
        example: "article_01m8rzgvbkeh787ggqabcer0dp",
      }),
      slug: z.string().openapi({
        description: "URL slug of the article.",
        example: "reset-your-password",
      }),
      excerpt: z.string().nullable().openapi({
        description:
          "The article's description, else the start of its content, on one line and cut to 140 characters with a trailing `…`. Null when both are empty.",
        example: "Steps to reset a forgotten password from the sign-in page.",
      }),
      categorySlug: z.string().openapi({
        description: "URL slug of the article's category.",
        example: "account",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Help-center article card, when `kind` is `article` and the article is available. Null otherwise.",
    }),
  ticket: card
    .extend({
      ticketId: z.string().openapi({
        description: "ID of the ticket.",
        example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
      }),
      conversationId: z.string().nullable().openapi({
        description:
          "ID of the support conversation paired with the ticket, which `url` opens. Null when there's none.",
        example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
      }),
      reference: z.string().openapi({
        description: "Ticket number with a leading `#`.",
        example: "#1042",
      }),
      stageLabel: z.string().nullable().openapi({
        description:
          "Label of the ticket's public stage, as the workspace names it (for example `Received`, `In progress`, `Awaiting your reply` or `Resolved`). Null when its status has no public stage.",
        example: "In progress",
      }),
      createdAt: nullableResponseTimestamp.openapi({
        description: "Time the ticket was created, in ISO 8601 UTC.",
        example: "2026-03-12T08:45:00.000Z",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Ticket card, when `kind` is `ticket` and the ticket is available to the caller. Null otherwise.",
    }),
});
type Preview = z.input<typeof response>;
type Cards = Omit<Preview, "unavailable">;
type Link = (path: string) => string;
const none: Cards = {
  post: null,
  changelog: null,
  article: null,
  ticket: null,
};
const unavailable: Preview = { unavailable: true, ...none };
const excerpt = (text: string | null | undefined) =>
  text?.trim() ? preview(text.trim().replace(/\s+/g, " ")) : null;

/** The answer with one kind's card, or unavailable. */
const answer = <K extends keyof Cards>(kind: K, found: Cards[K]): Preview =>
  found ? { unavailable: false, ...none, [kind]: found } : unavailable;

/** A kind's own switch that is off (the help center, the tickets tab) reads as unavailable. */
async function unlessClosed<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HTTPException && [403, 404].includes(error.status))
      return null;
    throw error;
  }
}

async function postCard(
  db: Database,
  viewer: Viewer,
  id: string,
  link: Link,
): Promise<Cards["post"]> {
  if (!isTypeId(id, "post")) return null;
  const visible = await visibleBoards(db, viewer);
  const [row] = await db
    .select({
      postId: posts.id,
      title: posts.title,
      content: posts.content,
      voteCount: posts.voteCount,
      statusName: postStatuses.name,
      statusColor: postStatuses.color,
      boardName: boards.name,
      boardSlug: boards.slug,
      createdAt: posts.createdAt,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .leftJoin(
      postStatuses,
      and(eq(postStatuses.id, posts.statusId), isNull(postStatuses.deletedAt)),
    )
    .where(
      and(
        eq(posts.id, id),
        postVisible(
          viewer,
          visible.map((board) => board.id),
        ),
      ),
    )
    .limit(1);
  if (!row) return null;
  const { content, ...fields } = row;
  return {
    ...fields,
    excerpt: excerpt(content),
    url: link(`/b/${row.boardSlug}/posts/${row.postId}`),
  };
}

async function changelogCard(
  db: Database,
  viewer: Viewer,
  id: string,
  link: Link,
): Promise<Cards["changelog"]> {
  if (!isTypeId(id, "changelog")) return null;
  const [row] = await db
    .select({
      entryId: changelogEntries.id,
      title: changelogEntries.title,
      publishedAt: shownAt,
    })
    .from(changelogEntries)
    .where(and(eq(changelogEntries.id, id), entryVisible(viewer)))
    .limit(1);
  return row ? { ...row, url: link(`/changelog/${row.entryId}`) } : null;
}

async function articleCard(
  db: Database,
  audience: Customer,
  caller: QuillsCaller,
  slug: string,
  link: Link,
): Promise<Cards["article"]> {
  return unlessClosed(async () => {
    const viewer = await openHelpCenter(db, caller, audience, undefined, {
      fallback: true,
    });
    const [found] = await visibleArticles(db, viewer, {
      where: eq(helpCenterArticles.slug, slug),
      limit: 1,
      content: true,
    });
    if (!found) return null;
    return {
      articleId: found.id,
      slug: found.slug,
      title: found.title,
      excerpt: excerpt(found.description) ?? excerpt(found.content),
      categorySlug: found.category.slug,
      url: link(found.path),
    };
  });
}

async function ticketCard(
  db: Database,
  audience: Customer,
  caller: QuillsCaller,
  id: string,
  link: Link,
): Promise<Cards["ticket"]> {
  const me = caller.principalId;
  if (!me || !isTypeId(id, "ticket")) return null;
  return unlessClosed(async () => {
    await requireSurface(db, audience, caller, "tickets");
    // The requester's own live customer ticket: the rule of the requester ticket routes.
    const [row] = await db
      .select({
        ticketId: tickets.id,
        number: tickets.number,
        title: tickets.title,
        stage: ticketStatuses.publicStage,
        conversationId: ticketConversations.conversationId,
        createdAt: tickets.createdAt,
      })
      .from(tickets)
      .innerJoin(ticketStatuses, eq(ticketStatuses.id, tickets.statusId))
      .leftJoin(
        ticketConversations,
        and(
          eq(ticketConversations.ticketId, tickets.id),
          eq(ticketConversations.ticketType, "customer"),
        ),
      )
      .where(and(eq(tickets.id, id), mine(me)))
      .limit(1);
    if (!row) return null;
    const { number, stage, ...fields } = row;
    return {
      ...fields,
      reference: `#${number}`,
      stageLabel: stage ? (await stageLabels(db))[stage] : null,
      url: row.conversationId ? link(`/support/${row.conversationId}`) : null,
    };
  });
}

/** The embed preview route of one customer audience. */
export const embedRoutes = (audience: Customer) =>
  apiRouter().openapi(
    ...defineQuillsRoute({
      audience,
      // The widget always holds a session (also an anonymous one); portal sign-in is optional.
      signIn: audience === "widget",
      method: "get",
      path: `/${audience}/embed-preview`,
      operationId:
        audience === "widget"
          ? "getQuillsWidgetEmbedPreview"
          : "getQuillsEmbedPreview",
      summary: `Get an embed preview card for the ${title(audience).toLowerCase()}`,
      description: `Returns a preview card for a record that rich text or a message embeds: a feedback post, a changelog entry, a help-center article or a ticket. Each kind follows the read rule of its own customer routes, so a card never shows what the caller couldn't open: a post the caller can see on the portal, a published changelog entry the caller may read, an article of the help center while it's open to the caller, or the caller's own customer ticket while the tickets tab is on. A record that is missing or hidden from the caller answers \`unavailable: true\` and names nothing. The card sits under the key named by \`kind\`; the other cards are null. ${audience === "widget" ? "Needs a widget session (an anonymous one works)" : "Sign-in is optional"}. Answers 404 while the ${audience === "widget" ? "widget" : "portal"} is off, and 403 for a blocked account or when the portal is private and ${audience === "widget" ? "the visitor isn't identified" : "the caller has no access"}.`,
      action: "read",
      query: z.object({
        kind: z.enum(["post", "changelog", "article", "ticket"]).openapi({
          description:
            "Kind of record to preview. `post`: a feedback post. `changelog`: a changelog entry. `article`: a help-center article. `ticket`: one of the caller's own tickets.",
          example: "post",
        }),
        // IDs and slugs are visible ASCII; a NUL byte would fail as a PostgreSQL text parameter.
        id: z
          .string()
          .min(1)
          .max(200)
          .regex(/^[\x21-\x7e]+$/)
          .openapi({
            description:
              "TypeID of the post, changelog entry or ticket, or the slug of the article. Visible ASCII characters only, 1 to 200.",
            example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
          }),
      }),
      response,
      responseDescription: "The card, or unavailable",
      errors: {
        403: "Blocked account, or a private portal that the caller can't access",
        404: `${title(audience)} not found or off`,
      },
      handler: async ({ db, caller, query, workspaceId }) => {
        // The surface gates first: the portal or widget switch and the private portal answer 404 or 403.
        const viewer = await viewerFor(db, audience, caller);
        const link: Link = (path) => {
          const parts = path.split("/").filter(Boolean);
          if (parts[0] === "b") return portalPaths.post(workspaceId, parts[3]!);
          if (parts[0] === "changelog")
            return portalPaths.changelogEntry(workspaceId, parts[1]!);
          if (parts[0] === "support")
            return portalPaths.conversation(workspaceId, parts[1]!);
          return portalPaths.helpCenterArticle(
            workspaceId,
            parts[1]!,
            parts.at(-1)!,
          );
        };
        const { kind, id } = query;
        if (kind === "post")
          return answer("post", await postCard(db, viewer, id, link));
        if (kind === "changelog")
          return answer("changelog", await changelogCard(db, viewer, id, link));
        if (kind === "article")
          return answer(
            "article",
            await articleCard(db, audience, caller, id, link),
          );
        return answer(
          "ticket",
          await ticketCard(db, audience, caller, id, link),
        );
      },
    }),
  );
