import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { PostId, PrincipalId } from "@kaneo/ids";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import { posts, postVotes } from "../../database/quills/schema/posts";
import * as kaneo from "../../database/schema";
import quillsRouter from "../index";
import publicRouter from "../public";
import {
  contractApp,
  contractEnv,
  contractSession,
  startContract,
  stopContract,
} from "../framework/contract";
import { customerPost, enablePortal } from "./customer-seed.fixture";

// Real-PostgreSQL integration tests for widget evolution API contracts:
// - 🔥 changelog reaction persisted under migration 0083_changelog_fire_reaction.sql
// - featuredImageUrl validation/clearing + widgetAnnouncementStyle in unread payload
// - linked post voter avatar stacks: privacy filtering + per-post fairness
// - widget changelog subscription: anonymous 403 -> verified contactEmail 200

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
vi.mock("../../ws", () => ({ broadcastToUserAndWait: vi.fn(async () => {}) }));

const url = process.env.QUILLS_TEST_DATABASE_URL;
const app = contractApp(quillsRouter, publicRouter);
let client = 0;

async function call(
  method: string,
  path: string,
  options: {
    user?: string;
    bearer?: string;
    body?: unknown;
    teammate?: boolean;
    workspace?: string;
  } = {},
) {
  const env = contractEnv();
  const base = options.teammate ? "/quills" : "/quills-public";
  const res = await app.request(
    `${base}/${options.workspace ?? env.a}${path}`,
    {
      method,
      headers: {
        "x-test-user": options.user ?? "",
        "x-kaneo-client-ip": `203.0.113.${++client % 250}`,
        ...(options.bearer && { authorization: `Bearer ${options.bearer}` }),
        ...(options.body !== undefined && {
          "content-type": "application/json",
        }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    },
  );
  return { status: res.status, body: await res.json().catch(() => null) };
}

describe.skipIf(!url)("Albus widget evolution changelog contracts", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 6 });
    await startContract(pool, url!);
    const env = contractEnv();
    await enablePortal(env, env.a);
    await enablePortal(env, env.b);
  }, 120000);
  afterAll(async () => {
    await stopContract();
  });

  it("persists 🔥 reactions under migration 0083 and validates cover image URLs + announcement style", async () => {
    const env = contractEnv();
    const visitor = await env.widgetVisitor(env.a);

    // Reject javascript: cover image URLs.
    const bad = await call("POST", "/changelog", {
      user: env.owner,
      teammate: true,
      body: {
        title: "Bad Cover",
        content: "Body text",
        featuredImageUrl: "javascript:alert(1)",
      },
    });
    expect(bad.status).toBe(400);

    // Create published entry with valid HTTPS cover image URL.
    const created = await call("POST", "/changelog", {
      user: env.owner,
      teammate: true,
      body: {
        title: "Visual Release Card",
        content: "Now with **hero imagery** and reactions.",
        featuredImageUrl: "https://cdn.example.com/release-hero.png",
        publishState: { type: "published" },
      },
    });
    expect(created.status).toBe(200);
    const entryId = created.body.id as string;
    expect(created.body.featuredImageUrl).toBe(
      "https://cdn.example.com/release-hero.png",
    );

    // 🔥 reaction persists and toggles cleanly; unsupported emoji is rejected.
    const fire = await call("PUT", `/widget/changelog/${entryId}/reactions`, {
      bearer: visitor.token,
      body: { emoji: "🔥", reacted: true },
    });
    expect(fire.status).toBe(200);
    expect(fire.body).toMatchObject({
      changed: true,
      reactions: [{ emoji: "🔥", count: 1, reacted: true }],
    });
    expect(
      (
        await call("PUT", `/widget/changelog/${entryId}/reactions`, {
          bearer: visitor.token,
          body: { emoji: "🤖", reacted: true },
        })
      ).status,
    ).toBe(400);

    // Unread endpoint returns cover image, plain-text excerpt, and announcementStyle.
    const unreadCard = await call("GET", "/widget/changelog/unread", {
      bearer: visitor.token,
    });
    expect(unreadCard.status).toBe(200);
    expect(unreadCard.body).toMatchObject({
      announcementStyle: "card",
      announce: {
        id: entryId,
        title: "Visual Release Card",
        excerpt: "Now with hero imagery and reactions.",
        featuredImageUrl: "https://cdn.example.com/release-hero.png",
      },
    });

    // Updating widgetAnnouncementStyle persists and updates unread response.
    const styleUpdate = await call("PATCH", "/changelog/settings", {
      user: env.owner,
      teammate: true,
      body: { widgetAnnouncementStyle: "whisper" },
    });
    expect(styleUpdate.status).toBe(200);
    expect(styleUpdate.body).toMatchObject({
      widgetAnnouncementStyle: "whisper",
    });
    expect(
      (await call("GET", "/widget/changelog/unread", { bearer: visitor.token }))
        .body.announcementStyle,
    ).toBe("whisper");

    // Clearing cover image with null persists.
    const cleared = await call("PATCH", `/changelog/${entryId}`, {
      user: env.owner,
      teammate: true,
      body: { featuredImageUrl: null },
    });
    expect(cleared.status).toBe(200);
    expect(cleared.body.featuredImageUrl).toBeNull();

    // Reset style back to default for later tests.
    await call("PATCH", "/changelog/settings", {
      user: env.owner,
      teammate: true,
      body: { widgetAnnouncementStyle: "card" },
    });
  });

  it("returns only live, non-test, non-blocked, non-merged voters on visible-vote boards without post starvation", async () => {
    const env = contractEnv();
    const visiblePost = await customerPost(env, env.a);
    const hiddenPost = await customerPost(env, env.a);
    const liveA = (await env.portalCustomer(env.a, env.customerA))
      .principalId as PrincipalId;
    const liveB = (await env.portalCustomer(env.a, env.customerB))
      .principalId as PrincipalId;

    const entryId = await env.scoped(env.a, async (db) => {
      const makeCustomer = async (label: string) => {
        const tag = env.id(label);
        const [u] = await db
          .insert(customer)
          .values({ name: tag, email: `${tag}@example.test`, externalId: tag })
          .returning({ id: customer.id });
        return u!.id;
      };
      const [blocked] = await db
        .insert(principal)
        .values({
          type: "user",
          role: "user",
          userId: await makeCustomer("blk"),
          displayName: "Blocked User",
          blockedAt: new Date(),
          createdAt: new Date(),
        })
        .returning({ id: principal.id });
      const [merged] = await db
        .insert(principal)
        .values({
          type: "user",
          role: "user",
          userId: await makeCustomer("mrg"),
          displayName: "Merged User",
          mergedIntoPrincipalId: liveA,
          createdAt: new Date(),
        })
        .returning({ id: principal.id });
      const [testUser] = await db
        .insert(principal)
        .values({
          type: "user",
          role: "user",
          userId: await makeCustomer("tst"),
          displayName: "Test User",
          testOwnerPrincipalId: liveA,
          createdAt: new Date(),
        })
        .returning({ id: principal.id });
      const [anon] = await db
        .insert(principal)
        .values({
          type: "anonymous",
          role: "user",
          displayName: "Anon Voter",
          createdAt: new Date(),
        })
        .returning({ id: principal.id });

      await db.insert(postVotes).values([
        { postId: visiblePost.postId, principalId: liveA },
        { postId: visiblePost.postId, principalId: liveB },
        { postId: visiblePost.postId, principalId: blocked!.id },
        { postId: visiblePost.postId, principalId: merged!.id },
        { postId: visiblePost.postId, principalId: testUser!.id },
        { postId: visiblePost.postId, principalId: anon!.id },
        { postId: hiddenPost.postId, principalId: liveA },
      ]);

      // Hide vote counts on hiddenPost's board.
      const [hiddenRow] = await db
        .select({ boardId: posts.boardId })
        .from(posts)
        .where(eq(posts.id, hiddenPost.postId as PostId));
      await db
        .update(boards)
        .set({
          settings: sql`coalesce(${boards.settings}, '{}'::jsonb) || '{"voteDisplay":"hidden"}'::jsonb`,
        })
        .where(eq(boards.id, hiddenRow!.boardId));

      const [entry] = await db
        .insert(changelogEntries)
        .values({
          title: env.id("linked"),
          content: "Shipped features",
          publishedAt: sql`now()`,
        })
        .returning({ id: changelogEntries.id });
      await db.insert(changelogEntryPosts).values([
        { changelogEntryId: entry!.id, postId: visiblePost.postId as PostId },
        { changelogEntryId: entry!.id, postId: hiddenPost.postId as PostId },
      ]);
      return entry!.id;
    });

    const res = await call("GET", `/portal/changelog/${entryId}`, {
      user: env.customerA,
    });
    expect(res.status).toBe(200);
    const linked = res.body.linkedPosts as Array<{
      id: string;
      voters?: Array<{ name: string; avatarUrl: string | null }>;
    }>;
    const vis = linked.find((p) => p.id === visiblePost.postId);
    const hid = linked.find((p) => p.id === hiddenPost.postId);
    expect(vis).toBeDefined();
    expect(vis!.voters).toHaveLength(2);
    const names = vis!.voters!.map((v) => v.name);
    expect(names).not.toContain("Blocked User");
    expect(names).not.toContain("Merged User");
    expect(names).not.toContain("Test User");
    expect(names).not.toContain("Anon Voter");
    expect(hid).toBeDefined();
    expect(hid!.voters).toBeUndefined();
  });

  it("gates widget changelog subscription behind verified contactEmail for anonymous visitors", async () => {
    const env = contractEnv();
    // Ensure widget is enabled in workspace A, then mint a real anonymous widget session.
    await env.widgetVisitor(env.a);
    const anonRes = await call("POST", "/widget/anonymous-session");
    expect(anonRes.status).toBe(200);
    const visitor = {
      token: anonRes.body.sessionToken as string,
      principalId: anonRes.body.principalId as PrincipalId,
    };

    // Unverified anonymous visitor sees subscribed:false on GET and gets 403 on PUT.
    const anonGet = await call("GET", "/widget/changelog/subscription", {
      bearer: visitor.token,
    });
    expect(anonGet.status).toBe(200);
    expect(anonGet.body).toEqual({ subscribed: false });
    expect(
      (
        await call("PUT", "/widget/changelog/subscription", {
          bearer: visitor.token,
        })
      ).status,
    ).toBe(403);

    // Synthetic @anon.quills.io contactEmail is still rejected with 403.
    await env.scoped(env.a, (db) =>
      db
        .update(principal)
        .set({ contactEmail: "ghost@anon.quills.io" })
        .where(eq(principal.id, visitor.principalId)),
    );
    expect(
      (
        await call("PUT", "/widget/changelog/subscription", {
          bearer: visitor.token,
        })
      ).status,
    ).toBe(403);

    // Once contactEmail is verified to a real address, subscribe/unsubscribe succeeds.
    await env.scoped(env.a, (db) =>
      db
        .update(principal)
        .set({ contactEmail: "verified-visitor@example.com" })
        .where(eq(principal.id, visitor.principalId)),
    );
    const sub = await call("PUT", "/widget/changelog/subscription", {
      bearer: visitor.token,
    });
    expect(sub.status).toBe(200);
    expect(sub.body).toEqual({ subscribed: true });
    expect(
      (
        await call("GET", "/widget/changelog/subscription", {
          bearer: visitor.token,
        })
      ).body,
    ).toEqual({ subscribed: true });
    const unsub = await call("DELETE", "/widget/changelog/subscription", {
      bearer: visitor.token,
    });
    expect(unsub.status).toBe(200);
    expect(unsub.body).toEqual({ changed: true });
    expect(
      (
        await call("GET", "/widget/changelog/subscription", {
          bearer: visitor.token,
        })
      ).body,
    ).toEqual({ subscribed: false });

    // On a private portal, anonymous visitor with contactEmail is still refused.
    await env.scoped(env.a, (db) =>
      db.update(settings).set({
        portalConfig: JSON.stringify({
          enabled: true,
          access: { visibility: "private" },
        }),
      }),
    );
    const priv = await call("PUT", "/widget/changelog/subscription", {
      bearer: visitor.token,
    });
    expect([401, 403]).toContain(priv.status);
    // Restore public portal config for clean workspace state.
    await enablePortal(env, env.a);
  });
});
