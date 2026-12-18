import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { TypeId } from "@kaneo/ids";
import { assistantInvolvements } from "../../database/quills/schema/assistant";
import { principal, settings, user } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { events } from "../../database/quills/schema/events";
import { boardProjects } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import * as kaneo from "../../database/schema";
import { startFeature } from "../feedback/harness.fixture";
import type { Database } from "../framework/define-route";
import { jobQueue } from "../../database/quills/schema/job-queue";
import { notificationPreferences } from "../../database/quills/schema/notifications";
import { enqueueQuillsJob } from "../jobs/queue";
import {
  customerConversationLink,
  PORTAL_REPLY_DELAY_SECONDS,
  supportSubscribers,
} from "../jobs/handlers/support-mail";
import { conversation, customer } from "./conversation-seed.fixture";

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
let world: Awaited<ReturnType<typeof startFeature>>;
const email = (label: string) =>
  `${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;

/** The customer profile of the member's Kaneo account: a portal customer of workspace A. */
async function portalCustomer(db: Database) {
  const [found] = await db
    .select({ id: principal.id })
    .from(principal)
    .innerJoin(user, eq(user.id, principal.userId))
    .where(eq(user.kaneoUserId, world.users.member));
  if (found) return found.id;
  const [identity] = await db
    .insert(user)
    .values({ name: "Portal customer", kaneoUserId: world.users.member })
    .returning({ id: user.id });
  const [row] = await db
    .insert(principal)
    .values({
      userId: identity!.id,
      role: "user",
      type: "user",
      displayName: "Portal customer",
      createdAt: new Date(),
    })
    .returning({ id: principal.id });
  return row!.id;
}

type Status = (typeof assistantInvolvements.$inferInsert)["status"];
let ids: {
  visitor: string;
  tester: string;
  real: string;
  twice: string;
  test: string;
  spam: string;
  foreign: string;
  foreignCustomer: string;
  hiddenPost: TypeId<"post">;
  openPost: TypeId<"post">;
  teammate: string;
};

describe.skipIf(!url)("Assistant inbox surface and outbound start", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    world = await startFeature(pool, url!, "assistant_surface");
    const { users, projects } = world;
    const involve = (
      db: Database,
      conversationId: string,
      status: Status,
      sources: (typeof assistantInvolvements.$inferInsert)["sources"] = [],
      createdAt = new Date(),
    ) =>
      db.insert(assistantInvolvements).values({
        conversationId: conversationId as never,
        triggeredBy: "first_touch",
        status,
        sources,
        createdAt,
      });
    const hourAgo = new Date(Date.now() - 3600000);
    const foreign = await world.scoped(
      world.b,
      users.outsider,
      async (db, actor) => {
        const visitor = await customer(db, email("b"));
        const { conversationId } = await conversation(
          db,
          actor.principalId,
          visitor,
        );
        await involve(db, conversationId, "active");
        return { conversationId, visitor };
      },
    );
    ids = await world.scoped(world.a, users.owner, async (db, actor) => {
      const board = async (projectId: string) => {
        const [row] = await db
          .insert(boards)
          .values({ name: projectId, slug: `${projectId}-board` })
          .returning({ id: boards.id });
        await db.insert(boardProjects).values({ boardId: row!.id, projectId });
        const [post] = await db
          .insert(posts)
          .values({
            title: `Post on ${projectId}`,
            content: "Cited",
            boardId: row!.id,
            principalId: actor.principalId,
          })
          .returning({ id: posts.id });
        return post!.id;
      };
      const hiddenPost = await board(projects.hidden);
      const openPost = await board(projects.open);
      const visitor = await customer(db, email("a"));
      const tester = await customer(db, email("test"), actor.principalId);
      const real = (await conversation(db, actor.principalId, visitor))
        .conversationId;
      const twice = (await conversation(db, actor.principalId, visitor))
        .conversationId;
      const test = (await conversation(db, actor.principalId, tester))
        .conversationId;
      const spam = (
        await conversation(db, actor.principalId, visitor, {
          status: "closed",
          endReason: "spam",
          spamReason: "manual",
          resolvedAt: new Date(),
        })
      ).conversationId;
      // Two involvements in one bucket count once; the latest one is the activity.
      await involve(db, real, "resolved_confirmed", [], hourAgo);
      await involve(db, real, "resolved_assumed", [
        { type: "post", id: hiddenPost, title: "Hidden" },
        { type: "post", id: openPost, title: "Open" },
        { type: "post", id: "not-a-post-id", title: "Broken" },
        { type: "article", id: "article", title: "Guide", url: "/guide" },
      ]);
      // A conversation the agent handed off and then took again counts once in each bucket.
      await involve(db, twice, "handed_off", [], hourAgo);
      await involve(db, twice, "active");
      await involve(db, test, "active");
      await involve(db, spam, "active");
      return {
        visitor,
        tester,
        real,
        twice,
        test,
        spam,
        foreign: foreign.conversationId,
        foreignCustomer: foreign.visitor,
        hiddenPost,
        openPost,
        teammate: actor.principalId,
      };
    });
  }, 120000);
  afterAll(() => world?.stop());

  it("counts real, non-spam conversations of this workspace only", async () => {
    const res = await world.request(
      world.users.member,
      "GET",
      "/inbox/assistant-counts",
    );
    expect(res.status).toBe(200);
    // Not counted: the test customer's, the spam and workspace B's active involvements.
    expect(res.body).toEqual({ resolved: 1, escalated: 1, pending: 1 });
  });

  it("leaves out a cited post on a board the caller cannot see", async () => {
    const path = `/conversations/${ids.real}/assistant-activity`;
    const member = await world.request(world.users.member, "GET", path);
    expect(member.status).toBe(200);
    expect(member.body.activity.outcome).toBe("resolved_assumed");
    expect(
      member.body.activity.sources.map((s: { id: string }) => s.id),
    ).toEqual([ids.openPost, "article"]);
    const owner = await world.request(world.users.owner, "GET", path);
    expect(
      owner.body.activity.sources.map((s: { id: string }) => s.id),
    ).toEqual([ids.hiddenPost, ids.openPost, "article"]);
    expect(
      (
        await world.request(
          world.users.owner,
          "GET",
          `/conversations/${ids.foreign}/assistant-activity`,
        )
      ).status,
    ).toBe(404);
    const spam = await world.request(
      world.users.owner,
      "GET",
      `/conversations/${ids.spam}/assistant-activity`,
    );
    // One conversation reads like getQuillsConversation: a spam thread has its activity too.
    expect(spam.body.activity.outcome).toBe("active");
    const twice = await world.request(
      world.users.owner,
      "GET",
      `/conversations/${ids.twice}/assistant-activity`,
    );
    expect(twice.body.activity.outcome).toBe("active");
  });

  it("keeps the reviewed subject separate from the preview and rejects invalid headers", async () => {
    const start = (subject: string) =>
      world.request(world.users.owner, "POST", "/conversations", {
        targetPrincipalId: ids.visitor,
        subject,
        content: "Body only",
      });
    const result = await start("  Reviewed subject ");
    expect(result.status).toBe(200);
    expect(result.body.conversation).toMatchObject({
      subject: "Reviewed subject",
      lastMessagePreview: "Body only",
    });
    expect((await start("Subject\r\nBcc: another@example.test")).status).toBe(
      400,
    );
    expect((await start("a".repeat(141))).status).toBe(400);
  });

  it("starts a conversation and mails its first message once, after commit", async () => {
    const { owner } = world.users;
    const res = await world.request(owner, "POST", "/conversations", {
      targetPrincipalId: ids.visitor,
      content: "We have news about your request",
    });
    expect(res.status).toBe(200);
    const { conversation: started, message } = res.body;
    expect(started).toMatchObject({
      status: "open",
      channel: "email",
      assignedAgentPrincipalId: ids.teammate,
      subject: "We have news about your request",
      lastMessagePreview: "We have news about your request",
    });
    expect(message).toMatchObject({ senderType: "agent", isInternal: false });
    await world.scoped(world.a, owner, async (db) => {
      const recorded = await db
        .select()
        .from(events)
        .where(inArray(events.entityId, [started.id, message.id]));
      const byType = new Map(recorded.map((row) => [row.type, row]));
      expect(recorded).toHaveLength(2);
      expect(byType.get("conversation.agent_started")?.entityId).toBe(
        started.id,
      );
      const created = byType.get("message.created")!;
      expect(created.entityId).toBe(message.id);
      // Only the reply delivery mails, once per event (its ledger key), to the customer.
      expect(supportSubscribers["conversation.agent_started"]).toBeUndefined();
      const reply = supportSubscribers["message.created"]!;
      expect(
        typeof reply.direct === "function" && (await reply.direct(db, created)),
      ).toBe(true);
      // The customer's mail thread is the conversation: no wait.
      expect(await reply.directDelay!(db, created)).toBe(0);
      const [address] = await db
        .select({ email: user.email })
        .from(principal)
        .innerJoin(user, eq(user.id, principal.userId))
        .where(eq(principal.id, ids.visitor as never));
      expect(await reply.mail!(db, created, null)).toMatchObject({
        to: address!.email,
        emailType: "ConversationReplyEmail",
        conversationId: started.id,
      });
    });
  });

  it("links the reply mail to the portal page only for a customer who can open it there", async () => {
    const { owner } = world.users;
    await world.scoped(world.a, owner, async (db) => {
      // An inbound mail's sender has no portal account: the reply mail has no portal link.
      const mailOnly = {
        id: ids.real as never,
        visitorPrincipalId: ids.visitor as never,
      };
      expect(
        await customerConversationLink(db, world.a, mailOnly),
      ).toBeUndefined();
      const linked = {
        id: ids.real as never,
        visitorPrincipalId: (await portalCustomer(db)) as never,
      };
      const [before] = await db
        .select({ portalConfig: settings.portalConfig })
        .from(settings);
      // A portal account, but the portal is off: the page would not open.
      await db
        .update(settings)
        .set({ portalConfig: JSON.stringify({ enabled: false }) });
      expect(
        await customerConversationLink(db, world.a, linked),
      ).toBeUndefined();
      await db
        .update(settings)
        .set({ portalConfig: JSON.stringify({ enabled: true }) });
      expect(await customerConversationLink(db, world.a, linked)).toMatch(
        new RegExp(`/portal/${world.a}/conversations/${ids.real}$`),
      );
      await db
        .update(settings)
        .set({ portalConfig: before?.portalConfig ?? null });
    });
  });

  it("mails a portal customer an unread, newest teammate reply after a wait, and never otherwise", async () => {
    const { owner, member } = world.users;
    const entry = supportSubscribers["message.created"]!;
    const setPortal = (portalConfig: object) =>
      world.scoped(world.a, owner, (db) =>
        db.update(settings).set({ portalConfig: JSON.stringify(portalConfig) }),
      );
    const verified = (emailVerified: boolean) =>
      world.db
        .update(kaneo.userTable)
        .set({ emailVerified })
        .where(eq(kaneo.userTable.id, member));
    const before = await world.scoped(world.a, owner, async (db) => {
      const [row] = await db
        .select({ portalConfig: settings.portalConfig })
        .from(settings);
      return row?.portalConfig ?? null;
    });
    const conversationId = await world.scoped(
      world.a,
      owner,
      async (db, actor) =>
        (await conversation(db, actor.principalId, await portalCustomer(db)))
          .conversationId,
    );
    const reply = async (content: string) => {
      const res = await world.request(
        owner,
        "POST",
        `/conversations/${conversationId}/reply`,
        { content },
      );
      expect(res.status).toBe(200);
      return world.scoped(world.a, owner, async (db) => {
        const [event] = await db
          .select()
          .from(events)
          .where(eq(events.entityId, res.body.message.id));
        return event!;
      });
    };
    const mail = (event: Awaited<ReturnType<typeof reply>>) =>
      world.scoped(world.a, owner, (db) => entry.mail!(db, event, null));
    await setPortal({ enabled: true });
    await verified(true);
    const first = await reply("Here is the fix");
    await world.scoped(world.a, owner, async (db) => {
      expect(
        typeof entry.direct === "function" && (await entry.direct(db, first)),
      ).toBe(true);
      expect(await entry.directDelay!(db, first)).toBe(
        PORTAL_REPLY_DELAY_SECONDS,
      );
    });
    expect(await mail(first)).toMatchObject({
      to: `${member}@example.test`,
      emailType: "ConversationMessageEmail",
      conversationId,
    });
    // Read on the open page before the job ran: no mail.
    const read = (at: Date | null) =>
      world.scoped(world.a, owner, (db) =>
        db
          .update(conversations)
          .set({ visitorLastReadAt: at })
          .where(eq(conversations.id, conversationId as never)),
      );
    await read(new Date());
    expect(await mail(first)).toBeUndefined();
    await read(null);
    // A newer reply mails instead of the older one.
    const second = await reply("One more detail");
    expect(await mail(first)).toBeUndefined();
    expect(await mail(second)).toMatchObject({ to: `${member}@example.test` });
    // A customer who muted all mail (the unsubscribe-all link) gets none.
    const muted = (emailMuted: boolean) =>
      world.scoped(world.a, owner, async (db) => {
        const visitor = (await portalCustomer(db)) as never;
        await db
          .insert(notificationPreferences)
          .values({ principalId: visitor, emailMuted })
          .onConflictDoUpdate({
            target: [
              notificationPreferences.workspaceId,
              notificationPreferences.principalId,
            ],
            set: { emailMuted },
          });
      });
    await muted(true);
    expect(await mail(second)).toBeUndefined();
    await muted(false);
    expect(await mail(second)).toMatchObject({ to: `${member}@example.test` });
    // An unverified address, a closed portal or turned-off support: no mail.
    await verified(false);
    expect(await mail(second)).toBeUndefined();
    await verified(true);
    await setPortal({ enabled: false });
    expect(await mail(second)).toBeUndefined();
    await setPortal({ enabled: true, support: { enabled: false } });
    expect(await mail(second)).toBeUndefined();
    await setPortal({ enabled: true });
    // The job runs no sooner than the wait.
    await world.scoped(world.a, owner, async (db) => {
      const job = await enqueueQuillsJob(
        db,
        "quills.mail",
        { eventId: first.eventId },
        `${first.eventId}:delay-check`,
        5,
        PORTAL_REPLY_DELAY_SECONDS,
      );
      const [row] = await db
        .select({ runAt: jobQueue.runAt })
        .from(jobQueue)
        .where(eq(jobQueue.id, job!.id));
      expect(row!.runAt.getTime()).toBeGreaterThan(
        Date.now() + (PORTAL_REPLY_DELAY_SECONDS - 10) * 1000,
      );
    });
    // A blocked customer gets no reply mail at all.
    const blocked = (blockedAt: Date | null) =>
      world.scoped(world.a, owner, async (db) => {
        const visitor = await portalCustomer(db);
        await db
          .update(principal)
          .set({ blockedAt })
          .where(eq(principal.id, visitor as never));
        return typeof entry.direct === "function" && entry.direct(db, second);
      });
    expect(await blocked(new Date())).toBe(false);
    expect(await blocked(null)).toBe(true);
    await world.scoped(world.a, owner, (db) =>
      db.update(settings).set({ portalConfig: before }),
    );
  });

  it("refuses a target that cannot receive the message, and changes nothing", async () => {
    const { owner } = world.users;
    // A lead has an account row with a synthetic address.
    const lead = await world.scoped(world.a, owner, async (db) => {
      const [identity] = await db
        .insert(user)
        .values({ name: "Lead", email: `${Date.now()}@anon.quills.io` })
        .returning({ id: user.id });
      const [row] = await db
        .insert(principal)
        .values({
          userId: identity!.id,
          type: "anonymous",
          role: "user",
          createdAt: new Date(),
        })
        .returning({ id: principal.id });
      return row!.id;
    });
    const [noMail, blocked] = await world.scoped(world.a, owner, async (db) => {
      const [identity] = await db
        .insert(user)
        .values({ name: "No mail", email: null })
        .returning({ id: user.id });
      const [row] = await db
        .insert(principal)
        .values({
          userId: identity!.id,
          type: "user",
          role: "user",
          createdAt: new Date(),
        })
        .returning({ id: principal.id });
      const blockedId = await customer(db, email("blocked"));
      await db
        .update(principal)
        .set({ blockedAt: new Date() })
        .where(eq(principal.id, blockedId as never));
      return [row!.id, blockedId];
    });
    const count = () =>
      world.scoped(world.a, owner, (db) => db.$count(conversations));
    const before = await count();
    for (const [target, status] of [
      [ids.teammate, 404],
      [ids.tester, 404],
      [ids.foreignCustomer, 404],
      [lead, 409],
      [noMail, 409],
      [blocked, 409],
    ] as const)
      expect(
        (
          await world.request(owner, "POST", "/conversations", {
            targetPrincipalId: target,
            content: "Hello",
          })
        ).status,
        target,
      ).toBe(status);
    expect(await count()).toBe(before);
    await world.scoped(world.a, owner, async (db) =>
      expect(
        await db.$count(
          conversationMessages,
          eq(conversationMessages.content, "Hello"),
        ),
      ).toBe(0),
    );
  });
});
