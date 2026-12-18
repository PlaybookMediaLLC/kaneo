import { enableWidget, signIdentity } from "../widget/seed.fixture";
import { eq } from "drizzle-orm";
import { posts } from "../../database/quills/schema/posts";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { teams } from "../../database/quills/schema/teams";
import { boards } from "../../database/quills/schema/boards";
import { conversations } from "../../database/quills/schema/conversation";
import { DEFAULT_BOARD_ACCESS } from "../../database/quills/types";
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
import { events } from "../../database/quills/schema/events";
import { settings as workspaceSettings } from "../../database/quills/schema/auth";
import { callerOf, enableMessenger } from "../support/customer/seed.fixture";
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
const app = contractApp(quillsRouter, publicRouter);
const url = process.env.QUILLS_TEST_DATABASE_URL;
const fields = {
  name: "Shots",
  color: "#123456",
  teamId: null,
  brandId: null,
  helpCategoryId: null,
};
const settings = "/settings/products";
async function call(
  path: string,
  body?: object,
  actor?: string,
  method = body ? "POST" : "GET",
  workspace = contractEnv().a,
) {
  const isPublic =
    path.startsWith("/portal/") ||
    path.startsWith("/support/") ||
    path.startsWith("/widget/");
  const user =
    actor ?? (isPublic ? contractEnv().customerA : contractEnv().owner);
  const response = await app.request(
    "/quills" + (isPublic ? "-public" : "") + "/" + workspace + path,
    {
      method,
      headers: {
        ...(user.startsWith("Bearer ")
          ? { authorization: user }
          : user
            ? { "x-test-user": user }
            : {}),
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  return { status: response.status, data: await response.json() };
}
// The packages job has no Postgres service. The Quills database job must run
// these contracts and fail setup if its database was not provisioned.
const databaseTests = describe.runIf(
  Boolean(url) || process.env.REQUIRE_DB_TESTS === "1",
);
databaseTests("Workspace support products", () => {
  beforeAll(async () => {
    if (!url) throw Error("QUILLS_TEST_DATABASE_URL is required");
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url);
    await callerOf(contractEnv(), "portal");
  }, 120000);
  afterAll(() => stopContract(), 120000);
  it("provisions both audiences once, routes, filters and keeps historical work after pause", async () => {
    const env = contractEnv();
    const [team] = await env.scoped(env.a, (db) =>
      db.insert(teams).values({ name: "Shots team" }).returning(),
    );
    const request = { ...fields, teamId: team!.id, slug: "shots" };
    const created = await call(settings, request);
    expect(created).toMatchObject({ status: 200, data: request });
    const product = created.data;
    expect(await call(settings, request)).toMatchObject({ status: 409 });
    const profile = "/portal/products/shots";
    expect(await call(profile, undefined, "")).toEqual({
      status: 200,
      data: {
        name: fields.name,
        color: fields.color,
        slug: "shots",
        publicBoardId: product.publicBoardId,
        memberBoardId: null,
        collection: null,
      },
    });
    expect(await call(profile)).toMatchObject({
      data: { memberBoardId: product.memberBoardId },
    });
    expect(await call(settings, { ...fields, slug: "other" })).toMatchObject({
      status: 200,
    });
    const body = {
      product: "shots",
      content: "I need support",
      idempotencyKey: "customer-request-01",
    };
    const path = "/support/conversations";
    const first = await call(path, body);
    expect(first).toMatchObject({ status: 200 });
    expect(await call(path, body)).toMatchObject({
      status: 200,
      data: { replayed: true },
    });
    expect(await call(path, { ...body, product: "other" })).toMatchObject({
      status: 409,
    });
    expect(await call(path + "?product=other")).toMatchObject({
      data: { items: [] },
    });
    expect(await call(path + "?product=shots")).toMatchObject({
      data: { items: [{ id: expect.any(String) }] },
    });
    const threads = await env.scoped(env.a, (db) =>
      db.select().from(conversations),
    );
    const thread = threads.find((t) => t.productId === product.id);
    expect(thread).toMatchObject({
      assignedTeamId: team!.id,
      subject: body.content,
    });
    expect(await call("/conversations?productId=" + product.id)).toMatchObject({
      status: 200,
      data: { items: [{ productId: product.id, id: thread!.id }] },
    });
    expect(await call("/inbox?productId=unassigned")).toMatchObject({
      status: 200,
      data: { items: [] },
    });
    expect(
      await call(
        settings + "/" + product.id,
        { ...fields, active: false },
        env.owner,
        "PATCH",
      ),
    ).toMatchObject({ status: 200 });
    expect(await call(profile)).toMatchObject({ status: 404 });
    expect(
      await call(path, { ...body, idempotencyKey: "customer-request-02" }),
    ).toMatchObject({ status: 404 });
    expect(await call("/inbox?productId=" + product.id)).toMatchObject({
      data: { items: [{ kind: "conversation" }] },
    });
    expect(await call(path + "/" + thread!.id)).toMatchObject({ status: 200 });
  });
  it("routes linked follow-ups to the current team and blocks new threads while paused", async () => {
    const env = contractEnv();
    const [team] = await env.scoped(env.a, (db) =>
      db.insert(teams).values({ name: "Follow-up team" }).returning(),
    );
    const product = await call(settings, { ...fields, slug: "returns" });
    expect(product.status).toBe(200);
    const path = "/support/conversations";
    const start = await call(path, {
      product: "returns",
      content: "Original request",
      idempotencyKey: "returns-start-0001",
    });
    expect(start.status).toBe(200);
    const id = start.data.conversation.id;
    await env.scoped(env.a, (db) =>
      db
        .update(conversations)
        .set({
          status: "closed",
          resolvedAt: new Date(Date.now() - 60 * 86400000),
        })
        .where(eq(conversations.id, id)),
    );
    const update = (active: boolean) =>
      call(
        settings + "/" + product.data.id,
        { ...fields, teamId: team!.id, active },
        env.owner,
        "PATCH",
      );
    const reply = () =>
      call(path + "/" + id + "/messages", {
        content: "Following up",
        idempotencyKey: "returns-follow-01",
      });
    expect(await update(false)).toMatchObject({ status: 200 });
    expect(await reply()).toMatchObject({ status: 404 });
    expect(await update(true)).toMatchObject({ status: 200 });
    const result = await reply();
    expect(result.status).toBe(200);
    expect(result.data.conversation.id).not.toBe(id);
    expect(await reply()).toMatchObject({
      status: 200,
      data: {
        replayed: true,
        conversation: { id: result.data.conversation.id },
      },
    });
    const rows = await env.scoped(env.a, (db) =>
      db
        .select()
        .from(conversations)
        .where(eq(conversations.productId, product.data.id)),
    );
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id !== id)).toMatchObject({
      assignedTeamId: team!.id,
      status: "open",
    });
  });
  it("adopts only a unique pair with matching audiences and rejects foreign data atomically", async () => {
    const env = contractEnv();
    const [pub, member] = await env.scoped(env.a, (db) =>
      db
        .insert(boards)
        .values([
          { name: "Public", slug: "legacy-public" },
          {
            name: "Members",
            slug: "legacy-members",
            access: { ...DEFAULT_BOARD_ACCESS, view: "authenticated" },
          },
        ])
        .returning(),
    );
    const existingBoards = {
      publicBoardId: pub!.id,
      memberBoardId: member!.id,
    };
    const request = { ...fields, existingBoards, slug: "adopted" };
    expect(
      await call(settings, {
        ...request,
        existingBoards: { ...existingBoards, memberBoardId: pub!.id },
      }),
    ).toMatchObject({ status: 404 });
    expect(
      await call(settings, request, env.outsider, "POST", env.b),
    ).toMatchObject({ status: 404 });
    expect(await call(settings, request)).toMatchObject({
      status: 200,
      data: existingBoards,
    });
    expect(await call(settings, { ...request, slug: "again" })).toMatchObject({
      status: 409,
    });
    expect(await call(settings, { ...fields, slug: "again" })).toMatchObject({
      status: 200,
    });
    expect(
      await call(
        settings,
        { ...fields, slug: "adopted" },
        env.outsider,
        "POST",
        env.b,
      ),
    ).toMatchObject({ status: 200 });
  });
  it("requires Messenger for signed submissions and publishes the first message for automation", async () => {
    const env = contractEnv();
    const secret = await enableWidget(env, env.a);
    expect(
      await call(settings, { ...fields, slug: "relay-app" }),
    ).toMatchObject({ status: 200 });
    const body = {
      ssoToken: signIdentity(
        {
          sub: "relay-user",
          email: "relay@example.test",
          name: "Relay",
          exp: Math.floor(Date.now() / 1000) + 300,
        },
        secret,
      ),
      product: "relay-app",
      kind: "conversation",
      content: "Review this installation",
    };
    await env.scoped(env.a, (db) =>
      db.update(workspaceSettings).set({
        widgetConfig: JSON.stringify({
          enabled: true,
          tabs: { messenger: false },
        }),
      }),
    );
    const ids = () =>
      env.scoped(env.a, (db) =>
        db.select({ id: conversations.id }).from(conversations),
      );
    const before = await ids();
    expect(await call("/widget/submit", body)).toMatchObject({ status: 404 });
    expect(await ids()).toHaveLength(before.length);
    await enableMessenger(env, env.a);
    const result = await call("/widget/submit", body);
    expect(result.status).toBe(200);
    expect(result.data.messageId).toBeTruthy();
    const emitted = await env.scoped(env.a, (db) => db.select().from(events));
    expect(emitted).toContainEqual(
      expect.objectContaining({
        type: "conversation.created",
        entityId: result.data.id,
        payload: expect.objectContaining({ messageId: result.data.messageId }),
      }),
    );
  });
  it("keeps widget boards and the visitor history scoped to the installation", async () => {
    const visitor = await callerOf(contractEnv(), "widget");
    const token = "Bearer " + visitor.bearer;
    for (const slug of ["first-app", "next-app"])
      expect(await call(settings, { ...fields, slug })).toMatchObject({
        status: 200,
      });
    expect(
      await call("/widget/products/first-app", undefined, token),
    ).toMatchObject({
      status: 200,
      data: {
        memberBoardId: expect.any(String),
        publicBoardId: expect.any(String),
      },
    });
    expect(
      await call(
        "/widget/conversations",
        {
          product: "first-app",
          content: "Testing widget",
          idempotencyKey: "widget-test-key",
        },
        token,
      ),
    ).toMatchObject({ status: 200 });
    expect(
      await call("/widget/conversations?product=next-app", undefined, token),
    ).toMatchObject({ status: 200, data: { items: [] } });
  });

  it("applies the same moderation and pause rules when a signed client omits product", async () => {
    const env = contractEnv();
    const secret = await enableWidget(env, env.a);
    const [pub, member] = await env.scoped(env.a, (db) =>
      db
        .insert(boards)
        .values([
          {
            name: "Review",
            slug: "review",
            access: {
              ...DEFAULT_BOARD_ACCESS,
              moderation: {
                ...DEFAULT_BOARD_ACCESS.moderation,
                signedPosts: "on" as const,
              },
            },
          },
          {
            name: "Review members",
            slug: "review-members",
            access: { ...DEFAULT_BOARD_ACCESS, view: "authenticated" },
          },
        ])
        .returning(),
    );
    const created = await call(settings, {
      ...fields,
      slug: "review",
      existingBoards: { publicBoardId: pub!.id, memberBoardId: member!.id },
    });
    expect(created.status).toBe(200);
    const ssoToken = signIdentity(
      {
        sub: "reviewer",
        email: "reviewer@example.test",
        name: "Reviewer",
        exp: Math.floor(Date.now() / 1000) + 300,
      },
      secret,
    );
    const body = {
      kind: "post",
      content: "Hold this post for approval",
      boardSlug: "review",
      ssoToken,
    };
    expect(
      await call("/widget/submit", { ...body, product: "review" }),
    ).toMatchObject({ status: 200 });
    const rows = await env.scoped(env.a, (db) => db.select().from(posts));
    expect(rows.find((x) => x.boardId === pub!.id)?.moderationState).toBe(
      "pending",
    );
    expect(
      await call(
        settings + "/" + created.data.id,
        { ...fields, active: false },
        env.owner,
        "PATCH",
      ),
    ).toMatchObject({ status: 200 });
    expect(await call("/widget/submit", body)).toMatchObject({ status: 404 });
    expect(
      await call("/widget/submit", { ...body, product: "review" }),
    ).toMatchObject({ status: 404 });
  });
  it("pairs a product ticket with its routed conversation and limits history", async () => {
    const env = contractEnv();
    const [team] = await env.scoped(env.a, (db) =>
      db.insert(teams).values({ name: "Ticket team" }).returning(),
    );
    const request = { ...fields, teamId: team!.id, slug: "ticket-product" };
    const created = await call(settings, request);
    expect(created.status).toBe(200);
    const ticket = await call("/support/tickets", {
      product: request.slug,
      title: "Ticket routing",
      description: "Send this to the ticket team.",
    });
    expect(ticket).toMatchObject({ status: 200 });
    expect(await call("/support/tickets?product=ticket-product")).toMatchObject(
      { status: 200, data: { items: [{ title: "Ticket routing" }] } },
    );
    expect(await call("/tickets?productId=" + created.data.id)).toMatchObject({
      status: 200,
      data: { items: [{ title: "Ticket routing" }] },
    });
    const threads = await env.scoped(env.a, (db) =>
      db.select().from(conversations),
    );
    expect(
      threads.find((t) => t.productId === created.data.id)?.assignedTeamId,
    ).toBe(team!.id);
  });
});
