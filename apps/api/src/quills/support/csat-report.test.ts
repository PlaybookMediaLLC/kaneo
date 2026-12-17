import { teams } from "../../database/quills/schema/teams";
import { emailLog } from "../../database/quills/schema/email-log";
import { recordCsat } from "./customer/model";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { principal } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import * as kaneo from "../../database/schema";
import quillsRouter from "../index";
import {
  contractApp,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import {
  call,
  restrictedMember,
  removeMembers,
} from "../feedback/taxonomy-harness.fixture";
import { plainCustomer } from "./customer/seed.fixture";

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
const DAY = 86400000;

describe.skipIf(!url)("CSAT reporting", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
  }, 120000);
  afterAll(() => stopContract());

  it("permits workspace viewers to read but not manage email requests", async () => {
    const env = contractEnv();
    const viewer = await restrictedMember(env, [], "viewer");
    try {
      const range = "?from=2026-01-01T00:00:00Z&to=2026-01-02T00:00:00Z";
      for (const path of [
        "/support/reporting/csat",
        "/support/reporting/csat/responses",
      ]) {
        expect((await call(app, env, viewer, "GET", path + range)).status).toBe(
          200,
        );
      }
      expect(
        (
          await call(app, env, viewer, "PUT", "/support/csat-settings", {
            enabled: false,
          })
        ).status,
      ).toBe(403);
    } finally {
      await removeMembers(env);
    }
  });
  it("counts one first rating per visible conversation and pages equal-time responses without gaps", async () => {
    const env = contractEnv();
    const real = await plainCustomer(env, env.a);
    const test = await plainCustomer(env, env.a);
    const other = await plainCustomer(env, env.b);
    const at = new Date("2025-04-01T12:00:00Z");
    const from = "2025-04-01T00:00:00Z";
    const to = "2025-04-02T00:00:00Z";
    const visitorPrincipalId = real.principalId;
    const base = {
      visitorPrincipalId,
      channel: "email" as const,
      csatSubmittedAt: at,
      csatRating: 1,
    };
    const foreignTeam = await env.scoped(env.b, async (db) => {
      await db
        .insert(conversations)
        .values({ ...base, visitorPrincipalId: other.principalId });
      const [team] = await db
        .insert(teams)
        .values({ name: env.id("foreign") })
        .returning({ id: teams.id });
      return team!.id;
    });
    await env.scoped(env.a, async (db, actor) => {
      await db
        .update(principal)
        .set({ testOwnerPrincipalId: actor.principalId })
        .where(eq(principal.id, test.principalId));
      const rows = await db
        .insert(conversations)
        .values(
          [5, 5, 5, 4, 4, 3, 2, 2, 1, 1, null, null].map((score, index) => ({
            ...base,
            csatRating: score,
            csatSubmittedAt: score ? at : null,
            csatComment: index < 4 ? "Thank you" : null,
          })),
        )
        .returning({ id: conversations.id });
      const excluded = await db
        .insert(conversations)
        .values([
          { ...base, visitorPrincipalId: test.principalId },
          { ...base, status: "closed", endReason: "spam" },
          {
            ...base,
            visibility: "private",
            ownerPrincipalId: real.principalId,
          },
        ])
        .returning({ id: conversations.id });
      const log = {
        direction: "outbound",
        emailType: "CsatRequestEmail",
        createdAt: at,
        address: "csat@example.test",
      };
      await db.insert(emailLog).values(
        [...rows, ...excluded].map(({ id }, index) => ({
          ...log,
          conversationId: id,
          status:
            index < 6 || index >= 10
              ? "sent"
              : index === 7
                ? "failed"
                : "skipped",
        })),
      );
    });
    const get = (part: string, params = "") =>
      call(
        app,
        env,
        env.owner,
        "GET",
        "/support/reporting/csat" +
          part +
          "?from=" +
          from +
          "&to=" +
          to +
          params,
      );
    const report = await get("");
    expect(report).toMatchObject({
      status: 200,
      body: {
        summary: {
          ratings: 10,
          average: 3.2,
          positiveRate: 0.5,
          negativeRate: 0.4,
          requested: 8,
          responseRate: 0.75,
        },
        distribution: [2, 2, 1, 2, 3].map((count, index) => ({
          count,
          rating: index + 1,
        })),
        weekly: [{ week: "2025-03-31", ratings: 10, positiveRate: 0.5 }],
        byChannel: [{ id: "email", ratings: 10 }],
        byAgent: [{ id: "unassigned", name: "Unassigned", ratings: 10 }],
        byTeam: [{ id: "unassigned", name: "Unassigned", ratings: 10 }],
      },
    });
    expect(
      await get("", "&teamId=unassigned&agentPrincipalId=unassigned"),
    ).toMatchObject({
      status: 200,
      body: { summary: { ratings: 10, requested: 8 } },
    });
    expect(
      (await get("/responses", "&agentPrincipalId=unassigned")).body.items,
    ).toHaveLength(10);
    expect(await get("", "&teamId=" + foreignTeam)).toMatchObject({
      status: 200,
      body: {
        summary: {
          ratings: 0,
          average: null,
          positiveRate: null,
          negativeRate: null,
          requested: 0,
          responseRate: null,
        },
      },
    });
    const first = await get("/responses", "&limit=2&withComment=true");
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(2);
    const next = await get(
      "/responses",
      "&limit=2&withComment=true&cursor=" + first.body.nextCursor,
    );
    expect(next.body.nextCursor).toBeNull();
    const ids = [...first.body.items, ...next.body.items].map(
      (row) => row.conversationId,
    );
    expect(new Set(ids).size).toBe(4);
    expect(ids).toEqual([...ids].sort().reverse());
    expect((await get("/responses", "&rating=0")).status).toBe(400);
    expect((await get("/responses", "&limit=101")).status).toBe(400);
    expect(
      (await get("/responses", "&withComment=false")).body.items,
    ).toHaveLength(6);
    expect((await get("/responses", "&rating=1")).body.items).toHaveLength(2);
    expect((await get("", "&teamId=broken")).status).toBe(400);
    expect(
      (
        await call(
          app,
          env,
          env.outsider,
          "GET",
          "/support/reporting/csat?from=" + from + "&to=" + to,
        )
      ).status,
    ).toBe(404);
  });

  it("keeps unanswered requests in filtered cohorts and preserves rated snapshots", async () => {
    const env = contractEnv();
    const person = await plainCustomer(env, env.a);
    const at = new Date("2025-07-01T06:00:00Z");
    const assignment = await env.scoped(env.a, async (db, actor) => {
      const [team] = await db
        .insert(teams)
        .values({ name: env.id("response-rate") })
        .returning({ id: teams.id });
      const base = {
        channel: "email" as const,
        visitorPrincipalId: person.principalId,
      };
      const rows = await db
        .insert(conversations)
        .values([
          {
            ...base,
            csatRating: 5,
            csatSubmittedAt: at,
            csatTeamId: team!.id,
            csatAgentPrincipalId: actor.principalId,
          },
          {
            ...base,
            assignedTeamId: team!.id,
            assignedAgentPrincipalId: actor.principalId,
          },
          {
            ...base,
            csatRating: 3,
            csatSubmittedAt: at,
            assignedTeamId: team!.id,
            assignedAgentPrincipalId: actor.principalId,
          },
        ])
        .returning({ id: conversations.id });
      await db.insert(emailLog).values(
        rows.map((row) => ({
          direction: "outbound",
          emailType: "CsatRequestEmail",
          status: "sent",
          createdAt: at,
          address: "rate@example.test",
          conversationId: row.id,
        })),
      );
      return { team: team!.id, agent: actor.principalId };
    });
    const get = (key: string) =>
      call(
        app,
        env,
        env.owner,
        "GET",
        "/support/reporting/csat?from=2025-07-01T00:00:00Z&to=2025-07-02T00:00:00Z&" +
          key,
      );
    for (const filter of [
      "teamId=" + assignment.team,
      "agentPrincipalId=" + assignment.agent,
    ]) {
      expect(await get(filter)).toMatchObject({
        status: 200,
        body: {
          summary: { ratings: 1, average: 5, requested: 2, responseRate: 0.5 },
        },
      });
    }
    expect(await get("agentPrincipalId=unassigned")).toMatchObject({
      body: {
        summary: { ratings: 1, average: 3, requested: 1, responseRate: 1 },
      },
    });
  });
  it("retains the original teammate and team on reassignment and a later comment", async () => {
    const env = contractEnv();
    const person = await plainCustomer(env, env.a);
    const snapshot = await env.scoped(env.a, async (db, actor) => {
      const [team] = await db
        .insert(teams)
        .values({ name: env.id("csat-team") })
        .returning({ id: teams.id });
      const [thread] = await db
        .insert(conversations)
        .values({
          channel: "github",
          visitorPrincipalId: person.principalId,
          assignedAgentPrincipalId: actor.principalId,
          assignedTeamId: team!.id,
        })
        .returning();
      await recordCsat(db, thread!, 4, undefined);
      const [updated] = await db
        .update(conversations)
        .set({ assignedAgentPrincipalId: null, assignedTeamId: null })
        .where(eq(conversations.id, thread!.id))
        .returning();
      await recordCsat(db, updated!, 1, "Thanks");
      return { agent: actor.principalId, team: team!.id };
    });
    const request =
      "/support/reporting/csat?channel=github&from=" +
      new Date(Date.now() - DAY).toISOString() +
      "&to=" +
      new Date(Date.now() + DAY).toISOString();
    const result = await call(app, env, env.owner, "GET", request);
    expect(result).toMatchObject({
      status: 200,
      body: {
        summary: { ratings: 1, average: 4 },
        byAgent: [{ id: snapshot.agent, ratings: 1 }],
        byTeam: [{ id: snapshot.team, ratings: 1 }],
      },
    });
  });
});
