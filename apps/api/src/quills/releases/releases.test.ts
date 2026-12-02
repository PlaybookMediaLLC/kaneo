import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import * as kaneo from "../../database/schema";
import { runQuillsMigrations } from "../../database/quills/migrate";
import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { seedSystemData } from "../../database/quills/seed-system";
import { principal, user } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import {
  helpCenterArticles,
  helpCenterCategories,
  kbArticleLinks,
} from "../../database/quills/schema/kb";
import {
  inAppNotifications,
  notificationPreferences,
} from "../../database/quills/schema/notifications";
import {
  boardProjects,
  postTasks,
} from "../../database/quills/schema/platform-links";
import { posts, postVotes } from "../../database/quills/schema/posts";
import {
  releaseNotifications,
  ticketPosts,
  verifiedReleases,
} from "../../database/quills/schema/releases";
import { postStatuses } from "../../database/quills/schema/statuses";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import { recordQuillsChange } from "../events";
import { drainQuillsWorkspace } from "../jobs/worker";
import { createVerifiedReleaseDraft } from "./create-draft";
import { approveAndShipRelease } from "./draft-and-ship";
import { insertVisitorMessage } from "../support/customer/model";
import { createId } from "@kaneo/ids";

const sentShippedMail = vi.hoisted(
  () => [] as { to: string; entryTitle: string; requestTitle: string }[],
);
vi.mock("@kaneo/email/quills", async (original) => ({
  ...(await original<typeof import("@kaneo/email/quills")>()),
  sendShippedEmail: vi.fn(async (params: (typeof sentShippedMail)[number]) => {
    sentShippedMail.push(params);
    return { sent: true };
  }),
}));
vi.mock("../../ws", () => ({
  broadcastToUserAndWait: vi.fn(async () => {}),
}));

let pool: Pool;
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return kaneo;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: kaneo });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));

const url = process.env.QUILLS_TEST_DATABASE_URL;

describe.skipIf(!url)("Verified release loop (#298, real PostgreSQL)", () => {
  const wsA = `ws-release-a-${Date.now()}`;
  const wsB = `ws-release-b-${Date.now()}`;

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await runQuillsMigrations(
      url!,
      new URL("../../../drizzle/quills", import.meta.url).pathname,
    );
    const rootDb = drizzle(pool, { schema: kaneo });
    await rootDb.insert(kaneo.workspaceTable).values([
      { id: wsA, name: "Releases A", slug: wsA, createdAt: new Date() },
      { id: wsB, name: "Releases B", slug: wsB, createdAt: new Date() },
    ]);
  }, 120_000);

  afterAll(async () => {
    if (pool) {
      await pool.query("DELETE FROM public.workspace WHERE id IN ($1, $2)", [
        wsA,
        wsB,
      ]);
      await pool.end();
    }
  });

  it("drafts without notifying, ships on approval with strictly 1 deduplicated personal message per customer, and reopens closed tickets on reply", async () => {
    const taskId1 = `task-rel-1-${Date.now()}`;
    const taskId2 = `task-rel-2-${Date.now()}`;
    const adminUserId = `admin-user-${Date.now()}`;
    const rootDb = drizzle(pool, { schema: kaneo });
    await rootDb.insert(kaneo.userTable).values({
      id: adminUserId,
      name: "Release Manager",
      email: `${adminUserId}@example.com`,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await rootDb.insert(kaneo.workspaceUserTable).values({
      id: `wu-${adminUserId}`,
      workspaceId: wsA,
      userId: adminUserId,
      role: "admin",
      joinedAt: new Date(),
    });
    const projectId = `proj-rel-${Date.now()}`;
    await rootDb.insert(kaneo.projectTable).values({
      id: projectId,
      workspaceId: wsA,
      name: "Core App",
      slug: "core",
      createdAt: new Date(),
    });
    await rootDb.insert(kaneo.taskTable).values([
      {
        id: taskId1,
        projectId,
        number: 1,
        title: "Implement dark mode exports",
        status: "done",
        priority: "medium",
        createdAt: new Date(),
      },
      {
        id: taskId2,
        projectId,
        number: 2,
        title: "Add CSV UTF-8 BOM option",
        status: "done",
        priority: "low",
        createdAt: new Date(),
      },
    ]);

    const seeded = await withQuillsSystemWorkspace(wsA, async (tx) => {
      await seedSystemData(tx);

      const [adminP] = await tx
        .select({ id: principal.id })
        .from(principal)
        .where(eq(principal.kaneoUserId, adminUserId))
        .limit(1);

      const [custUser] = await tx
        .insert(user)
        .values({
          name: "Alex Requester",
          email: `alex-${Date.now()}@example.com`,
        })
        .returning({ id: user.id });

      const [custP] = await tx
        .insert(principal)
        .values({
          userId: custUser!.id,
          type: "user",
          role: "user",
          displayName: "Alex Requester",
          createdAt: new Date(),
        })
        .returning({ id: principal.id });

      const [board] = await tx
        .insert(boards)
        .values({ name: "Feature Requests", slug: "features" })
        .returning({ id: boards.id });

      const [openPostStatus] = await tx
        .select({ id: postStatuses.id })
        .from(postStatuses)
        .where(eq(postStatuses.slug, "open"))
        .limit(1);

      // Customer authors post1 and votes on post2; both linked to shipped tasks.
      const [post1] = await tx
        .insert(posts)
        .values({
          boardId: board!.id,
          statusId: openPostStatus!.id,
          principalId: custP!.id,
          title: "Dark mode for exports",
          content: "Please add dark mode PDF exports for client reports.",
        })
        .returning({ id: posts.id });

      const [post2] = await tx
        .insert(posts)
        .values({
          boardId: board!.id,
          statusId: openPostStatus!.id,
          principalId: adminP!.id,
          title: "CSV UTF-8 BOM option",
          content: "Preserve accented characters in Excel CSV imports.",
        })
        .returning({ id: posts.id });

      await tx.insert(postVotes).values([
        { postId: post1!.id, principalId: custP!.id },
        { postId: post2!.id, principalId: custP!.id },
      ]);

      await tx.insert(postTasks).values([
        { postId: post1!.id, taskId: taskId1 },
        { postId: post2!.id, taskId: taskId2 },
      ]);

      // Customer also has TWO open support tickets linked to these posts + a conversation on ticket1.
      const [openTicketStatus] = await tx
        .select({ id: ticketStatuses.id })
        .from(ticketStatuses)
        .where(eq(ticketStatuses.category, "open"))
        .limit(1);

      const [ticket1] = await tx
        .insert(tickets)
        .values({
          number: 101,
          title: "Need dark mode PDF exports",
          statusId: openTicketStatus!.id,
          requesterPrincipalId: custP!.id,
          type: "customer",
        })
        .returning({ id: tickets.id });

      const [ticket2] = await tx
        .insert(tickets)
        .values({
          number: 102,
          title: "Broken accented characters in CSV",
          statusId: openTicketStatus!.id,
          requesterPrincipalId: custP!.id,
          type: "customer",
        })
        .returning({ id: tickets.id });

      await tx.insert(ticketPosts).values([
        { ticketId: ticket1!.id, postId: post1!.id },
        { ticketId: ticket2!.id, postId: post2!.id },
      ]);

      const [conv] = await tx
        .insert(conversations)
        .values({
          visitorPrincipalId: custP!.id,
          channel: "messenger",
          source: "widget",
          status: "closed",
          subject: "PDF export dark mode",
        })
        .returning();

      await tx.insert(ticketConversations).values({
        ticketId: ticket1!.id,
        conversationId: conv!.id,
        ticketType: "customer",
      });

      return {
        adminP: adminP!.id,
        custP: custP!.id,
        post1: post1!.id,
        post2: post2!.id,
        ticket1: ticket1!.id,
        ticket2: ticket2!.id,
        conv: conv!,
      };
    });

    // 1. Before any verified release exists (e.g., PRs merged to main only), 0 notifications exist.
    await withQuillsSystemWorkspace(wsA, async (tx) => {
      expect(await tx.select().from(releaseNotifications)).toEqual([]);
    });

    // 2. Record verified release in DRAFT mode -> changelog stays unpublished & 0 notifications sent.
    const drafted = await withQuillsSystemWorkspace(wsA, async (tx) =>
      createVerifiedReleaseDraft(tx, {
        version: "v2.4.0",
        title: "Spring Exports Release",
        source: "github_release",
        taskIds: [taskId1, taskId2],
        authorPrincipalId: seeded.adminP,
      }),
    );
    expect(drafted.created).toBe(true);
    expect(drafted.release.status).toBe("draft");
    expect(drafted.release.postIds.sort()).toEqual(
      [seeded.post1, seeded.post2].sort(),
    );
    expect(drafted.release.ticketIds.sort()).toEqual(
      [seeded.ticket1, seeded.ticket2].sort(),
    );

    await withQuillsSystemWorkspace(wsA, async (tx) => {
      const [entry] = await tx
        .select({ publishedAt: changelogEntries.publishedAt })
        .from(changelogEntries)
        .where(eq(changelogEntries.id, drafted.release.changelogEntryId!));
      expect(entry?.publishedAt).toBeNull();
      expect(await tx.select().from(releaseNotifications)).toEqual([]);
    });

    // 3. Approve & ship the verified release.
    const shipped = await withQuillsSystemWorkspace(wsA, async (tx) =>
      approveAndShipRelease(
        tx,
        {
          principalId: seeded.adminP,
          userId: "admin-user",
          workspaceId: wsA,
        },
        drafted.release.id,
        { title: "Spring Exports Release (v2.4.0)" },
      ),
    );
    expect(shipped.release.status).toBe("shipped");
    expect(shipped.shippedPostCount).toBe(2);
    expect(shipped.closedTicketCount).toBe(2);
    // Customer + admin (author of post2) => customer gets STRICTLY 1 personal message despite 2 posts + 2 tickets!
    await withQuillsSystemWorkspace(wsA, async (tx) => {
      const custNotifs = await tx
        .select()
        .from(releaseNotifications)
        .where(eq(releaseNotifications.principalId, seeded.custP));
      expect(custNotifs).toHaveLength(1);
      expect(custNotifs[0]!.postIds.sort()).toEqual(
        [seeded.post1, seeded.post2].sort(),
      );
      expect(custNotifs[0]!.ticketIds.sort()).toEqual(
        [seeded.ticket1, seeded.ticket2].sort(),
      );
      expect(custNotifs[0]!.quotedText).toContain("dark mode PDF exports");
      expect(custNotifs[0]!.body).toContain("dark mode PDF exports");

      const inApp = await tx
        .select()
        .from(inAppNotifications)
        .where(eq(inAppNotifications.principalId, seeded.custP));
      expect(inApp).toHaveLength(1);
      expect(inApp[0]!.type).toBe("release_shipped");

      // Changelog entry is now published
      const [entry] = await tx
        .select({ publishedAt: changelogEntries.publishedAt })
        .from(changelogEntries)
        .where(eq(changelogEntries.id, drafted.release.changelogEntryId!));
      expect(entry?.publishedAt).not.toBeNull();

      // Both posts are now in a 'complete' status
      const [completeStatus] = await tx
        .select({ id: postStatuses.id })
        .from(postStatuses)
        .where(eq(postStatuses.category, "complete"))
        .limit(1);
      const updatedPosts = await tx
        .select({ statusId: posts.statusId })
        .from(posts);
      expect(updatedPosts.every((p) => p.statusId === completeStatus!.id)).toBe(
        true,
      );

      // Ticket1 is closed now
      const [closedT1] = await tx
        .select({
          statusId: tickets.statusId,
          resolvedAt: tickets.resolvedAt,
        })
        .from(tickets)
        .where(eq(tickets.id, seeded.ticket1));
      expect(closedT1?.resolvedAt).not.toBeNull();
    });

    // 4. Customer replies on the conversation linked to closed ticket1 -> ticket1 reopens automatically!
    await withQuillsSystemWorkspace(wsA, async (tx) => {
      const [freshConv] = await tx
        .select()
        .from(conversations)
        .where(eq(conversations.id, seeded.conv.id));
      await insertVisitorMessage(
        tx,
        seeded.custP,
        freshConv!,
        createId("conversation_message"),
        "Thanks, dark mode works on cover page but footer is still white!",
      );

      const [reopenedT1] = await tx
        .select({
          resolvedAt: tickets.resolvedAt,
          reopenedCount: tickets.reopenedCount,
        })
        .from(tickets)
        .where(eq(tickets.id, seeded.ticket1));
      expect(reopenedT1?.resolvedAt).toBeNull();
      expect(reopenedT1?.reopenedCount).toBe(1);

      const msgs = await tx
        .select({ content: conversationMessages.content })
        .from(conversationMessages)
        .where(eq(conversationMessages.conversationId, seeded.conv.id));
      expect(
        msgs.some((m) => m.content.includes("footer is still white")),
      ).toBe(true);
    });

    // 5. Workspace B isolation under forced RLS
    await withQuillsSystemWorkspace(wsB, async (tx) => {
      expect(await tx.select().from(verifiedReleases)).toEqual([]);
      expect(await tx.select().from(ticketPosts)).toEqual([]);
      expect(await tx.select().from(releaseNotifications)).toEqual([]);
    });
  });

  it("fans out ShippedEmail without duplicate customer in-app alerts, honors opt-outs and notify=false, flags linked KB stale, syncs late-linked posts, and excludes project-linked boards", async () => {
    sentShippedMail.length = 0;
    const suffix = `${Date.now()}`;
    const wsC = `ws-release-c-${suffix}`;
    const actorUserId = `actor-c-${suffix}`;
    const teammateUserId = `teammate-c-${suffix}`;
    const teammateEmail = `${teammateUserId}@example.com`;
    const optedInEmail = `cust-in-${suffix}@example.com`;
    const optedOutEmail = `cust-out-${suffix}@example.com`;
    const projectId = `proj-c-${suffix}`;
    const taskId = `task-c-${suffix}`;
    const rootDb = drizzle(pool, { schema: kaneo });

    await rootDb.insert(kaneo.workspaceTable).values({
      id: wsC,
      name: "Releases C",
      slug: wsC,
      createdAt: new Date(),
    });
    await rootDb.insert(kaneo.userTable).values([
      {
        id: actorUserId,
        name: "Approver",
        email: `${actorUserId}@example.com`,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: teammateUserId,
        name: "Follower Teammate",
        email: teammateEmail,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    await rootDb.insert(kaneo.workspaceUserTable).values([
      {
        id: `wu-${actorUserId}`,
        workspaceId: wsC,
        userId: actorUserId,
        role: "admin",
        joinedAt: new Date(),
      },
      {
        id: `wu-${teammateUserId}`,
        workspaceId: wsC,
        userId: teammateUserId,
        role: "admin",
        joinedAt: new Date(),
      },
    ]);
    await rootDb.insert(kaneo.projectTable).values({
      id: projectId,
      workspaceId: wsC,
      name: "Internal Proj",
      slug: "internal-proj",
      createdAt: new Date(),
    });
    await rootDb.insert(kaneo.taskTable).values({
      id: taskId,
      projectId,
      number: 1,
      title: "Ship webhooks v2",
      status: "done",
      priority: "high",
      createdAt: new Date(),
    });

    try {
      const seeded = await withQuillsSystemWorkspace(wsC, async (tx) => {
        await seedSystemData(tx);
        const [actorP] = await tx
          .select({ id: principal.id })
          .from(principal)
          .where(eq(principal.kaneoUserId, actorUserId))
          .limit(1);
        const [teammateP] = await tx
          .select({ id: principal.id })
          .from(principal)
          .where(eq(principal.kaneoUserId, teammateUserId))
          .limit(1);

        const [uIn, uOut] = await tx
          .insert(user)
          .values([
            { name: "Opted In", email: optedInEmail },
            { name: "Opted Out", email: optedOutEmail },
          ])
          .returning({ id: user.id });
        const [custIn, custOut] = await tx
          .insert(principal)
          .values([
            {
              userId: uIn!.id,
              type: "user",
              role: "user",
              displayName: "Opted In",
              createdAt: new Date(),
            },
            {
              userId: uOut!.id,
              type: "user",
              role: "user",
              displayName: "Opted Out",
              createdAt: new Date(),
            },
          ])
          .returning({ id: principal.id });

        await tx.insert(notificationPreferences).values({
          principalId: custOut!.id,
          matrix: { post_shipped: { inApp: false, email: false } },
        });

        const [publicBoard, internalBoard] = await tx
          .insert(boards)
          .values([
            { name: "Public Board", slug: "public-board" },
            { name: "Internal Board", slug: "internal-board" },
          ])
          .returning({ id: boards.id });
        await tx
          .insert(boardProjects)
          .values({ boardId: internalBoard!.id, projectId });

        const [openStatus] = await tx
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);

        const [publicPost, internalPost, latePost] = await tx
          .insert(posts)
          .values([
            {
              boardId: publicBoard!.id,
              statusId: openStatus!.id,
              principalId: custIn!.id,
              title: "Webhooks v2 retries",
              content: "Please retry failed webhooks.",
            },
            {
              boardId: internalBoard!.id,
              statusId: openStatus!.id,
              principalId: custIn!.id,
              title: "Internal secret roadmap",
              content: "Must never leak to customer release scope.",
            },
            {
              boardId: publicBoard!.id,
              statusId: openStatus!.id,
              principalId: custIn!.id,
              title: "Late-linked webhook signing docs",
              content: "Linked to task after draft creation.",
            },
          ])
          .returning({ id: posts.id });

        await tx.insert(postVotes).values([
          { postId: publicPost!.id, principalId: custIn!.id },
          { postId: publicPost!.id, principalId: custOut!.id },
          { postId: publicPost!.id, principalId: teammateP!.id },
        ]);
        await tx.insert(postTasks).values([
          { postId: publicPost!.id, taskId },
          { postId: internalPost!.id, taskId },
        ]);

        const [kbCategory] = await tx
          .insert(helpCenterCategories)
          .values({
            slug: `guides-${suffix}`,
            name: "Guides",
          })
          .returning({ id: helpCenterCategories.id });
        const [article] = await tx
          .insert(helpCenterArticles)
          .values({
            categoryId: kbCategory!.id,
            principalId: actorP!.id,
            slug: `webhooks-${suffix}`,
            title: "Webhook Guide",
            content: "Legacy webhook behavior.",
            publishedAt: new Date(),
          })
          .returning({ id: helpCenterArticles.id });
        await tx.insert(kbArticleLinks).values({
          articleId: article!.id,
          targetKind: "post",
          targetId: publicPost!.id,
        });

        return {
          actorP: actorP!.id,
          teammateP: teammateP!.id,
          custIn: custIn!.id,
          custOut: custOut!.id,
          publicPost: publicPost!.id,
          internalPost: internalPost!.id,
          latePost: latePost!.id,
          articleId: article!.id,
        };
      });

      const drafted = await withQuillsSystemWorkspace(wsC, async (tx) =>
        createVerifiedReleaseDraft(tx, {
          version: "v3.0.0",
          title: "Webhooks v2",
          source: "github_release",
          taskIds: [taskId],
          authorPrincipalId: seeded.actorP,
        }),
      );
      expect(drafted.release.postIds).toEqual([seeded.publicPost]);
      expect(drafted.release.postIds).not.toContain(seeded.internalPost);

      // Link latePost AFTER draft creation so approveAndShipRelease must sync it into changelog_entry_posts.
      await withQuillsSystemWorkspace(wsC, async (tx) => {
        await tx.insert(postTasks).values({ postId: seeded.latePost, taskId });
      });

      const shipped = await withQuillsSystemWorkspace(wsC, async (tx) => {
        const res = await approveAndShipRelease(
          tx,
          { principalId: seeded.actorP, userId: actorUserId, workspaceId: wsC },
          drafted.release.id,
          { notify: true },
        );
        await recordQuillsChange(
          tx,
          { principalId: seeded.actorP, actorType: "user" },
          {
            type: "release.shipped",
            entityType: "verified_release",
            entityId: res.release.id,
            payload: {
              version: res.release.version,
              notifiedCount: String(res.notifiedCount),
            },
          },
        );
        if (res.changelogPublishedNow && res.release.changelogEntryId) {
          await recordQuillsChange(
            tx,
            { principalId: seeded.actorP, actorType: "user" },
            {
              type: "changelog.published",
              entityType: "changelog",
              entityId: res.release.changelogEntryId,
              payload: { notify: "true", source: "verified_release" },
            },
          );
        }
        return res;
      });

      expect(shipped.changelogPublishedNow).toBe(true);
      expect(shipped.notifiedCount).toBe(1);

      // Drain real worker (fanOut + runMailJob + runNotificationJob).
      for (let pass = 0; pass < 20; pass++) {
        const { processed, failed } = await drainQuillsWorkspace(
          wsC,
          async () => {},
        );
        if (!processed && !failed) break;
      }

      await withQuillsSystemWorkspace(wsC, async (tx) => {
        // Late-linked post synced into changelog_entry_posts.
        const links = await tx
          .select({ postId: changelogEntryPosts.postId })
          .from(changelogEntryPosts)
          .where(
            eq(
              changelogEntryPosts.changelogEntryId,
              shipped.release.changelogEntryId!,
            ),
          );
        expect(links.map((l) => l.postId).sort()).toEqual(
          [seeded.publicPost, seeded.latePost].sort(),
        );

        // Opted-in customer got STRICTLY 1 in-app notification (release_shipped, zero duplicate post_shipped).
        const custInNotifs = await tx
          .select({ type: inAppNotifications.type })
          .from(inAppNotifications)
          .where(eq(inAppNotifications.principalId, seeded.custIn));
        expect(custInNotifs).toEqual([{ type: "release_shipped" }]);

        // Opted-out customer got 0 release_notifications and 0 in_app_notifications.
        expect(
          await tx
            .select()
            .from(releaseNotifications)
            .where(eq(releaseNotifications.principalId, seeded.custOut)),
        ).toEqual([]);
        expect(
          await tx
            .select()
            .from(inAppNotifications)
            .where(eq(inAppNotifications.principalId, seeded.custOut)),
        ).toEqual([]);

        // Non-actor teammate got 0 release_shipped and EXACTLY 1 post_shipped in-app alert.
        expect(
          await tx
            .select()
            .from(releaseNotifications)
            .where(eq(releaseNotifications.principalId, seeded.teammateP)),
        ).toEqual([]);
        const teammateNotifs = await tx
          .select({ type: inAppNotifications.type })
          .from(inAppNotifications)
          .where(eq(inAppNotifications.principalId, seeded.teammateP));
        expect(teammateNotifs).toEqual([{ type: "post_shipped" }]);

        // Linked KB article flagged stale.
        const [kb] = await tx
          .select({
            staleReason: helpCenterArticles.staleReason,
            staleFlaggedAt: helpCenterArticles.staleFlaggedAt,
          })
          .from(helpCenterArticles)
          .where(eq(helpCenterArticles.id, seeded.articleId));
        expect(kb?.staleReason).toBe("changelog_published");
        expect(kb?.staleFlaggedAt).not.toBeNull();
      });

      // Exact ShippedEmail delivery: 1 for opted-in customer, 1 for non-actor teammate, 0 for opted-out customer.
      expect(sentShippedMail.map((m) => m.to).sort()).toEqual(
        [optedInEmail, teammateEmail].sort(),
      );

      // Verify notify: false sends zero notifications/emails and stamps notifiedAt.
      sentShippedMail.length = 0;
      const silentDraft = await withQuillsSystemWorkspace(wsC, async (tx) =>
        createVerifiedReleaseDraft(tx, {
          version: "v3.0.1",
          title: "Silent Patch",
          source: "manual",
          extraPostIds: [seeded.publicPost],
          authorPrincipalId: seeded.actorP,
        }),
      );
      const silentShipped = await withQuillsSystemWorkspace(wsC, async (tx) => {
        const res = await approveAndShipRelease(
          tx,
          { principalId: seeded.actorP, userId: actorUserId, workspaceId: wsC },
          silentDraft.release.id,
          { notify: false },
        );
        if (res.changelogPublishedNow && res.release.changelogEntryId) {
          await recordQuillsChange(
            tx,
            { principalId: seeded.actorP, actorType: "user" },
            {
              type: "changelog.published",
              entityType: "changelog",
              entityId: res.release.changelogEntryId,
              payload: { notify: "false", source: "verified_release" },
            },
          );
        }
        return res;
      });
      expect(silentShipped.notifiedCount).toBe(0);
      for (let pass = 0; pass < 10; pass++) {
        const { processed, failed } = await drainQuillsWorkspace(
          wsC,
          async () => {},
        );
        if (!processed && !failed) break;
      }
      expect(sentShippedMail).toEqual([]);
      await withQuillsSystemWorkspace(wsC, async (tx) => {
        const [entry] = await tx
          .select({ notifiedAt: changelogEntries.notifiedAt })
          .from(changelogEntries)
          .where(
            and(
              eq(changelogEntries.id, silentShipped.release.changelogEntryId!),
            ),
          );
        expect(entry?.notifiedAt).not.toBeNull();
      });
    } finally {
      await pool.query("DELETE FROM public.workspace WHERE id = $1", [wsC]);
      await pool.query('DELETE FROM public."user" WHERE id IN ($1, $2)', [
        actorUserId,
        teammateUserId,
      ]);
    }
  });
});
