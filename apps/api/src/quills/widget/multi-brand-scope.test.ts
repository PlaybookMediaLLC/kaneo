import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { changelogEntries } from "../../database/quills/schema/changelog";
import {
  changelogCategories,
  changelogEntryCategories,
} from "../../database/quills/schema/changelog-categories";
import { inAppNotifications } from "../../database/quills/schema/notifications";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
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
import { enableWidget, signIdentity } from "./seed.fixture";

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
const exp = () => Math.floor(Date.now() / 1000) + 300;

async function call(
  method: string,
  path: string,
  options: { bearer?: string; body?: unknown; workspace?: string } = {},
) {
  const res = await app.request(
    `/quills-public/${options.workspace ?? contractEnv().a}${path}`,
    {
      method,
      headers: {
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

describe.skipIf(!url)("Quills multi-brand widget & portal scoping", () => {
  let secret: string;
  let bearer: string;
  let visitorPrincipalId: string;
  let boardAId: string;
  let boardBId: string;
  let catAId: string;
  let catBId: string;
  let catCommaId: string;
  let notifAId: string;
  let notifBId: string;

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
    const env = contractEnv();
    secret = await enableWidget(env, env.a);

    // Identify a visitor FIRST so subsequent changelog entries are published AFTER principal.createdAt.
    const token = signIdentity(
      {
        sub: "multibrand-visitor",
        email: "multibrand@example.com",
        name: "Multi Brand",
        exp: exp(),
      },
      secret,
    );
    const idRes = await call("POST", "/widget/identify", {
      body: { ssoToken: token },
    });
    expect(idRes.status).toBe(200);
    bearer = idRes.body.sessionToken;

    await new Promise((r) => setTimeout(r, 30));

    await env.scoped(env.a, async (db) => {
      const people = await db
        .select({
          id: principal.id,
          userId: principal.userId,
          kaneoUserId: principal.kaneoUserId,
          displayName: principal.displayName,
        })
        .from(principal);
      const actor = people.find((p) => p.kaneoUserId !== null) ?? people[0]!;
      const visitor = people.find((p) => p.displayName === "Multi Brand")!;
      visitorPrincipalId = visitor.id;

      const [status] = await db
        .insert(postStatuses)
        .values({
          name: "Open",
          slug: "open-mb",
          category: "active",
          color: "#6b7280",
          position: 0,
        })
        .returning({ id: postStatuses.id });

      const [boardA] = await db
        .insert(boards)
        .values({ name: "Brand A Board", slug: "brand-a-board" })
        .returning({ id: boards.id });
      const [boardB] = await db
        .insert(boards)
        .values({ name: "Brand B Board", slug: "brand-b-board" })
        .returning({ id: boards.id });
      boardAId = boardA!.id;
      boardBId = boardB!.id;

      const [postA] = await db
        .insert(posts)
        .values({
          boardId: boardA!.id,
          statusId: status!.id,
          principalId: visitor.id,
          title: "Invoice export improvements",
          content: "Brand A export details",
          moderationState: "published",
        })
        .returning({ id: posts.id });
      const [postB] = await db
        .insert(posts)
        .values({
          boardId: boardB!.id,
          statusId: status!.id,
          principalId: visitor.id,
          title: "Invoice export for Brand B",
          content: "Brand B export details",
          moderationState: "published",
        })
        .returning({ id: posts.id });

      const [nA] = await db
        .insert(inAppNotifications)
        .values({
          principalId: visitor.id,
          type: "comment_created",
          title: "Reply on A",
          body: "Brand A reply",
          postId: postA!.id,
        })
        .returning({ id: inAppNotifications.id });
      const [nB] = await db
        .insert(inAppNotifications)
        .values({
          principalId: visitor.id,
          type: "comment_created",
          title: "Reply on B",
          body: "Brand B reply",
          postId: postB!.id,
        })
        .returning({ id: inAppNotifications.id });
      notifAId = nA!.id;
      notifBId = nB!.id;

      const [cA] = await db
        .insert(changelogCategories)
        .values({ name: "Eigenn", color: "#111111", position: 1 })
        .returning({ id: changelogCategories.id });
      const [cB] = await db
        .insert(changelogCategories)
        .values({ name: "Conduitt", color: "#222222", position: 2 })
        .returning({ id: changelogCategories.id });
      const [cComma] = await db
        .insert(changelogCategories)
        .values({ name: "Billing, Tax", color: "#333333", position: 3 })
        .returning({ id: changelogCategories.id });
      catAId = cA!.id;
      catBId = cB!.id;
      catCommaId = cComma!.id;

      const now = new Date(Date.now() - 10);
      const [eA] = await db
        .insert(changelogEntries)
        .values({
          principalId: actor!.id,
          title: "Eigenn Release 1",
          content: "Eigenn details",
          publishedAt: now,
        })
        .returning({ id: changelogEntries.id });
      const [eB] = await db
        .insert(changelogEntries)
        .values({
          principalId: actor!.id,
          title: "Conduitt Release 1",
          content: "Conduitt details",
          publishedAt: now,
        })
        .returning({ id: changelogEntries.id });
      const [eComma] = await db
        .insert(changelogEntries)
        .values({
          principalId: actor!.id,
          title: "Billing Tax Update",
          content: "Comma category entry",
          publishedAt: now,
        })
        .returning({ id: changelogEntries.id });

      await db.insert(changelogEntryCategories).values([
        { changelogEntryId: eA!.id, categoryId: cA!.id },
        { changelogEntryId: eB!.id, categoryId: cB!.id },
        { changelogEntryId: eComma!.id, categoryId: cComma!.id },
      ]);
    });
  }, 120000);

  afterAll(() => stopContract());

  it("isolates Brand A vs Brand B changelog_scope_reads, handles comma names & TypeIDs, and validates limits", async () => {
    // 1. Comma-containing single category name matches cleanly.
    const commaRes = await call(
      "GET",
      `/widget/changelog?categories=${encodeURIComponent("Billing, Tax")}`,
      { bearer },
    );
    expect(commaRes.status).toBe(200);
    expect(
      commaRes.body.entries.map((e: { title: string }) => e.title),
    ).toEqual(["Billing Tax Update"]);

    // 2. TypeID matches native PostgreSQL uuid column without SQL error.
    const typeIdRes = await call(
      "GET",
      `/widget/changelog?categories=${encodeURIComponent(catAId)}`,
      { bearer },
    );
    expect(typeIdRes.status).toBe(200);
    expect(
      typeIdRes.body.entries.map((e: { title: string }) => e.title),
    ).toEqual(["Eigenn Release 1"]);

    // 3. Repeated categories parameter unions Brand A + comma category.
    const repeatedRes = await call(
      "GET",
      `/widget/changelog?categories=Eigenn&categories=${encodeURIComponent("Billing, Tax")}`,
      { bearer },
    );
    expect(repeatedRes.status).toBe(200);
    expect(
      repeatedRes.body.entries.map((e: { title: string }) => e.title).sort(),
    ).toEqual(["Billing Tax Update", "Eigenn Release 1"]);

    // 4. 21 items or >100-char category rejected with 400.
    const twentyOne = Array.from(
      { length: 21 },
      (_, i) => `categories=c${i}`,
    ).join("&");
    expect(
      (await call("GET", `/widget/changelog?${twentyOne}`, { bearer })).status,
    ).toBe(400);
    expect(
      (
        await call("GET", `/widget/changelog?categories=${"x".repeat(101)}`, {
          bearer,
        })
      ).status,
    ).toBe(400);

    // 5. Unknown category fails closed (empty list, 0 unread, null announce).
    const missList = await call(
      "GET",
      "/widget/changelog?categories=NonExistent",
      {
        bearer,
      },
    );
    expect(missList.status).toBe(200);
    expect(missList.body.entries).toEqual([]);
    const missUnread = await call(
      "GET",
      "/widget/changelog/unread?categories=NonExistent",
      { bearer },
    );
    expect(missUnread.status).toBe(200);
    expect(missUnread.body).toEqual({
      count: 0,
      announce: null,
      autoOpen: false,
      announcementStyle: "card",
    });

    // 6. Per-brand independent read & announced watermarks:
    // Both Brand A (Eigenn) and Brand B (Conduitt) initially have count=1 and non-null announce.
    const unreadABefore = await call(
      "GET",
      "/widget/changelog/unread?categories=Eigenn",
      { bearer },
    );
    const unreadBBefore = await call(
      "GET",
      `/widget/changelog/unread?categoryIds=${encodeURIComponent(catBId)}`,
      { bearer },
    );
    expect(unreadABefore.body.count).toBe(1);
    expect(unreadABefore.body.announce?.title).toBe("Eigenn Release 1");
    expect(unreadBBefore.body.count).toBe(1);
    expect(unreadBBefore.body.announce?.title).toBe("Conduitt Release 1");

    // Brand A marks announced & read -> Brand A becomes 0/null, Brand B remains 1/Conduitt Release 1!
    expect(
      (
        await call("PUT", "/widget/changelog/announced?categories=Eigenn", {
          bearer,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await call("PUT", "/widget/changelog/read?categories=Eigenn", {
          bearer,
        })
      ).status,
    ).toBe(200);

    const unreadAAfter = await call(
      "GET",
      "/widget/changelog/unread?categories=Eigenn",
      { bearer },
    );
    const unreadBAfter = await call(
      "GET",
      `/widget/changelog/unread?categoryIds=${encodeURIComponent(catBId)}`,
      { bearer },
    );
    expect(unreadAAfter.body.count).toBe(0);
    expect(unreadAAfter.body.announce).toBeNull();
    expect(unreadBAfter.body.count).toBe(1);
    expect(unreadBAfter.body.announce?.title).toBe("Conduitt Release 1");
    expect(catCommaId).toBeTruthy();
    expect(visitorPrincipalId).toBeTruthy();
  });

  it("scopes posts, similar posts, AI draft pre-budget, and widget activity (GET + PUT /read) by boardIds", async () => {
    // Posts scoped to boardA only
    const postsA = await call("GET", `/widget/posts?boardIds=${boardAId}`, {
      bearer,
    });
    expect(postsA.status).toBe(200);
    expect(postsA.body.items.map((p: { title: string }) => p.title)).toEqual([
      "Invoice export improvements",
    ]);

    // Similar posts scoped to boardA only
    const simA = await call(
      "GET",
      `/widget/posts/similar?title=Invoice%20export&boardIds=${boardAId}`,
      { bearer },
    );
    expect(simA.status).toBe(200);
    expect(simA.body.items.map((p: { title: string }) => p.title)).toEqual([
      "Invoice export improvements",
    ]);

    // Unknown boardId in boardIds fails closed for posts, similar, and AI draft (403 before AI/budget check!)
    const fakeBoard = "board_00000000000000000000000000";
    expect(
      (await call("GET", `/widget/posts?boardIds=${fakeBoard}`, { bearer }))
        .body.items,
    ).toEqual([]);
    expect(
      (
        await call(
          "GET",
          `/widget/posts/similar?title=Invoice%20export&boardIds=${fakeBoard}`,
          { bearer },
        )
      ).body.items,
    ).toEqual([]);
    const aiEmpty = await call("POST", "/widget/post-draft/improve", {
      bearer,
      body: {
        title: "Need export",
        details: "Please add CSV",
        boardIds: [fakeBoard],
      },
    });
    expect(aiEmpty.status).toBe(403);

    // Activity scoped to boardA sees only Brand A's notification; reading Brand B's notification with boardIds=boardB preserves Brand A's badge!
    const actA = await call("GET", `/widget/activity?boardIds=${boardAId}`, {
      bearer,
    });
    expect(actA.status).toBe(200);
    expect(actA.body.unreadCount).toBe(1);
    expect(actA.body.items.map((i: { id: string }) => i.id)).toEqual([
      notifAId,
    ]);

    // Trying to read notifB under Brand A's scope returns 404.
    const crossRead = await call(
      "PUT",
      `/widget/activity/${notifBId}/read?boardIds=${boardAId}`,
      { bearer },
    );
    expect(crossRead.status).toBe(404);

    // Reading notifB under Brand B's scope returns unreadCount=0 for Brand B, while Brand A still has unreadCount=1!
    const readB = await call(
      "PUT",
      `/widget/activity/${notifBId}/read?boardIds=${boardBId}`,
      { bearer },
    );
    expect(readB.status).toBe(200);
    expect(readB.body.unreadCount).toBe(0);

    const actAAfter = await call(
      "GET",
      `/widget/activity?boardIds=${boardAId}`,
      {
        bearer,
      },
    );
    expect(actAAfter.body.unreadCount).toBe(1);
  });
});
