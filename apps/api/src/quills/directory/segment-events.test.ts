import { sql } from "drizzle-orm";
import { events } from "../../database/quills/schema/events";
import { fanOut } from "../jobs/fanout";
import { recordQuillsChange } from "../events";
import { desc } from "drizzle-orm";
import { companies } from "../../database/quills/schema/companies";
import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import { toUuid } from "@kaneo/ids";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Db } from "./segment-rules";

import { segments, userSegments } from "../../database/quills/schema/segments";
import * as kaneo from "../../database/schema";
import quillsRouter from "../index";
import {
  contractApp,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import { company, customer, segment } from "./seed.fixture";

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
      .limit(30);
    const emitted = await db
      .select()
      .from(events)
      .where(
        and(
          eq(events.entityId, id),
          sql`${events.type} in ('segment.members_added','segment.members_removed')`,
        ),
      )
      .limit(30);
    return { row, members, emitted };
  });
const identify = async (plan: string) => {
  const env = contractEnv();
  const res = await call("POST", "/users/identify", {
    email: "known@members.test",
    attributes: { plan },
  });
  expect(res.status).toBe(200);
  const [event] = await inA((db) =>
    db
      .select({ eventId: events.eventId })
      .from(events)
      .where(
        and(
          eq(events.entityId, res.body.principalId),
          eq(events.type, "user.identified"),
        ),
      )
      .orderBy(desc(events.id))
      .limit(1),
  );
  await fanOut(env.a, event!.eventId);
  return { eventId: event!.eventId, person: res.body.principalId };
};

describe.skipIf(!url)("incremental segment refresh", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
  }, 120000);
  afterAll(() => stopContract(), 60000);

  it("updates plan membership after identify, with one event per actual change", async () => {
    const env = contractEnv();
    await inA((db) =>
      db
        .insert(userAttributeDefinitions)
        .values({ key: "plan", type: "string", label: "Plan" })
        .onConflictDoNothing(),
    );
    const row = await create("Pro", "plan", "eq", "pro");
    const manual = await segment(env, env.a);
    const foreign = await segment(env, env.b, "dynamic");
    await call("PUT", "/segments/" + row.id, { evaluationInterval: "off" });
    await identify("free");
    expect((await stats(row.id)).members).toHaveLength(0);
    const promoted = await identify("pro");
    await fanOut(env.a, promoted.eventId);
    const current = await stats(row.id);
    expect(current.members).toMatchObject([
      { principalId: promoted.person, addedBy: "dynamic" },
    ]);
    expect(current.emitted).toMatchObject([
      {
        type: "segment.members_added",
        payload: {
          added: "1",
          addedBy: "dynamic",
          principalId: promoted.person,
        },
      },
    ]);
    const demoted = await identify("free");
    await fanOut(env.a, demoted.eventId);
    await fanOut(env.a, promoted.eventId);
    const changed = await stats(row.id);
    expect(changed.members).toHaveLength(0);
    expect(changed.emitted).toHaveLength(2);
    expect(changed.emitted).toContainEqual(
      expect.objectContaining({
        type: "segment.members_removed",
        payload: {
          removed: "1",
          addedBy: "dynamic",
          principalId: promoted.person,
        },
      }),
    );
    expect((await stats(manual)).members).toHaveLength(0);
    expect(
      await env.scoped(env.b, (db) =>
        db
          .select()
          .from(userSegments)
          .where(eq(userSegments.segmentId, foreign))
          .limit(1),
      ),
    ).toHaveLength(0);
  });

  it("collapses more than twenty changes into one workspace event and stays silent on replay", async () => {
    const env = contractEnv();
    const id = await company(env, env.a);
    const row = await create("Seasonal", "company_plan", "eq", "seasonal");
    await pool.query(
      `WITH customers AS (
 INSERT INTO quills.customer_identity (workspace_id,id,name,email)
 SELECT $1,gen_random_uuid(),'Renewal','renewal'||g||'@group.test' FROM generate_series(1,21)g RETURNING id
 )
 INSERT INTO quills.principal (workspace_id,id,role,type,company_id,user_id,created_at)
 SELECT $1,gen_random_uuid(),'user','user',$2::uuid,id,now() FROM customers`,
      [env.a, toUuid(id)],
    );
    const event = await inA(async (db) => {
      await db
        .update(companies)
        .set({ plan: "seasonal" })
        .where(eq(companies.id, id));
      return recordQuillsChange(db, null, {
        type: "company.updated",
        entityType: "company",
        entityId: id,
      });
    });
    await Promise.all([fanOut(env.a, event), fanOut(env.a, event)]);
    expect((await stats(row.id)).members).toHaveLength(21);
    expect((await stats(row.id)).emitted).toHaveLength(0);
    const notices = await inA((db) =>
      db
        .select({ payload: events.payload })
        .from(events)
        .where(
          and(eq(events.entityId, env.a), eq(events.type, "segment.evaluated")),
        )
        .limit(2),
    );
    expect(notices).toEqual([
      { payload: { source: "incremental", added: "21", removed: "0" } },
    ]);
  });
  it("rechecks a company in one pass and defers companies over 500 people", async () => {
    const env = contractEnv();
    const id = await company(env, env.a);
    const member = await customer(env, env.a, { companyId: id });
    const row = await create(
      "Enterprise company",
      "company_plan",
      "eq",
      "enterprise",
    );
    const change = async (plan: string) => {
      const eventId = await inA(async (db) => {
        await db.update(companies).set({ plan }).where(eq(companies.id, id));
        return recordQuillsChange(db, null, {
          type: "company.updated",
          entityType: "company",
          entityId: id,
        });
      });
      await fanOut(env.a, eventId);
    };
    await change("enterprise");
    expect((await stats(row.id)).members).toMatchObject([
      { principalId: member },
    ]);
    await change("free");
    expect((await stats(row.id)).members).toHaveLength(0);
    await call("POST", "/segments/" + row.id + "/evaluate");
    const before = (await stats(row.id)).row!.nextEvaluationAt!;
    const paused = await create(
      "Manual checks only",
      "company_plan",
      "eq",
      "enterprise",
    );
    const updated = await call("PUT", "/segments/" + paused.id, {
      evaluationInterval: "off",
    });
    expect(updated.status).toBe(200);
    expect((await stats(paused.id)).row?.nextEvaluationAt).toBeNull();
    await pool.query(
      `INSERT INTO quills.principal (workspace_id,id,role,type,company_id,created_at)
 SELECT $1,gen_random_uuid(),'user','anonymous',$2::uuid,now() FROM generate_series(1,500)`,
      [env.a, toUuid(id)],
    );
    await change("enterprise");
    const deferred = await stats(row.id);
    expect(deferred.members).toHaveLength(0);
    expect(deferred.row!.nextEvaluationAt!.getTime()).toBeLessThan(
      before.getTime(),
    );
    expect(deferred.emitted).toHaveLength(2);
    expect((await stats(paused.id)).row?.nextEvaluationAt).toBeNull();
  }, 60000);
});
