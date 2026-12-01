import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import * as kaneo from "../../database/schema";
import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { boards, postTags } from "../../database/quills/schema/boards";
import { changelogCategories } from "../../database/quills/schema/changelog-categories";
import { events } from "../../database/quills/schema/events";
import { boardProjects } from "../../database/quills/schema/platform-links";
import { posts, postTagAssignments } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import {
  contractApp,
  contractEnv,
  contractSession,
  startContract,
  stopContract,
} from "../framework/contract";
import quillsRouter from "../index";
import publicRouter from "../public";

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
vi.mock("../../utils/get-user-session", () => ({
  getUserSession: (headers: Headers) => contractSession(headers),
}));

const url = process.env.QUILLS_TEST_DATABASE_URL;
const app = contractApp(quillsRouter, publicRouter);

describe.skipIf(!url)(
  "PR-2 CI changelog idempotency, atomic post tags, and verified release validation (real PostgreSQL)",
  () => {
    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 5 });
      await startContract(pool, url!);
    }, 120_000);

    afterAll(async () => {
      await stopContract();
    });

    it("enforces POST /changelog idempotency across teammates/headers, rejects bad Idempotency-Key with 400, filters GET /changelog by categoryIds, and supports atomic PATCH linked posts", async () => {
      const env = contractEnv();
      const seeded = await env.scoped(env.a, async (db, actor) => {
        const [board] = await db
          .insert(boards)
          .values({ name: "CI Board", slug: env.id("ci-board") })
          .returning({ id: boards.id });
        const [open] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [p1, p2] = await db
          .insert(posts)
          .values([
            {
              boardId: board!.id,
              statusId: open!.id,
              principalId: actor.principalId,
              title: "Post One",
              content: "Body one",
            },
            {
              boardId: board!.id,
              statusId: open!.id,
              principalId: actor.principalId,
              title: "Post Two",
              content: "Body two",
            },
          ])
          .returning({ id: posts.id });
        const [catA, catB] = await db
          .insert(changelogCategories)
          .values([
            { name: env.id("catA"), color: "#2563eb" },
            { name: env.id("catB"), color: "#16a34a" },
          ])
          .returning({ id: changelogCategories.id });
        return { p1: p1!.id, p2: p2!.id, catA: catA!.id, catB: catB!.id };
      });

      const foreign = await env.scoped(env.b, async (db, actor) => {
        const [board] = await db
          .insert(boards)
          .values({ name: "Foreign Board", slug: env.id("for-board") })
          .returning({ id: boards.id });
        const [open] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [pForeign] = await db
          .insert(posts)
          .values({
            boardId: board!.id,
            statusId: open!.id,
            principalId: actor.principalId,
            title: "Foreign Post",
            content: "Secret",
          })
          .returning({ id: posts.id });
        const [catForeign] = await db
          .insert(changelogCategories)
          .values({ name: env.id("catForeign"), color: "#dc2626" })
          .returning({ id: changelogCategories.id });
        return { pForeign: pForeign!.id, catForeign: catForeign!.id };
      });

      const headers = (user: string, extra?: Record<string, string>) => ({
        "x-test-user": user,
        "content-type": "application/json",
        ...extra,
      });

      // Invalid / whitespace Idempotency-Key header returns 400 (never silently dropped).
      const emptyKeyRes = await app.request(`/quills/${env.a}/changelog`, {
        method: "POST",
        headers: headers(env.owner, { "idempotency-key": "   " }),
        body: JSON.stringify({
          title: "Bad Header",
          content: "Body",
          publishState: { type: "draft" },
        }),
      });
      expect(emptyKeyRes.status).toBe(400);

      const shortKeyRes = await app.request(`/quills/${env.a}/changelog`, {
        method: "POST",
        headers: headers(env.owner, { "idempotency-key": "short" }),
        body: JSON.stringify({
          title: "Short Header",
          content: "Body",
          publishState: { type: "draft" },
        }),
      });
      expect(shortKeyRes.status).toBe(400);

      // Valid Idempotency-Key header creates entry once.
      const idemKey = `ci-release-${env.id("k")}`;
      const payload = {
        title: "CI Release v4.0",
        content: "Automated changelog",
        publishState: { type: "published" as const },
        notify: false,
        linkedPostIds: [seeded.p1],
        categoryIds: [seeded.catA],
      };
      const firstRes = await app.request(`/quills/${env.a}/changelog`, {
        method: "POST",
        headers: headers(env.owner, { "idempotency-key": idemKey }),
        body: JSON.stringify(payload),
      });
      expect(firstRes.status).toBe(200);
      const firstBody = (await firstRes.json()) as {
        id: string;
        publishedNow: boolean;
        replayed?: boolean;
      };
      expect(firstBody.publishedNow).toBe(true);
      expect(firstBody.replayed).toBeUndefined();

      // Replay with body.idempotencyKey returns original ID, replayed: true, and writes ZERO duplicate events.
      const replayRes = await app.request(`/quills/${env.a}/changelog`, {
        method: "POST",
        headers: headers(env.owner),
        body: JSON.stringify({ ...payload, idempotencyKey: idemKey }),
      });
      expect(replayRes.status).toBe(200);
      const replayBody = (await replayRes.json()) as {
        id: string;
        publishedNow: boolean;
        replayed?: boolean;
      };
      expect(replayBody.id).toBe(firstBody.id);
      expect(replayBody.publishedNow).toBe(false);
      expect(replayBody.replayed).toBe(true);

      await withQuillsSystemWorkspace(env.a, async (tx) => {
        const evts = await tx
          .select({ id: events.id })
          .from(events)
          .where(eq(events.entityId, firstBody.id));
        expect(evts).toHaveLength(1);
      });

      // Same key with mismatched payload returns 409.
      const conflictRes = await app.request(`/quills/${env.a}/changelog`, {
        method: "POST",
        headers: headers(env.owner, { "idempotency-key": idemKey }),
        body: JSON.stringify({ ...payload, title: "Different Title" }),
      });
      expect(conflictRes.status).toBe(409);

      // GET /changelog?categoryIds filters properly and isolates foreign category.
      const matchRes = await app.request(
        `/quills/${env.a}/changelog?categoryIds=${encodeURIComponent(seeded.catA)}`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(matchRes.status).toBe(200);
      const matchData = (await matchRes.json()) as {
        entries: { id: string }[];
      };
      expect(matchData.entries.map((e) => e.id)).toContain(firstBody.id);

      const missRes = await app.request(
        `/quills/${env.a}/changelog?categoryIds=${encodeURIComponent(seeded.catB)}`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(missRes.status).toBe(200);
      const missData = (await missRes.json()) as { entries: { id: string }[] };
      expect(missData.entries.map((e) => e.id)).not.toContain(firstBody.id);

      const foreignCatRes = await app.request(
        `/quills/${env.a}/changelog?categoryIds=${encodeURIComponent(foreign.catForeign)}`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(foreignCatRes.status).toBe(200);
      expect(
        ((await foreignCatRes.json()) as { entries: unknown[] }).entries,
      ).toEqual([]);

      // PATCH /changelog atomic addLinkedPostIds & removeLinkedPostIds + validation guards.
      const addRes = await app.request(
        `/quills/${env.a}/changelog/${firstBody.id}`,
        {
          method: "PATCH",
          headers: headers(env.owner),
          body: JSON.stringify({ addLinkedPostIds: [seeded.p2] }),
        },
      );
      expect(addRes.status).toBe(200);
      const addedData = (await addRes.json()) as {
        linkedPosts: { id: string }[];
      };
      expect(addedData.linkedPosts.map((p) => p.id).sort()).toEqual(
        [seeded.p1, seeded.p2].sort(),
      );

      const removeRes = await app.request(
        `/quills/${env.a}/changelog/${firstBody.id}`,
        {
          method: "PATCH",
          headers: headers(env.owner),
          body: JSON.stringify({ removeLinkedPostIds: [seeded.p1] }),
        },
      );
      expect(removeRes.status).toBe(200);
      const removedData = (await removeRes.json()) as {
        linkedPosts: { id: string }[];
      };
      expect(removedData.linkedPosts.map((p) => p.id)).toEqual([seeded.p2]);

      const foreignPatchRes = await app.request(
        `/quills/${env.a}/changelog/${firstBody.id}`,
        {
          method: "PATCH",
          headers: headers(env.owner),
          body: JSON.stringify({ addLinkedPostIds: [foreign.pForeign] }),
        },
      );
      expect(foreignPatchRes.status).toBe(404);

      const overlapRes = await app.request(
        `/quills/${env.a}/changelog/${firstBody.id}`,
        {
          method: "PATCH",
          headers: headers(env.owner),
          body: JSON.stringify({
            addLinkedPostIds: [seeded.p1],
            removeLinkedPostIds: [seeded.p1],
          }),
        },
      );
      expect(overlapRes.status).toBe(400);
    });

    it("atomically adds/removes post tags via PATCH /posts/{postId}/tags preserving soft-deleted tag history", async () => {
      const env = contractEnv();
      const seeded = await env.scoped(env.a, async (db, actor) => {
        const [board] = await db
          .insert(boards)
          .values({ name: "Tag Board", slug: env.id("tag-board") })
          .returning({ id: boards.id });
        const [open] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [post] = await db
          .insert(posts)
          .values({
            boardId: board!.id,
            statusId: open!.id,
            principalId: actor.principalId,
            title: "Tagged Post",
            content: "Details",
          })
          .returning({ id: posts.id });
        const [t1, t2, tDeleted] = await db
          .insert(postTags)
          .values([
            { name: env.id("tag1"), color: "#2563eb" },
            { name: env.id("tag2"), color: "#16a34a" },
            {
              name: env.id("tagDel"),
              color: "#6b7280",
              deletedAt: new Date(),
            },
          ])
          .returning({ id: postTags.id });
        await db.insert(postTagAssignments).values([
          { postId: post!.id, tagId: t1!.id },
          { postId: post!.id, tagId: tDeleted!.id },
        ]);
        return {
          postId: post!.id,
          t1: t1!.id,
          t2: t2!.id,
          tDeleted: tDeleted!.id,
        };
      });
      const [foreignTag] = await env.scoped(env.b, (db) =>
        db
          .insert(postTags)
          .values({
            name: env.id("fTag"),
            color: "#dc2626",
          })
          .returning({ id: postTags.id }),
      );

      const res = await app.request(
        `/quills/${env.a}/posts/${seeded.postId}/tags`,
        {
          method: "PATCH",
          headers: {
            "x-test-user": env.owner,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            addTagIds: [seeded.t2],
            removeTagIds: [seeded.t1],
          }),
        },
      );
      expect(res.status).toBe(200);
      const updated = (await res.json()) as { tags: { id: string }[] };
      expect(updated.tags.map((t) => t.id)).toEqual([seeded.t2]);

      // Soft-deleted tag assignment row was preserved intact!
      await withQuillsSystemWorkspace(env.a, async (tx) => {
        const rows = await tx
          .select({ tagId: postTagAssignments.tagId })
          .from(postTagAssignments)
          .where(
            and(
              eq(postTagAssignments.postId, seeded.postId),
              eq(postTagAssignments.tagId, seeded.tDeleted),
            ),
          );
        expect(rows).toHaveLength(1);
      });

      // Foreign tag returns 404.
      const foreignRes = await app.request(
        `/quills/${env.a}/posts/${seeded.postId}/tags`,
        {
          method: "PATCH",
          headers: {
            "x-test-user": env.owner,
            "content-type": "application/json",
          },
          body: JSON.stringify({ addTagIds: [foreignTag!.id] }),
        },
      );
      expect(foreignRes.status).toBe(404);
    });

    it("validates taskIds, customer-facing postIds, externalUrl scheme, and filters GET /releases by status/version", async () => {
      const env = contractEnv();
      const rootDb = drizzle(pool, { schema: kaneo });
      const foreignProj = `proj-foreign-rel-${Date.now()}`;
      const foreignTask = `task-foreign-rel-${Date.now()}`;
      const localProj = `proj-local-rel-${Date.now()}`;
      await rootDb.insert(kaneo.projectTable).values([
        {
          id: foreignProj,
          workspaceId: env.b,
          name: "Foreign Proj",
          slug: `fp-${Date.now()}`,
          createdAt: new Date(),
        },
        {
          id: localProj,
          workspaceId: env.a,
          name: "Local Proj",
          slug: `lp-${Date.now()}`,
          createdAt: new Date(),
        },
      ]);
      await rootDb.insert(kaneo.taskTable).values({
        id: foreignTask,
        projectId: foreignProj,
        number: 1,
        title: "Foreign task",
        status: "done",
        priority: "low",
        createdAt: new Date(),
      });

      const { internalPostId } = await env.scoped(env.a, async (db, actor) => {
        const [internalBoard] = await db
          .insert(boards)
          .values({ name: "Proj Board", slug: env.id("pb") })
          .returning({ id: boards.id });
        await db
          .insert(boardProjects)
          .values({ boardId: internalBoard!.id, projectId: localProj });
        const [open] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [internalPost] = await db
          .insert(posts)
          .values({
            boardId: internalBoard!.id,
            statusId: open!.id,
            principalId: actor.principalId,
            title: "Project-linked internal post",
            content: "Not customer facing",
          })
          .returning({ id: posts.id });
        return { internalPostId: internalPost!.id };
      });

      const postVerify = (body: object) =>
        app.request(`/quills/${env.a}/releases/verify`, {
          method: "POST",
          headers: {
            "x-test-user": env.owner,
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        });

      // Foreign taskId rejected with 404.
      expect(
        (
          await postVerify({
            version: `v9.0.1-${env.id("r")}`,
            taskIds: [foreignTask],
          })
        ).status,
      ).toBe(404);

      // Project-linked board post rejected with 404.
      expect(
        (
          await postVerify({
            version: `v9.0.2-${env.id("r")}`,
            postIds: [internalPostId],
          })
        ).status,
      ).toBe(404);

      // Non-http(s) externalUrl rejected with 400.
      expect(
        (
          await postVerify({
            version: `v9.0.3-${env.id("r")}`,
            externalUrl: "javascript:alert(1)",
          })
        ).status,
      ).toBe(400);

      // Valid verify with custom Markdown content + GET /releases filter by status & version.
      const ver = `v9.1.0-${env.id("r")}`;
      const okRes = await postVerify({
        version: ver,
        title: "Custom Notes Release",
        content: "## What changed\n- Custom CI release notes",
        externalUrl: "https://github.com/acme/app/releases/tag/v9.1.0",
      });
      expect(okRes.status).toBe(200);

      const listRes = await app.request(
        `/quills/${env.a}/releases?status=draft&version=${encodeURIComponent(ver)}`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(listRes.status).toBe(200);
      const listBody = (await listRes.json()) as {
        items: { version: string; status: string }[];
      };
      expect(listBody.items).toHaveLength(1);
      expect(listBody.items[0]!.version).toBe(ver);
      expect(listBody.items[0]!.status).toBe("draft");
    });
  },
);
