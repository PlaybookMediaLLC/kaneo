import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import * as kaneo from "../../database/schema";
import { principal, user } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import {
  boardProjects,
  postTasks,
} from "../../database/quills/schema/platform-links";
import { posts, postVotes } from "../../database/quills/schema/posts";
import { ticketPosts } from "../../database/quills/schema/releases";
import { postStatuses } from "../../database/quills/schema/statuses";
import { teamMembers, teams } from "../../database/quills/schema/teams";
import { tickets, ticketStatuses } from "../../database/quills/schema/tickets";
import { DEFAULT_BOARD_ACCESS } from "../../database/quills/types";
import quillsRouter from "../index";
import {
  contractApp,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import {
  call,
  removeMembers,
  restrictedMember,
} from "../feedback/taxonomy-harness.fixture";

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
const app = contractApp(quillsRouter);

describe.skipIf(!url)(
  "Verified releases privacy & hydrated detail (#12, real PostgreSQL)",
  () => {
    let limitedMember: string;
    const suffix = `${Date.now()}`;
    const openProjId = `proj-rel-open-${suffix}`;
    const secretProjId = `proj-rel-secret-${suffix}`;
    const openTaskId = `task-rel-open-${suffix}`;
    const hydrateOpenTaskId = `task-rel-hydrate-open-${suffix}`;
    const secretTaskId = `task-rel-secret-${suffix}`;

    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 5 });
      await startContract(pool, url!);
      const env = contractEnv();
      const rootDb = drizzle(pool, { schema: kaneo });
      await rootDb.insert(kaneo.projectTable).values([
        {
          id: openProjId,
          workspaceId: env.a,
          name: "Open Delivery",
          slug: `open-${suffix}`,
          createdAt: new Date(),
        },
        {
          id: secretProjId,
          workspaceId: env.a,
          name: "Secret Delivery",
          slug: `secret-${suffix}`,
          createdAt: new Date(),
        },
      ]);
      await rootDb.insert(kaneo.taskTable).values([
        {
          id: openTaskId,
          projectId: openProjId,
          number: 11,
          title: "Public feature work",
          status: "done",
          priority: "medium",
          createdAt: new Date(),
        },
        {
          id: hydrateOpenTaskId,
          projectId: openProjId,
          number: 12,
          title: "Hydrated open feature work",
          status: "done",
          priority: "medium",
          createdAt: new Date(),
        },
        {
          id: secretTaskId,
          projectId: secretProjId,
          number: 22,
          title: "Internal security patch",
          status: "done",
          priority: "high",
          createdAt: new Date(),
        },
      ]);
      // Member can only open `openProjId`, NOT `secretProjId`.
      limitedMember = await restrictedMember(env, [openProjId]);
    }, 120_000);

    afterAll(async () => {
      await removeMembers(contractEnv());
      await stopContract();
    });

    it("rejects hidden, unmoderated, team-only, segment-restricted, and project-linked posts on verify and excludes them from scope", async () => {
      const env = contractEnv();
      const seeded = await env.scoped(env.a, async (db, actor) => {
        const [publicBoard, teamBoard, segmentBoard, internalBoard] = await db
          .insert(boards)
          .values([
            { name: "Public Ideas", slug: env.id("pub") },
            {
              name: "Team Board",
              slug: env.id("team"),
              access: { ...DEFAULT_BOARD_ACCESS, view: "team" },
            },
            {
              name: "VIP Board",
              slug: env.id("vip"),
              visibleSegmentIds: ["seg_vip"],
            },
            { name: "Project Board", slug: env.id("proj") },
          ])
          .returning({ id: boards.id });
        await db
          .insert(boardProjects)
          .values({ boardId: internalBoard!.id, projectId: openProjId });

        const [openStatus] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);

        const [
          publicPost,
          hiddenPost,
          pendingPost,
          teamPost,
          segmentPost,
          projectPost,
        ] = await db
          .insert(posts)
          .values([
            {
              boardId: publicBoard!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Public Launch Post",
              content: "Visible to customers",
            },
            {
              boardId: publicBoard!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Hidden Draft Idea",
              content: "Must stay hidden",
              isHidden: true,
            },
            {
              boardId: publicBoard!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Unmoderated Submission",
              content: "Awaiting moderation",
              moderationState: "pending",
            },
            {
              boardId: teamBoard!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Team Only Post",
              content: "Internal team notes",
            },
            {
              boardId: segmentBoard!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Segment Only Post",
              content: "VIP segment only",
            },
            {
              boardId: internalBoard!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Project Linked Internal Post",
              content: "Private project board",
            },
          ])
          .returning({ id: posts.id });

        // Link all six posts to openTaskId so collectReleaseScope must filter out the 5 private ones.
        await db
          .insert(postTasks)
          .values(
            [
              publicPost!,
              hiddenPost!,
              pendingPost!,
              teamPost!,
              segmentPost!,
              projectPost!,
            ].map((p) => ({ postId: p.id, taskId: openTaskId })),
          );

        return {
          publicPost: publicPost!.id,
          hiddenPost: hiddenPost!.id,
          pendingPost: pendingPost!.id,
          teamPost: teamPost!.id,
          segmentPost: segmentPost!.id,
          projectPost: projectPost!.id,
        };
      });

      for (const forbiddenPostId of [
        seeded.hiddenPost,
        seeded.pendingPost,
        seeded.teamPost,
        seeded.segmentPost,
        seeded.projectPost,
      ]) {
        const res = await call(
          app,
          env,
          env.owner,
          "POST",
          "/releases/verify",
          {
            version: env.id("v-leak"),
            postIds: [forbiddenPostId],
          },
        );
        expect(res.status).toBe(404);
      }

      // Verifying by taskId only includes the single public published post.
      const ver = env.id("v-clean");
      const created = await call(
        app,
        env,
        env.owner,
        "POST",
        "/releases/verify",
        {
          version: ver,
          title: "Clean Public Release",
          taskIds: [openTaskId],
        },
      );
      expect(created.status).toBe(200);
      const body = created.body as {
        release: { id: string; postIds: string[] };
      };
      expect(body.release.postIds).toEqual([seeded.publicPost]);
    });

    it("hydrates GET /releases/{releaseId} with project-filtered tasks, team-filtered tickets, changelog, and requester counts", async () => {
      const env = contractEnv();
      // Give limitedMember read-only Quills role (no quills:update) and place them on teamA only.
      const seeded = await env.scoped(env.a, async (db) => {
        const [custUser] = await db
          .insert(user)
          .values({
            name: "Customer Requester",
            email: `rel-cust-${env.id("c")}@example.com`,
          })
          .returning({ id: user.id });
        const [custP] = await db
          .insert(principal)
          .values({
            userId: custUser!.id,
            type: "user",
            role: "user",
            displayName: "Customer Requester",
            createdAt: new Date(),
          })
          .returning({ id: principal.id });

        const [teamA, teamB] = await db
          .insert(teams)
          .values([{ name: "Team A" }, { name: "Team B" }])
          .returning({ id: teams.id });

        // Ensure limitedMember has a Quills principal and is scoped to teamA.
        const [memberP] = await db
          .insert(principal)
          .values({
            kaneoUserId: limitedMember,
            type: "user",
            role: "member",
            displayName: "Limited Member",
            createdAt: new Date(),
          })
          .onConflictDoNothing()
          .returning({ id: principal.id });
        const resolvedMemberP =
          memberP ??
          (
            await db
              .select({ id: principal.id })
              .from(principal)
              .where(eq(principal.kaneoUserId, limitedMember))
              .limit(1)
          )[0]!;
        await db.insert(teamMembers).values({
          teamId: teamA!.id,
          principalId: resolvedMemberP.id,
        });

        const [board] = await db
          .insert(boards)
          .values({ name: "Hydrate Board", slug: env.id("hb") })
          .returning({ id: boards.id });
        const [openPostStatus] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [post] = await db
          .insert(posts)
          .values({
            boardId: board!.id,
            statusId: openPostStatus!.id,
            principalId: custP!.id,
            title: "Hydrated Feature",
            content: "Customer asked for this feature.",
          })
          .returning({ id: posts.id });
        await db
          .insert(postVotes)
          .values({ postId: post!.id, principalId: custP!.id });

        const [openTicketStatus] = await db
          .select({ id: ticketStatuses.id })
          .from(ticketStatuses)
          .where(eq(ticketStatuses.category, "open"))
          .limit(1);
        const [ticketA, ticketB] = await db
          .insert(tickets)
          .values([
            {
              title: "Team A Ticket",
              statusId: openTicketStatus!.id,
              assigneeTeamId: teamA!.id,
              requesterPrincipalId: custP!.id,
              type: "customer",
            },
            {
              title: "Team B Ticket",
              statusId: openTicketStatus!.id,
              assigneeTeamId: teamB!.id,
              requesterPrincipalId: custP!.id,
              type: "customer",
            },
          ])
          .returning({ id: tickets.id });
        await db.insert(ticketPosts).values([
          { ticketId: ticketA!.id, postId: post!.id },
          { ticketId: ticketB!.id, postId: post!.id },
        ]);

        return {
          postId: post!.id,
          ticketAId: ticketA!.id,
          ticketBId: ticketB!.id,
        };
      });

      // Demote limitedMember to viewer role (quills:read only, no quills:update) so team scope applies.
      const rootDb = drizzle(pool, { schema: kaneo });
      await rootDb
        .update(kaneo.workspaceUserTable)
        .set({ role: "viewer" })
        .where(eq(kaneo.workspaceUserTable.userId, limitedMember));

      const ver = env.id("v-hydrate");
      const verifyRes = await call(
        app,
        env,
        env.owner,
        "POST",
        "/releases/verify",
        {
          version: ver,
          title: "Hydrated Release",
          content: "## Notes\n- Hydrated Feature",
          taskIds: [hydrateOpenTaskId, secretTaskId],
          postIds: [seeded.postId],
          ticketIds: [seeded.ticketAId, seeded.ticketBId],
        },
      );
      expect(verifyRes.status).toBe(200);
      const releaseId = (verifyRes.body as { release: { id: string } }).release
        .id;

      // Owner sees both tasks, both tickets, changelog, and pendingRequesterCount === 1.
      const ownerDetail = await call(
        app,
        env,
        env.owner,
        "GET",
        `/releases/${releaseId}`,
      );
      expect(ownerDetail.status).toBe(200);
      const ownerBody = ownerDetail.body as {
        release: { id: string; taskIds: string[] };
        changelog: {
          id: string;
          title: string;
          content: string;
          publishedAt: string | null;
        } | null;
        posts: { id: string; title: string; boardName: string }[];
        tickets: { id: string; title: string }[];
        tasks: { taskId: string; title: string }[];
        hiddenTaskCount: number;
        pendingRequesterCount: number;
        notifiedCount: number;
      };
      expect(ownerBody.changelog?.title).toBe("Hydrated Release");
      expect(ownerBody.changelog?.content).toContain("Hydrated Feature");
      expect(ownerBody.changelog?.publishedAt).toBeNull();
      expect(ownerBody.posts.map((p) => p.id)).toEqual([seeded.postId]);
      expect(ownerBody.tickets.map((t) => t.id).sort()).toEqual(
        [seeded.ticketAId, seeded.ticketBId].sort(),
      );
      expect(ownerBody.tasks.map((t) => t.taskId).sort()).toEqual(
        [hydrateOpenTaskId, secretTaskId].sort(),
      );
      expect(ownerBody.hiddenTaskCount).toBe(0);
      expect(ownerBody.pendingRequesterCount).toBe(1);
      expect(ownerBody.notifiedCount).toBe(0);

      // Restricted viewer sees ONLY hydrateOpenTaskId (hiddenTaskCount === 1) and ONLY Team A's ticket!
      const memberDetail = await call(
        app,
        env,
        limitedMember,
        "GET",
        `/releases/${releaseId}`,
      );
      expect(memberDetail.status).toBe(200);
      const memberBody = memberDetail.body as typeof ownerBody;
      expect(memberBody.tasks.map((t) => t.taskId)).toEqual([
        hydrateOpenTaskId,
      ]);
      expect(memberBody.release.taskIds).toEqual([hydrateOpenTaskId]);
      expect(memberBody.hiddenTaskCount).toBe(1);
      expect(memberBody.tickets.map((t) => t.id)).toEqual([seeded.ticketAId]);

      // List endpoint includes summary counts and per-item counts.
      const listRes = await call(
        app,
        env,
        env.owner,
        "GET",
        `/releases?version=${encodeURIComponent(ver)}`,
      );
      expect(listRes.status).toBe(200);
      const listBody = listRes.body as {
        items: {
          postCount: number;
          ticketCount: number;
          taskCount: number;
          notifiedCount: number;
        }[];
        summary: { total: number; draft: number; shipped: number };
      };
      expect(listBody.items[0]).toMatchObject({
        postCount: 1,
        ticketCount: 2,
        taskCount: 2,
        notifiedCount: 0,
      });
      expect(listBody.summary.draft).toBeGreaterThanOrEqual(1);

      // List endpoint scopes taskIds, ticketIds, and counts for restricted members too.
      const memberListRes = await call(
        app,
        env,
        limitedMember,
        "GET",
        `/releases?version=${encodeURIComponent(ver)}`,
      );
      expect(memberListRes.status).toBe(200);
      const memberListBody = memberListRes.body as {
        items: {
          taskIds: string[];
          ticketIds: string[];
          postCount: number;
          ticketCount: number;
          taskCount: number;
        }[];
      };
      expect(memberListBody.items[0]).toMatchObject({
        taskIds: [hydrateOpenTaskId],
        ticketIds: [seeded.ticketAId],
        postCount: 1,
        ticketCount: 1,
        taskCount: 1,
      });

      // Workspace B cannot read Workspace A's release (404).
      const foreignRes = await app.request(
        `/quills/${env.b}/releases/${releaseId}`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(foreignRes.status).toBe(404);
    });
  },
);
