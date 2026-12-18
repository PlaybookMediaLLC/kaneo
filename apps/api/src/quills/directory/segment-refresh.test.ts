import { sql } from "drizzle-orm";
import { events } from "../../database/quills/schema/events";
import { evaluateDueSegments } from "../jobs/handlers/segment-refresh";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Db } from "./segment-rules";
import { principal } from "../../database/quills/schema/auth";
import { segments, userSegments } from "../../database/quills/schema/segments";
import * as kaneo from "../../database/schema";
import quillsRouter from "../index";
import {
  contractApp,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import { customer, segment } from "./seed.fixture";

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
type App = ReturnType<typeof contractApp>;

async function call(
  method: string,
  path: string,
  body?: unknown,
  on: App = app,
) {
  const env = contractEnv();
  const res = await on.request(`/quills/${env.a}${path}`, {
    method,
    headers: {
      "x-test-user": env.owner,
      ...(body !== undefined && { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

const inA = <T>(work: (db: Db) => Promise<T>) =>
  contractEnv().scoped(contractEnv().a, work);
const due = () => inA(evaluateDueSegments);
const create = async (
  name: string,
  attribute = "email",
  operator = "ends_with",
  value: string | number = "@segment.test",
) => {
  const res = await call("POST", "/segments", {
    name,
    type: "dynamic",
    rules: { match: "all", conditions: [{ attribute, operator, value }] },
  });
  expect(res.status).toEqual(200);
  return res.body;
};
type Id = typeof segments.$inferSelect.id;
const stats = (id: Id) =>
  inA(async (db) => {
    const [row] = await db
      .select()
      .from(segments)
      .where(eq(segments.id, id))
      .limit(1);
    const members = await db
      .select()
      .from(userSegments)
      .where(eq(userSegments.segmentId, id))
      .limit(10);
    const emitted = await db
      .select()
      .from(events)
      .where(and(eq(events.entityId, id), eq(events.type, "segment.evaluated")))
      .limit(10);
    return { row, members, emitted };
  });
const makeDue = (id: Id) =>
  inA((db) =>
    db
      .update(segments)
      .set({ nextEvaluationAt: sql`now()` })
      .where(eq(segments.id, id)),
  );
describe.skipIf(!url)("automatic segment refresh", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
  }, 120000);
  afterAll(() => stopContract(), 60000);

  it("claims only three due segments, leaves foreign rows alone and repeats silently", async () => {
    const env = contractEnv();
    const id = await customer(env, env.a, { email: "first@segment.test" });
    const foreign = await segment(env, env.b, "dynamic");
    await env.scoped(env.b, (db) =>
      db
        .update(segments)
        .set({ nextEvaluationAt: sql`now()` })
        .where(eq(segments.id, foreign)),
    );
    const rows = await Promise.all(
      ["Alpha", "Beta", "Gamma", "Delta"].map((name) => create(name)),
    );
    expect(rows[0]).toMatchObject({
      evaluationInterval: "1h",
      evaluationStatus: null,
      nextEvaluationAt: expect.any(String),
    });
    await due();
    const outcomes = await Promise.all(rows.map((r) => stats(r.id)));
    expect(
      outcomes.filter((o) => o.row?.evaluationStatus === "ok"),
    ).toHaveLength(3);
    await Promise.all([due(), due()]);
    for (const result of await Promise.all(rows.map((r) => stats(r.id)))) {
      expect(result.row).toMatchObject({
        evaluationStatus: "ok",
        lastMemberCount: 1,
        lastEvaluatedAt: expect.any(Date),
      });
      expect(result.members).toMatchObject([
        { addedBy: "dynamic", principalId: id },
      ]);
      expect(result.emitted).toHaveLength(1);
    }
    await makeDue(rows[0].id);
    await due();
    expect((await stats(rows[0].id)).emitted).toHaveLength(1);
    const [other] = await env.scoped(env.b, (db) =>
      db.select().from(segments).where(eq(segments.id, foreign)).limit(1),
    );
    expect(other?.evaluationStatus).toBeNull();
  });

  it("updates time-based rules without an identity event and honors off", async () => {
    const env = contractEnv();
    const person = await customer(env, env.a);
    const row = await create("Tenure", "created_at_days_ago", "gt", 30);
    await due();
    expect((await stats(row.id)).members).toHaveLength(0);
    await inA((db) =>
      db
        .update(principal)
        .set({ createdAt: sql`now()-interval '31 days'` })
        .where(eq(principal.id, person)),
    );
    await makeDue(row.id);
    await due();
    expect((await stats(row.id)).members).toMatchObject([
      { principalId: person },
    ]);
    const off = await call("PUT", "/segments/" + row.id, {
      evaluationInterval: "off",
    });
    expect(off.body).toMatchObject({
      evaluationInterval: "off",
      nextEvaluationAt: null,
    });
    await call("POST", "/segments/" + row.id + "/evaluate");
    expect((await stats(row.id)).row?.nextEvaluationAt).toBeNull();
    const on = await call("PUT", "/segments/" + row.id, {
      evaluationInterval: "6h",
    });
    expect(on.body.nextEvaluationAt).toBeTruthy();
  });

  it("keeps earlier members and rejects unsupported stored rules", async () => {
    const env = contractEnv();
    await customer(env, env.a, { email: "preserve@refresh.test" });
    const row = await create(
      "Preserve",
      "email",
      "eq",
      "preserve@refresh.test",
    );
    await due();
    expect((await stats(row.id)).members).toHaveLength(1);
    await inA((db) =>
      db
        .update(segments)
        .set({
          nextEvaluationAt: sql`now()`,
          rules: {
            match: "all",
            conditions: [
              { attribute: "last_active_days_ago", operator: "gt", value: 1 },
            ],
          },
        })
        .where(eq(segments.id, row.id)),
    );
    const manual = await call("POST", "/segments/" + row.id + "/evaluate");
    expect(manual.status).toBe(409);
    const snapshot = await stats(row.id);
    expect(snapshot.members).toHaveLength(1);
    expect(snapshot.row).toMatchObject({
      evaluationStatus: "invalid_rules",
      evaluationError: expect.stringMatching(/condition/),
      lastMemberCount: 1,
    });
    expect(snapshot.emitted).toHaveLength(1);
    expect(snapshot.row?.nextEvaluationAt?.getTime()).toBeGreaterThan(
      Date.now(),
    );
    await makeDue(row.id);
    await due();
    const scheduled = await stats(row.id);
    expect(scheduled.row?.evaluationStatus).toBe("invalid_rules");
    expect(scheduled.row?.nextEvaluationAt?.getTime()).toBeGreaterThan(
      Date.now(),
    );
    expect(scheduled.members).toEqual(snapshot.members);
    expect(scheduled.emitted).toHaveLength(1);
    const changed = await call("PUT", "/segments/" + row.id, {
      rules: {
        match: "all",
        conditions: [
          { attribute: "email", operator: "eq", value: "other@example.test" },
        ],
      },
    });
    expect(changed.body.evaluationStatus).toBeNull();
    await due();
    expect((await stats(row.id)).members).toHaveLength(0);
  });
  it("rejects manual schedules and invalid conditions at write time", async () => {
    expect(
      (
        await call("POST", "/segments", {
          name: "Manual",
          type: "manual",
          evaluationInterval: "1h",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await call("POST", "/segments", {
          name: "Bad",
          type: "dynamic",
          rules: {
            match: "any",
            conditions: [{ attribute: "plan", operator: "in", values: [] }],
          },
        })
      ).status,
    ).toBe(400);
  });
});
