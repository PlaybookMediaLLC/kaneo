import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { eq, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { assistantInvolvements } from "../../database/quills/schema/assistant";
import { events } from "../../database/quills/schema/events";
import { jobQueue } from "../../database/quills/schema/job-queue";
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
import { drainQuillsWorkspace } from "../jobs/worker";
import { seeded } from "./conversation-seed.fixture";
import { scheduledDedupeKey } from "./scheduled-send-ops";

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

async function send(
  method: string,
  path: string,
  options: { user?: string; body?: unknown } = {},
) {
  const res = await app.request(path, {
    method,
    headers: {
      ...(options.user && { "x-test-user": options.user }),
      ...(options.body !== undefined && { "content-type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
import { pendingReplyActions } from "../../database/quills/schema/reply-follow-ups";
import { conversationAttributeDefinitions } from "../../database/quills/schema/conversation-attributes";
import { conversationTags } from "../../database/quills/schema/conversation";

const config = () =>
  "/quills/" + contractEnv().a + "/conversations/reply-follow-ups";
const settings = (method: string, body?: unknown, user = contractEnv().owner) =>
  send(method, config(), { user, body });
const reply = (id: string, body: object = {}) =>
  send(
    "POST",
    "/quills/" + contractEnv().a + "/conversations/" + id + "/reply",
    {
      user: contractEnv().owner,
      body: { content: "Reply", delaySeconds: 0, ...body },
    },
  );
const release = (id: string, action = "send-now") =>
  send(
    "POST",
    "/quills/" +
      contractEnv().a +
      "/conversation-messages/" +
      id +
      "/" +
      action,
    { user: contractEnv().owner },
  );
const high = { type: "set_priority", priority: "high" };
const preset = { name: "Escalate", actions: [high] };
const fresh = () =>
  seeded("tags", "team", "attributes")(contractEnv(), contractEnv().owner);
async function state(id: typeof conversations.$inferSelect.id) {
  const env = contractEnv();
  const [row] = await env.scoped(env.a, (db) =>
    db.select().from(conversations).where(eq(conversations.id, id)),
  );
  return row!;
}

describe.skipIf(!url)("Personal inbox follow-ups", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
  }, 120000);
  afterAll(() => stopContract());

  it("scopes presets to the writer, rejects stale saves and allows skipping or overriding the default", async () => {
    const env = contractEnv();
    const { a } = await fresh();
    await env.db.insert(kaneo.workspaceUserTable).values({
      workspaceId: env.a,
      userId: env.customerA,
      role: "member",
      joinedAt: new Date(),
    });
    const first = await settings("GET");
    expect(first.body).toMatchObject({
      version: 0,
      presets: [],
      defaultName: null,
      actionTypes: [
        "assign_agent",
        "assign_team",
        "add_tag",
        "set_priority",
        "snooze",
        "close",
        "set_attribute",
      ],
      maxActions: 20,
    });
    const input = {
      version: 0,
      defaultName: preset.name,
      presets: [preset, { name: "Resolve", actions: [{ type: "close" }] }],
    };
    const writes = await Promise.all([
      settings("PUT", input),
      settings("PUT", input),
    ]);
    expect(writes.map((w) => w.status).sort()).toEqual([200, 409]);
    expect((await settings("GET")).body).toMatchObject({
      ...input,
      version: 1,
    });
    expect(
      (await settings("GET", undefined, env.customerA)).body,
    ).toMatchObject({ version: 0, presets: [], defaultName: null });
    expect(
      (await settings("PUT", { ...input, version: 1, defaultName: "absent" }))
        .status,
    ).toBe(400);
    expect(
      (
        await settings("PUT", {
          ...input,
          version: 1,
          presets: [preset, preset],
        })
      ).status,
    ).toBe(400);
    const recorded = await env.scoped(env.a, (db) =>
      db
        .select({ payload: events.payload })
        .from(events)
        .where(eq(events.type, "reply_follow_ups.updated")),
    );
    expect(recorded).toHaveLength(1);
    expect(JSON.stringify(recorded)).not.toContain(preset.name);
    expect(
      (await reply(a.conversationId, { followUpActions: [] })).body.conversation
        .priority,
    ).not.toBe("high");
    expect((await reply(a.conversationId)).body.conversation.priority).toBe(
      "high",
    );
    expect(
      (
        await reply(a.conversationId, {
          followUpActions: [{ type: "set_priority", priority: "low" }],
        })
      ).body.conversation.priority,
    ).toBe("low");
    expect(
      (await settings("PUT", { version: 1, presets: [], defaultName: null }))
        .status,
    ).toBe(200);
    expect((await reply(a.conversationId)).body.conversation.priority).toBe(
      "low",
    );
  });

  it("allows removing obsolete presets but refuses to re-enable them", async () => {
    const env = contractEnv();
    const { a } = await fresh();
    let version = (await settings("GET")).body.version;
    const presets = ["One", "Two"].map((name) => ({
      name,
      actions: [{ type: "add_tag", tagId: a.freeTagId }],
    }));
    const save = (defaultName: string | null, remaining = presets) =>
      settings("PUT", { version, defaultName, presets: remaining });
    expect((await save("One")).status).toBe(200);
    version++;
    await env.scoped(env.a, (db) =>
      db
        .update(conversationTags)
        .set({ deletedAt: new Date() })
        .where(
          eq(
            conversationTags.id,
            flexibleToTypeIdSchema("conversation_tag").parse(a.freeTagId),
          ),
        ),
    );
    expect((await save(null)).status).toBe(200);
    version++;
    expect((await save("Two")).status).toBe(404);
    expect((await save(null, presets.slice(1))).status).toBe(200);
    version++;
    expect((await save(null, [])).status).toBe(200);
  });

  it("validates the whole batch before sending and checks required attributes on the resulting conversation", async () => {
    const env = contractEnv();
    const { a, b } = await fresh();
    const count = () =>
      env.scoped(env.a, (db) =>
        db
          .select({ id: conversationMessages.id })
          .from(conversationMessages)
          .where(eq(conversationMessages.conversationId, a.conversationId)),
      );
    const before = await count();
    const submit = (...followUpActions: unknown[]) =>
      reply(a.conversationId, { followUpActions });
    const tag = { type: "add_tag", tagId: a.freeTagId };
    const attr = {
      type: "set_attribute",
      key: a.attributeKey,
      value: "opt_billing",
    };
    const close = { type: "close" };
    expect((await submit(high, { ...tag, tagId: b.tagId })).status).toBe(404);
    expect(
      (await submit({ type: "assign_team", teamId: b.teamId })).status,
    ).toBe(404);
    expect(
      (await submit({ type: "assign_agent", principalId: a.visitorId })).status,
    ).toBe(404);
    expect((await submit({ ...attr, value: 123 })).status).toBe(400);
    expect((await submit(...Array(21).fill(high))).status).toBe(400);
    expect((await submit({ type: "unknown" })).status).toBe(400);
    await env.scoped(env.a, (db) =>
      db
        .update(conversationAttributeDefinitions)
        .set({ requiredToClose: true })
        .where(eq(conversationAttributeDefinitions.key, a.attributeKey)),
    );
    expect((await submit(high, close)).status).toBe(409);
    expect(await count()).toHaveLength(before.length);
    expect((await state(a.conversationId)).priority).not.toBe("high");
    const result = await submit(
      high,
      tag,
      tag,
      { type: "assign_agent", principalId: a.teammateId },
      { type: "assign_team", teamId: a.teamId },
      attr,
      close,
    );
    expect(result.status).toBe(200);
    expect(await state(a.conversationId)).toMatchObject({
      priority: "high",
      status: "closed",
      assignedTeamId: a.teamId,
      assignedAgentPrincipalId: a.teammateId,
      customAttributes: {
        [a.attributeKey]: { v: "opt_billing", src: "teammate" },
      },
    });
    const changes = await env.scoped(env.a, (db) =>
      db
        .select({ type: events.type })
        .from(events)
        .where(eq(events.entityId, a.conversationId)),
    );
    expect(changes.map((e) => e.type)).toEqual(
      expect.arrayContaining([
        "conversation.assigned",
        "conversation.status_changed",
        "conversation.tags_changed",
        "conversation.priority_changed",
        "conversation.attribute_changed",
      ]),
    );
    expect(JSON.stringify(result.body.message)).not.toContain(a.attributeKey);
  });

  it("does not disclose or release a reply after private conversation access is lost", async () => {
    const env = contractEnv();
    const { a } = await fresh();
    const held = await reply(a.conversationId, {
      delaySeconds: 30,
      followUpActions: [high],
    });
    const id = held.body.message.id;
    await env.scoped(env.a, (db) =>
      db
        .update(conversations)
        .set({ visibility: "private", ownerPrincipalId: a.visitorId })
        .where(eq(conversations.id, a.conversationId)),
    );
    expect((await release(id, "recall")).status).toBe(404);
    expect((await release(id)).status).toBe(404);
    await env.scoped(env.a, (db) =>
      db
        .update(jobQueue)
        .set({ runAt: new Date(Date.now() - 1000) })
        .where(eq(jobQueue.dedupeKey, scheduledDedupeKey(id))),
    );
    await drainQuillsWorkspace(env.a, async () => {}, ["quills.workflow"]);
    const [event] = await env.scoped(env.a, (db) =>
      db
        .select({ payload: events.payload })
        .from(events)
        .where(eq(events.entityId, id))
        .orderBy(desc(events.id))
        .limit(1),
    );
    expect(event?.payload).toMatchObject({ followUp: "skipped" });
    expect((await state(a.conversationId)).priority).not.toBe("high");
  });

  it("holds actions until release, cancels on recall, and skips the full batch if a target disappears", async () => {
    const { a } = await fresh();
    const env = contractEnv();
    const schedule = async () =>
      (
        await reply(a.conversationId, {
          delaySeconds: 10,
          followUpActions: [high, { type: "add_tag", tagId: a.freeTagId }],
        })
      ).body.message.id;
    const deleted = await schedule();
    expect(
      (
        await send(
          "DELETE",
          "/quills/" + env.a + "/conversation-messages/" + deleted,
          { user: env.owner },
        )
      ).status,
    ).toBe(200);
    const cancelled = await schedule();
    expect((await state(a.conversationId)).priority).not.toBe("high");
    expect((await release(cancelled, "recall")).status).toBe(200);
    expect((await release(cancelled)).body.released).toBe(false);
    const id = await schedule();
    await env.scoped(env.a, (db) =>
      db
        .update(conversationTags)
        .set({ deletedAt: new Date() })
        .where(
          eq(
            conversationTags.id,
            flexibleToTypeIdSchema("conversation_tag").parse(a.freeTagId),
          ),
        ),
    );
    expect((await release(id)).body.released).toBe(true);
    expect((await state(a.conversationId)).priority).not.toBe("high");
    expect(
      await env.scoped(env.a, (db) => db.select().from(pendingReplyActions)),
    ).toHaveLength(0);
    const held = await reply(a.conversationId, {
      delaySeconds: 10,
      followUpActions: [high],
    });
    const attempts = await Promise.all([
      release(held.body.message.id),
      release(held.body.message.id),
    ]);
    expect(attempts.filter((r) => r.body.released)).toHaveLength(1);
    expect((await state(a.conversationId)).priority).toBe("high");
  });

  it("applies the saved follow-up and stops the assistant only when the scheduled reply is released", async () => {
    const env = contractEnv();
    const { a } = await fresh();
    const version = (await settings("GET")).body.version;
    const saved = await settings("PUT", {
      version,
      defaultName: preset.name,
      presets: [preset],
    });
    await env.scoped(env.a, (db) =>
      db.insert(assistantInvolvements).values({
        conversationId: a.conversationId,
        triggeredBy: "first_touch",
        status: "active",
      }),
    );
    const involvement = async () => {
      const [row] = await env.scoped(env.a, (db) =>
        db
          .select()
          .from(assistantInvolvements)
          .where(eq(assistantInvolvements.conversationId, a.conversationId)),
      );
      return row;
    };
    const scheduled = await reply(a.conversationId, { delaySeconds: 15 });
    expect(await involvement()).toMatchObject({
      status: "active",
      endedAt: null,
    });
    expect(scheduled.body.message.sendStatus).toBe("scheduled");
    const id = scheduled.body.message.id;
    await settings("PUT", {
      version: saved.body.version,
      defaultName: null,
      presets: [],
    });
    await env.scoped(env.a, (db) =>
      db
        .update(jobQueue)
        .set({ runAt: new Date(Date.now() - 1000) })
        .where(eq(jobQueue.dedupeKey, scheduledDedupeKey(id))),
    );
    await drainQuillsWorkspace(env.a, async () => {}, ["quills.workflow"]);
    expect((await state(a.conversationId)).priority).toBe("high");
    expect(await involvement()).toMatchObject({
      status: "handed_off",
      endedAt: expect.any(Date),
    });
    expect((await release(id)).body.released).toBe(false);
  });
});
