import { and, desc, eq, gt, sql } from "drizzle-orm";
import type { ChangelogId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, responseTimestamp, z } from "../../openapi";
import {
  changelogReactions,
  changelogReads,
  changelogScopeReads,
} from "../../database/quills/schema/changelog-engagement";
import { changelogEntries } from "../../database/quills/schema/changelog";
import { FEEDBACK_REACTION_EMOJIS } from "../../database/quills/schema/posts";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { notFound } from "../feedback/visibility";
import { widgetAutoOpen } from "../feedback/changelog-settings";
import { principal } from "../../database/quills/schema/auth";
import { entryVisible, readMark } from "./feedback/changelog";
import { reactionList, reactionsFor } from "./feedback/changelog-reactions";
import {
  changelogScopeFields,
  resolveChangelogScope,
} from "./feedback/changelog-scope";
import {
  forbidden,
  principalOf,
  title,
  viewerFor,
  type Customer,
  type Viewer,
} from "./feedback/viewer";

// Changelog engagement for customers (RFC 0003, feature 15, D9): emoji reactions on an entry,
// the caller's read mark and its unread count. The portal and the widget mount the same routes.

/** The unread count stops here: a badge shows "9+" long before it. */
const UNREAD_CAP = 99;
const scopeQuery = z.object(changelogScopeFields);

/** A published entry that the caller may see, or 404, so a hidden entry looks like a missing one. */
async function visibleEntry(db: Database, viewer: Viewer, id: ChangelogId) {
  const [entry] = await db
    .select({ id: changelogEntries.id })
    .from(changelogEntries)
    .where(and(eq(changelogEntries.id, id), entryVisible(viewer)));
  if (!entry) throw notFound("Changelog entry");
  return entry;
}

export const setChangelogReaction = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "put",
    path: `/${audience}/changelog/{entryId}/reactions`,
    operationId: `setQuills${title(audience)}ChangelogReaction`,
    summary: "Add or remove the caller's emoji reaction on a changelog entry",
    description: `Sets whether the caller reacts to a visible published changelog entry with one emoji. Desired state, from the comment reaction emoji set, so a retry changes nothing. One reaction per caller, entry and emoji. Without sign-in only a widget visitor of a workspace that allows anonymous interaction reacts. Records changelog.reacted or changelog.unreacted when the reaction changed. Limited to 120 requests per 10 minutes per client IP and workspace. ${
      audience === "portal"
        ? "The caller authenticates with their session cookie; the first write creates their customer profile in the workspace."
        : "Send the widget session token as `Authorization: Bearer <token>`."
    }`,
    action: "update",
    rateLimit: { limit: 120, windowSeconds: 600 },
    params: z.object({
      entryId: flexibleToTypeIdSchema("changelog").openapi({
        description: "Changelog entry ID (TypeID or UUID)",
        example: "changelog_01m8rxmftrfzvv1waradcf35nv",
      }),
    }),
    body: z.object({
      emoji: z.enum(FEEDBACK_REACTION_EMOJIS).openapi({
        description: "Reaction emoji",
        example: "🎉",
      }),
      reacted: z.boolean().openapi({
        description:
          "Desired state: true to add the reaction, false to remove it",
        example: true,
      }),
    }),
    response: z.object({
      entryId: z.string().openapi({
        description: "Changelog entry ID",
        example: "changelog_01m8rxmftrfzvv1waradcf35nv",
      }),
      changed: z.boolean().openapi({
        description:
          "Whether this request added or removed the reaction; false when it was already in that state",
      }),
      reactions: z
        .array(
          z.object({
            emoji: z
              .string()
              .openapi({ description: "Reaction emoji", example: "🎉" }),
            count: z.number().openapi({
              description:
                "Number of people who reacted with this emoji (test customers not counted)",
              example: 8,
            }),
            reacted: z.boolean().openapi({
              description: "Whether the caller reacted with this emoji",
            }),
          }),
        )
        .openapi({
          description: "Reactions on the entry, one entry per emoji, by emoji",
        }),
    }),
    responseDescription: "The entry's reactions",
    errors: {
      403: "The account is blocked, the portal's access rules do not admit the caller, or the caller is an anonymous visitor where anonymous interaction is off",
      404: "No published entry with this ID is visible to the caller, or the portal or widget is off",
    },
    event: ({ params, body }, result) =>
      result.changed && {
        type: body.reacted ? "changelog.reacted" : "changelog.unreacted",
        entityType: "changelog",
        entityId: params.entryId,
        payload: { emoji: body.emoji },
      },
    handler: async ({ db, caller, params, body }) => {
      const viewer = await viewerFor(db, audience, caller);
      if (
        !viewer.signedIn &&
        !(viewer.audience === "widget" && viewer.allowAnonymous)
      )
        throw forbidden("Sign in to react");
      const me = principalOf(viewer);
      const entry = await visibleEntry(db, viewer, params.entryId);
      const mine = and(
        eq(changelogReactions.changelogEntryId, entry.id),
        eq(changelogReactions.principalId, me),
        eq(changelogReactions.emoji, body.emoji),
      );
      // The primary key keeps one row per entry, caller and emoji, also under concurrent requests.
      const rows = body.reacted
        ? await db
            .insert(changelogReactions)
            .values({
              changelogEntryId: entry.id,
              principalId: me,
              emoji: body.emoji,
            })
            .onConflictDoNothing()
            .returning({ id: changelogReactions.changelogEntryId })
        : await db
            .delete(changelogReactions)
            .where(mine)
            .returning({ id: changelogReactions.changelogEntryId });
      return {
        entryId: entry.id,
        changed: rows.length > 0,
        reactions: reactionList(
          await reactionsFor(db, viewer, [entry.id]),
          entry.id,
        ),
      };
    },
  });

export const markChangelogRead = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "put",
    path: `/${audience}/changelog/read`,
    operationId: `markQuills${title(audience)}ChangelogRead`,
    summary: "Mark every changelog entry read for the caller",
    description: `Moves the caller's changelog read mark to now. Entries published later count as unread. Idempotent apart from the new timestamp; records no event. With \`categoryIds\` or \`categories\`, it moves only that category scope's mark and leaves the others. Limited to 120 requests per 10 minutes per client IP and workspace. ${
      audience === "portal"
        ? "The caller authenticates with their session cookie; the first write creates their customer profile in the workspace."
        : "Send the widget session token as `Authorization: Bearer <token>`."
    }`,
    action: "update",
    rateLimit: { limit: 120, windowSeconds: 600 },
    query: scopeQuery,
    response: z.object({
      lastReadAt: responseTimestamp.openapi({
        description: "The caller's new read mark",
        example: "2026-11-30T14:05:00.000Z",
      }),
    }),
    responseDescription: "The caller's new read mark",
    event: { none: "The caller's own read mark; no shared record changes." },
    handler: async ({ db, caller, query }) => {
      const me = principalOf(await viewerFor(db, audience, caller));
      const scope = await resolveChangelogScope(db, query);
      if (scope.scoped) {
        if (!scope.scopeKey) return { lastReadAt: new Date() };
        const [row] = await db
          .insert(changelogScopeReads)
          .values({ principalId: me, scopeKey: scope.scopeKey })
          .onConflictDoUpdate({
            target: [
              changelogScopeReads.workspaceId,
              changelogScopeReads.principalId,
              changelogScopeReads.scopeKey,
            ],
            set: { lastReadAt: sql`now()` },
          })
          .returning({ lastReadAt: changelogScopeReads.lastReadAt });
        return { lastReadAt: row!.lastReadAt };
      }
      const [row] = await db
        .insert(changelogReads)
        .values({ principalId: me })
        .onConflictDoUpdate({
          target: [changelogReads.workspaceId, changelogReads.principalId],
          set: { lastReadAt: sql`now()` },
        })
        .returning({ lastReadAt: changelogReads.lastReadAt });
      return { lastReadAt: row!.lastReadAt };
    },
  });

export const getChangelogUnread = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/changelog/unread`,
    operationId: `getQuills${title(audience)}ChangelogUnread`,
    summary: "Count the changelog entries that the caller has not read",
    description: `Counts the published entries that the caller may see and that were published after its read mark (or, before any mark, after its profile was created). At most ${UNREAD_CAP}. Also returns the newest unread entry not yet announced on the launcher. Zero and no announcement without a customer profile. ${
      audience === "portal"
        ? "Works without sign-in; a session cookie signs the caller in."
        : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous session works."
    }`,
    action: "read",
    query: scopeQuery,
    response: z.object({
      count: z.number().openapi({
        description: `Number of unread entries, capped at ${UNREAD_CAP}`,
        example: 3,
      }),
      announce: z
        .object({
          id: z.string().openapi({
            description: "Changelog entry ID",
            example: "changelog_01m8rxmftrfzvv1waradcf35nv",
          }),
          title: z.string().openapi({
            description: "Entry title",
            example: "Dark mode is here",
          }),
        })
        .nullable()
        .openapi({
          description:
            "The newest unread entry that the caller may see and has not been shown on the launcher yet. Null: none.",
        }),
      autoOpen: z.boolean().openapi({
        description:
          "Whether to open the widget to `announce` instead of showing its title (changelog setting widgetAutoOpen). False when announce is null.",
      }),
    }),
    responseDescription: "The unread count and the launcher announcement",
    handler: async ({ db, caller, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      if (!viewer.principalId)
        return { count: 0, announce: null, autoOpen: false };
      const scope = await resolveChangelogScope(db, query);
      if (scope.scoped && !scope.scopeKey)
        return { count: 0, announce: null, autoOpen: false };
      const me = viewer.principalId;
      const mark = readMark(me, scope.scopeKey);
      const announcedMark = scope.scopeKey
        ? sql`coalesce((select ${changelogScopeReads.announcedAt} from ${changelogScopeReads} where ${changelogScopeReads.principalId} = ${sql.param(me, changelogScopeReads.principalId)} and ${changelogScopeReads.scopeKey} = ${scope.scopeKey}), '-infinity'::timestamptz)`
        : sql`coalesce((select ${changelogReads.announcedAt} from ${changelogReads} where ${changelogReads.principalId} = ${sql.param(me, changelogReads.principalId)}), '-infinity'::timestamptz)`;
      const unread = db
        .select({ id: changelogEntries.id })
        .from(changelogEntries)
        .where(
          and(
            entryVisible(viewer),
            scope.where,
            gt(changelogEntries.publishedAt, mark),
          ),
        )
        .limit(UNREAD_CAP)
        .as("unread");
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unread);
      const [announce] = await db
        .select({ id: changelogEntries.id, title: changelogEntries.title })
        .from(changelogEntries)
        .where(
          and(
            entryVisible(viewer),
            scope.where,
            gt(changelogEntries.publishedAt, mark),
            gt(changelogEntries.publishedAt, announcedMark),
          ),
        )
        .orderBy(desc(changelogEntries.publishedAt), desc(changelogEntries.id))
        .limit(1);
      return {
        count: row?.count ?? 0,
        announce: announce ?? null,
        autoOpen: Boolean(announce) && (await widgetAutoOpen(db)),
      };
    },
  });

const announcedDescription = (audience: Customer) =>
  `Moves the caller's announced mark to now, so the launcher shows each entry's title once. The read mark and the unread count do not change. Records no event. With \`categoryIds\` or \`categories\`, it moves only that category scope's mark and leaves the others. Limited to 120 requests per 10 minutes per client IP and workspace. ${
    audience === "portal"
      ? "The caller authenticates with their session cookie; the first write creates their customer profile in the workspace."
      : "Send the widget session token as `Authorization: Bearer <token>`."
  }`;
const announcedResponse = z.object({
  announcedAt: responseTimestamp.openapi({
    description: "The caller's new announced mark",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const announcedEvent = {
  none: "The caller's own announced mark; no shared record changes.",
};

export const markChangelogAnnounced = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "put",
    path: `/${audience}/changelog/announced`,
    operationId: `markQuills${title(audience)}ChangelogAnnounced`,
    summary: "Record that the launcher showed the caller the newest entry",
    description: announcedDescription(audience),
    action: "update",
    rateLimit: { limit: 120, windowSeconds: 600 },
    query: scopeQuery,
    response: announcedResponse,
    responseDescription: "The caller's new announced mark",
    event: announcedEvent,
    handler: async ({ db, caller, query }) => {
      const me = principalOf(await viewerFor(db, audience, caller));
      const scope = await resolveChangelogScope(db, query);
      if (scope.scoped) {
        if (!scope.scopeKey) return { announcedAt: new Date() };
        const [row] = await db
          .insert(changelogScopeReads)
          .values({
            principalId: me,
            scopeKey: scope.scopeKey,
            lastReadAt: sql`(select ${principal.createdAt} from ${principal} where ${principal.id} = ${sql.param(me, principal.id)})`,
            announcedAt: sql`now()`,
          })
          .onConflictDoUpdate({
            target: [
              changelogScopeReads.workspaceId,
              changelogScopeReads.principalId,
              changelogScopeReads.scopeKey,
            ],
            set: { announcedAt: sql`now()` },
          })
          .returning({ announcedAt: changelogScopeReads.announcedAt });
        return { announcedAt: row!.announcedAt! };
      }
      // A new row keeps the read mark where readMark starts it: the caller's creation time.
      const [row] = await db
        .insert(changelogReads)
        .values({
          principalId: me,
          lastReadAt: sql`(select ${principal.createdAt} from ${principal} where ${principal.id} = ${sql.param(me, principal.id)})`,
          announcedAt: sql`now()`,
        })
        .onConflictDoUpdate({
          target: [changelogReads.workspaceId, changelogReads.principalId],
          set: { announcedAt: sql`now()` },
        })
        .returning({ announcedAt: changelogReads.announcedAt });
      return { announcedAt: row!.announcedAt! };
    },
  });

/** Mount before the /changelog/{entryId} routes: /changelog/unread would match them. */
export const changelogEngagementRoutes = (audience: Customer) =>
  apiRouter()
    .openapi(...getChangelogUnread(audience))
    .openapi(...markChangelogRead(audience))
    .openapi(...markChangelogAnnounced(audience))
    .openapi(...setChangelogReaction(audience));
