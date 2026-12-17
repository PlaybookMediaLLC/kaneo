import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { toUuid } from "@kaneo/ids";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as kaneo from "../../database/schema";
import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { settings } from "../../database/quills/schema/auth";
import { teams } from "../../database/quills/schema/teams";
import { helpSeed, type HelpIds } from "../content/public/seed.fixture";
import {
  contractApp,
  contractEnv,
  contractSession,
  startContract,
  stopContract,
} from "../framework/contract";
import quillsRouter from "../index";
import publicRouter from "../public";
import { world } from "../portal/feedback/seed.fixture";
import { chatReply, provider } from "../assistant/provider-edge.fixture";
import { answerCustomer } from "../assistant/engine/customer-agent";
import { publicSources } from "../assistant/engine/retrieval";
import { fanOut, loadEvent } from "../jobs/fanout";
import { runAiJob } from "../jobs/handlers/ai";
import {
  disableQuillsAutoWake,
  drainQuillsWorkspace,
  enableQuillsAutoWake,
} from "../jobs/worker";
import { claimFrom } from "../jobs/queue";
import {
  DAILY_WIDGET_TURNS,
  reserveWidgetTurn,
} from "../assistant/engine/widget-turn";
import {
  conversationOf,
  plainCustomer,
  enableMessenger,
} from "../support/customer/seed.fixture";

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
let help: HelpIds;
let workspace: string;
let team: string;
let token: string;
let visitorNumber = 0;
const base = "/assistant/settings";
async function request(path: string, body?: object, bearer?: string) {
  const prefix = bearer
    ? `/quills-public/${workspace}/widget`
    : `/quills/${workspace}`;
  const res = await app.request(prefix + path, {
    method: body
      ? path === base || path === "/assistant/channels"
        ? "PATCH"
        : "POST"
      : "GET",
    headers: {
      "content-type": "application/json",
      "x-kaneo-client-ip": `192.0.2.${visitorNumber}`,
      ...(bearer
        ? { authorization: `Bearer ${bearer}` }
        : { "x-test-user": contractEnv().owner }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
async function configure(patch: object) {
  const { revision } = (await request(base)).body;
  return request(base, { revision, ...patch });
}
async function send(id?: string, content = "published") {
  const path = id ? `/conversations/${id}/messages` : "/conversations";
  const res = await request(
    path,
    { content, idempotencyKey: crypto.randomUUID() },
    token,
  );
  expect(res.status).toBe(200);
  return {
    id: String(res.body.conversation.id),
    messageId: String(res.body.message.id),
    assistantPending: res.body.conversation.assistantPending,
  };
}
const eventsFor = async (id: string) =>
  (
    await pool.query<{ event_id: string; entity_id: string }>(
      "SELECT event_id,entity_id FROM quills.events WHERE workspace_id=$1 AND type='assistant.turn_requested' AND payload->>'conversationId'=$2 ORDER BY id",
      [workspace, id],
    )
  ).rows;
async function eventFor(id: string) {
  const event = (await eventsFor(id)).at(-1)!;
  return (await withQuillsSystemWorkspace(workspace, (db) =>
    loadEvent(db, event.event_id),
  ))!;
}
async function deliver(id: string) {
  const work = await answerCustomer(workspace, await eventFor(id));
  await withQuillsSystemWorkspace(workspace, work);
}
const claim = () =>
  withQuillsSystemWorkspace(workspace, claimFrom(["quills.ai"]));
const thread = async (id: string) =>
  (await request(`/conversations/${id}`, undefined, token)).body;
const activity = async (id: string) =>
  (await request(`/conversations/${id}/assistant-activity`)).body.activity;
const feedback = (id: string, body: object, visitor = token) =>
  request(`/conversations/${id}/resolution-feedback`, body, visitor);
const reply = (extra: object = {}) =>
  chatReply({
    reply: "The public answer",
    sourceIds: [help.a.published.id],
    confidence: 0.95,
    feedback: null,
    handoff: null,
    ...extra,
  });

describe.skipIf(!url)("widget AI agent", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
    const env = contractEnv();
    workspace = env.a;
    help = await helpSeed(env);
    await enableMessenger(env, workspace);
    const [target] = await env.scoped(workspace, (db) =>
      db
        .insert(teams)
        .values({ name: "Escalations" })
        .returning({ id: teams.id }),
    );
    team = target!.id;
  }, 120000);
  afterAll(async () => {
    vi.unstubAllEnvs();
    await stopContract();
  });
  beforeEach(async () => {
    visitorNumber++;
    token = (await contractEnv().widgetVisitor(workspace)).token;
    vi.stubEnv("AUTH_SECRET", "unit-auth-secret-of-at-least-32-characters");
    vi.stubEnv("QUILLS_AI_MODEL", "contract-model");
    vi.stubEnv("QUILLS_AI_EMBEDDING_MODEL", "");
    provider.requests.length = 0;
    provider.reply(() => reply());
    expect(
      (
        await configure({
          name: "Ava",
          agentEnabled: true,
          agentChannels: ["widget"],
          agentSchedule: "always",
          agentMaxTurns: 5,
          agentHandoffTeamId: team,
        })
      ).status,
    ).toBe(200);
  });

  it("wakes the AI worker after event fan-out without a scheduled queue scan", async () => {
    const { id } = await send();
    enableQuillsAutoWake();
    try {
      const { failed } = await drainQuillsWorkspace(workspace, async () => {}, [
        "quills.event",
      ]);
      expect(failed).toBe(0);
      await vi.waitFor(
        async () => {
          expect((await activity(id)).answeredAt).toBeTruthy();
        },
        { timeout: 3500 },
      );
      expect((await thread(id)).messages).toHaveLength(2);
      expect(provider.requests).toHaveLength(1);
    } finally {
      disableQuillsAutoWake();
    }
  }, 15000);

  it("allows one last concurrent reservation per workspace and resets at UTC midnight", async () => {
    const env = contractEnv();
    const reserve = () => env.scoped(workspace, reserveWidgetTurn);
    expect(await reserve()).toBe(true);
    const filter = "WHERE workspace_id=$1 AND key='assistant:widget:daily'";
    const { rows } = await pool.query(
      `UPDATE quills.rate_bucket SET count=$2 ${filter}
       RETURNING (window_expires_at AT TIME ZONE 'UTC')::time AS cutoff`,
      [workspace, DAILY_WIDGET_TURNS - 1],
    );
    expect(rows).toEqual([{ cutoff: "00:00:00" }]);
    expect((await Promise.all([reserve(), reserve()])).sort()).toEqual([
      false,
      true,
    ]);
    expect(await env.scoped(env.b, reserveWidgetTurn)).toBe(true);
    const { id } = await send();
    await deliver(id);
    expect(provider.requests).toHaveLength(0);
    expect((await activity(id)).handoffReason).toBe("rate_limit");
    await pool.query(
      `UPDATE quills.rate_bucket SET window_expires_at=now() ${filter}`,
      [workspace],
    );
    expect(await reserve()).toBe(true);
    expect(
      (
        await pool.query(`SELECT count FROM quills.rate_bucket ${filter}`, [
          workspace,
        ])
      ).rows,
    ).toEqual([{ count: 1 }]);
  });

  it("rejects another workspace's message as the pending turn target", async () => {
    const env = contractEnv();
    const visitor = await plainCustomer(env, env.b);
    const other = await conversationOf(env, env.b, visitor.principalId);
    const { id } = await send();
    await expect(
      pool.query(
        "UPDATE quills.assistant_involvements SET pending_message_id=$1 WHERE conversation_id=$2",
        [toUuid(other.visitorMessageId), toUuid(id)],
      ),
    ).rejects.toMatchObject({
      code: "23503",
      constraint: "assistant_involvements_pending_message_fk",
    });
    await deliver(id);
    expect((await activity(id)).answering).toBe(false);
  });

  it("does not schedule disabled, out-of-hours-only during open hours, or unconfigured work", async () => {
    expect((await configure({ agentMaxTurns: 0 })).status).toBe(400);
    await configure({ agentEnabled: false });
    const off = await send();
    expect(off.assistantPending).toBe(false);
    expect(await eventsFor(off.id)).toHaveLength(0);
    const created = await pool.query(
      "SELECT event_id FROM quills.events WHERE type='conversation.created' AND entity_id=$1",
      [off.id],
    );
    await fanOut(workspace, created.rows[0].event_id);
    expect(await claim()).toBeUndefined();
    await configure({ agentEnabled: true, agentChannels: [] });
    expect(await eventsFor((await send()).id)).toHaveLength(0);
    await configure({
      agentChannels: ["widget"],
      agentSchedule: "outside_office_hours",
    });
    expect(await eventsFor((await send()).id)).toHaveLength(0);
    vi.stubEnv("QUILLS_AI_MODEL", "");
    expect(
      (await configure({ agentSchedule: "always" })).body.aiConfigured,
    ).toBe(false);
    expect(await eventsFor((await send()).id)).toHaveLength(0);
  });

  it("uses a system actor, fences a lost lease, delivers once, and scopes ratings and counts", async () => {
    const { id, assistantPending } = await send();
    expect(assistantPending).toBe(true);
    expect((await thread(id)).conversation.assistantPending).toBe(true);
    const event = await eventFor(id);
    expect(await activity(id)).toMatchObject({
      outcome: "active",
      answering: true,
    });
    await fanOut(workspace, event.eventId);
    const stale = (await claim())!;
    await pool.query(
      "UPDATE quills.job_queue SET locked_until=now()-interval '1 minute' WHERE id=$1",
      [stale.id],
    );
    await expect(runAiJob(workspace, stale)).rejects.toThrow("lease lost");
    expect((await thread(id)).messages).toHaveLength(1);
    const retry = (await claim())!;
    expect(retry.attempts).toBe(2);
    await runAiJob(workspace, retry);
    await deliver(id);
    const { messages, conversation } = await thread(id);
    expect(conversation.assistantPending).toBe(false);
    expect(messages).toHaveLength(2);
    expect(messages[1]).toMatchObject({
      author: { name: "Ava" },
      fromAssistant: true,
      citations: [
        {
          sourceType: "article",
          url: expect.stringContaining("/hc/en/articles/"),
        },
      ],
    });
    const actors = await pool.query(
      "SELECT p.type,p.kaneo_user_id FROM quills.principal p JOIN quills.conversation_messages m ON m.principal_id=p.id WHERE m.id=$1",
      [toUuid(messages[1].id)],
    );
    expect(actors.rows).toEqual([{ type: "service", kaneo_user_id: null }]);
    expect(
      (
        await pool.query(
          "SELECT id FROM quills.ai_usage_log WHERE conversation_id=$1",
          [toUuid(id)],
        )
      ).rowCount,
    ).toBeGreaterThan(0);
    const messageId = messages[1].id;
    const other = await contractEnv().widgetVisitor(workspace);
    expect(
      (await feedback(id, { messageId, rating: 1 }, other.token)).status,
    ).toBe(404);
    expect((await feedback(id, { messageId, rating: 3 })).status).toBe(400);
    expect((await feedback(id, { messageId, rating: 1 })).body.status).toBe(
      "active",
    );
    expect(await activity(id)).toMatchObject({ rating: 1, answering: false });
    expect(
      (await feedback(id, { messageId, rating: 5, resolved: true })).body
        .status,
    ).toBe("resolved_confirmed");
    expect(await activity(id)).toMatchObject({
      rating: 5,
      outcome: "resolved_confirmed",
    });
    expect(
      (await request("/inbox/assistant-counts")).body.resolved,
    ).toBeGreaterThan(0);
    expect(
      (await request("/conversations?assistant=resolved")).body.items,
    ).toContainEqual(expect.objectContaining({ id }));
  });

  it("permanently fails a pending job if configuration disappears", async () => {
    const { id } = await send();
    await fanOut(workspace, (await eventFor(id)).eventId);
    const job = (await claim())!;
    vi.stubEnv("QUILLS_AI_MODEL", "");
    await runAiJob(workspace, job);
    expect(
      (
        await pool.query(
          "SELECT status,attempts FROM quills.job_queue WHERE id=$1",
          [job.id],
        )
      ).rows,
    ).toEqual([{ status: "failed", attempts: 1 }]);
    expect(provider.requests).toHaveLength(0);
    expect((await thread(id)).conversation.assistantPending).toBe(false);
    expect((await activity(id)).answering).toBe(false);
  });

  it("releases a pending turn when its final worker lease expires", async () => {
    const { id } = await send();
    await fanOut(workspace, (await eventFor(id)).eventId);
    const job = (await claim())!;
    await pool.query(
      "UPDATE quills.job_queue SET attempts=max_attempts,locked_until=now()-interval '1 minute' WHERE id=$1",
      [job.id],
    );
    expect(await claim()).toBeUndefined();
    expect(await activity(id)).toMatchObject({
      outcome: "abandoned",
      answering: false,
    });
    expect(
      (
        await pool.query(
          "SELECT id FROM quills.events WHERE type='assistant.turn_failed' AND payload->>'conversationId'=$1",
          [id],
        )
      ).rowCount,
    ).toBe(1);
    expect(
      (await request(`/conversations/${id}/handoff`, {}, token)).status,
    ).toBe(200);
  });

  it("serializes signed request-link replies with visitor sends", async () => {
    const { id } = await send();
    const link = await request(`/conversations/${id}/access-links`, {});
    expect(link.status).toBe(200);
    const pending = await answerCustomer(workspace, await eventFor(id));
    const post = () =>
      app.request(
        `/quills-public/${workspace}/request-link/${link.body.token}/reply`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ content: "published please" }),
        },
      );
    const replies = await Promise.all([post(), post()]);
    expect(replies.map((res) => res.status)).toEqual([200, 200]);
    expect(await eventsFor(id)).toHaveLength(1);
    await withQuillsSystemWorkspace(workspace, pending);
    expect(await eventsFor(id)).toHaveLength(2);
    const events = await pool.query(
      "SELECT payload->>'source' AS source FROM quills.events WHERE type='message.created' AND payload->>'conversationId'=$1",
      [id],
    );
    expect(events.rows).toEqual([{ source: "widget" }, { source: "widget" }]);
  });

  it("coalesces follow-ups and does not publish stale text", async () => {
    const { id } = await send();
    const pending = await answerCustomer(workspace, await eventFor(id));
    const followUps = await Promise.all([send(id), send(id)]);
    expect(followUps.map((result) => result.assistantPending)).toEqual([
      true,
      true,
    ]);
    expect(await eventsFor(id)).toHaveLength(1);
    await withQuillsSystemWorkspace(workspace, pending);
    expect(await eventsFor(id)).toHaveLength(2);
    expect((await thread(id)).messages).toHaveLength(3);
    await deliver(id);
    expect((await thread(id)).messages).toHaveLength(4);
  });

  it.each(["person", "tool", "confidence", "limit"])(
    "hands off once through %s and never answers again",
    async (kind) => {
      if (kind === "limit") await configure({ agentMaxTurns: 1 });
      const { id } = await send();
      if (kind === "person") {
        const handoff = () =>
          request(`/conversations/${id}/handoff`, {}, token);
        expect((await handoff()).status).toBe(200);
        expect((await handoff()).status).toBe(409);
      }
      if (kind === "confidence")
        provider.reply(() =>
          reply({ confidence: 0.1, reply: "Never show this" }),
        );
      if (kind === "tool")
        provider.reply(() =>
          chatReply("", [
            {
              id: "tool1",
              type: "function",
              function: {
                name: "handoff",
                arguments: JSON.stringify({ reason: "safety" }),
              },
            },
          ]),
        );
      await deliver(id);
      if (kind === "limit") {
        await send(id);
        await deliver(id);
      }
      const reason = {
        person: "explicit_request",
        tool: "safety",
        confidence: "low_confidence",
        limit: "capability_limit",
      };
      expect(await activity(id)).toMatchObject({
        outcome: "handed_off",
        handoffReason: reason[kind as keyof typeof reason],
      });
      expect(provider.requests).toHaveLength(kind === "person" ? 0 : 1);
      const detail = (await request(`/conversations/${id}`)).body;
      expect(detail.assignedTeamId).toBe(team);
      const notes = await pool.query(
        "SELECT content FROM quills.conversation_messages WHERE conversation_id=$1 AND is_internal",
        [toUuid(id)],
      );
      expect(notes.rows).toHaveLength(1);
      expect(notes.rows[0].content).toContain("published");
      const visible = await thread(id);
      expect(visible.conversation.handedOff).toBe(true);
      expect(visible.conversation.assistantPending).toBe(false);
      expect(JSON.stringify(visible)).not.toContain(notes.rows[0].content);
      expect(JSON.stringify(visible)).not.toContain("Never show this");
      const before = await eventsFor(id);
      await send(id);
      expect(await eventsFor(id)).toEqual(before);
    },
  );

  it("stops on a public human reply, including while the provider is working", async () => {
    const { id } = await send();
    const pending = await answerCustomer(workspace, await eventFor(id));
    const result = await request(`/conversations/${id}/reply`, {
      content: "I can help",
      delaySeconds: 0,
    });
    expect(result.status).toBe(200);
    await withQuillsSystemWorkspace(workspace, pending);
    expect(await activity(id)).toMatchObject({
      answering: false,
      outcome: "handed_off",
    });
    expect((await thread(id)).messages).toHaveLength(2);
  });

  it("blocks public retrieval while the help center is disabled", async () => {
    const [row] = await contractEnv().scoped(workspace, (db) =>
      db.select({ flags: settings.featureFlags }).from(settings),
    );
    try {
      await contractEnv().scoped(workspace, (db) =>
        db
          .update(settings)
          .set({ featureFlags: JSON.stringify({ helpCenter: false }) }),
      );
      const found = await withQuillsSystemWorkspace(workspace, (db) =>
        publicSources(db, { helpCenter: true, documents: false }, "published"),
      );
      expect(found).toHaveLength(0);
    } finally {
      await contractEnv().scoped(workspace, (db) =>
        db.update(settings).set({ featureFlags: row!.flags }),
      );
    }
  });

  it("rechecks the actual excerpt before sending, even with an unchanged title and link", async () => {
    const { id } = await send();
    const work = await answerCustomer(workspace, await eventFor(id));
    await pool.query(
      "UPDATE quills.kb_articles SET content=content || ' changed' WHERE id=$1",
      [toUuid(help.a.published.id)],
    );
    await withQuillsSystemWorkspace(workspace, work);
    expect(await activity(id)).toMatchObject({
      outcome: "handed_off",
      handoffReason: "safety",
    });
    expect(JSON.stringify(await thread(id))).not.toContain("The public answer");
  });

  it("counts only published drafts, supports ratings, and rejects approval after takeover", async () => {
    const env = contractEnv();
    const [prior] = await env.scoped(workspace, (db) =>
      db.select({ config: settings.assistantConfig }).from(settings),
    );
    try {
      expect(
        (
          await request("/assistant/channels", {
            channel: "widget",
            mode: "draft",
          })
        ).status,
      ).toBe(200);
      const prepare = async () => {
        const { id } = await send();
        await deliver(id);
        expect((await thread(id)).messages).toHaveLength(1);
        const drafts = (await request(`/conversations/${id}/assistant-drafts`))
          .body.items;
        expect(drafts).toHaveLength(1);
        return { id, path: `/assistant-drafts/${drafts[0].id}/approve` };
      };
      const first = await prepare();
      await pool.query(
        "UPDATE quills.conversations SET promised_reply_at=now(),waiting_since=now() WHERE id=$1",
        [toUuid(first.id)],
      );
      const answer = await request(first.path, { content: "Approved reply" });
      expect(answer.status).toBe(200);
      const deadlines = await pool.query(
        "SELECT waiting_since,promised_reply_at FROM quills.conversations WHERE id=$1",
        [toUuid(first.id)],
      );
      expect(deadlines.rows).toEqual([
        { waiting_since: null, promised_reply_at: null },
      ]);
      expect(
        (
          await feedback(first.id, {
            messageId: answer.body.messageId,
            rating: 5,
          })
        ).status,
      ).toBe(200);
      const withdrawn = await prepare();
      await configure({
        agentKnowledge: {
          helpCenter: false,
          posts: false,
          documents: false,
          status: false,
          changelog: false,
        },
      });
      expect(
        (await request(withdrawn.path, { content: "Withdrawn" })).status,
      ).toBe(409);
      expect((await thread(withdrawn.id)).messages).toHaveLength(1);
      await configure({
        agentKnowledge: {
          helpCenter: true,
          posts: false,
          documents: false,
          status: false,
          changelog: false,
        },
      });
      const edited = await prepare();
      await pool.query(
        "UPDATE quills.kb_articles SET content=content || ' redacted' WHERE id=$1",
        [toUuid(help.a.published.id)],
      );
      expect((await request(edited.path, { content: "Old text" })).status).toBe(
        409,
      );
      expect((await thread(edited.id)).messages).toHaveLength(1);
      const next = await prepare();
      await request(`/conversations/${next.id}/handoff`, {}, token);
      expect((await request(next.path, { content: "Too late" })).status).toBe(
        409,
      );
    } finally {
      await env.scoped(workspace, (db) =>
        db.update(settings).set({ assistantConfig: prior!.config }),
      );
    }
  });

  it("only retrieves opted-in public records, and rejects drafts, other tenants and withdrawn citations", async () => {
    const env = contractEnv();
    const posts = await world(env, workspace);
    const search = (query: string, enabled = true) =>
      withQuillsSystemWorkspace(workspace, (db) =>
        publicSources(
          db,
          {
            posts: enabled,
            changelog: enabled,
            helpCenter: true,
            documents: false,
          },
          query,
        ),
      );
    expect(await search(posts.postTitle)).toContainEqual(
      expect.objectContaining({ id: posts.postId }),
    );
    expect(await search(posts.postTitle, false)).toHaveLength(0);
    expect(
      await search(
        posts.hidden.find((value) => value.includes("private-post"))!,
      ),
    ).toHaveLength(0);
    expect(await search(help.a.label + " draft")).toHaveLength(0);
    expect(await search(help.a.label + " scheduled")).toHaveLength(0);
    expect(await search(help.a.label + " in private")).toHaveLength(0);
    expect(await search(help.a.label + " gated article")).toHaveLength(0);
    expect(await search(help.b.label + " published")).toHaveLength(0);
    const { id } = await send();
    const work = await answerCustomer(workspace, await eventFor(id));
    const model = provider.requests[0]!.body;
    expect(
      model.tools.map(
        (tool: { function: { name: string } }) => tool.function.name,
      ),
    ).toEqual(["handoff"]);
    expect(JSON.stringify(model)).not.toContain(help.b.label);
    await pool.query(
      "UPDATE quills.kb_articles SET published_at=NULL WHERE id=$1",
      [toUuid(help.a.published.id)],
    );
    await withQuillsSystemWorkspace(workspace, work);
    expect((await activity(id)).outcome).toBe("handed_off");
    expect(JSON.stringify(await thread(id))).not.toContain("The public answer");
  });
});
