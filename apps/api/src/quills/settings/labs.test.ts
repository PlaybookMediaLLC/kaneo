import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { settings } from "../../database/quills/schema/auth";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../database/quills/schema/channel-accounts";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../database/quills/schema/kb";
import { kvStore } from "../../database/quills/schema/kv";
import { teams } from "../../database/quills/schema/teams";
import { visitorStatsDaily } from "../../database/quills/schema/visitor-analytics";
import * as kaneo from "../../database/schema";
import quillsRouter from "../index";
import publicRouter from "../public";
import {
  contractApp,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import { resolveFlags } from "./labs";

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

describe("resolveFlags", () => {
  it("enables the four support modules by default when no values are stored", () => {
    expect(resolveFlags({})).toEqual({
      feedback: true,
      roadmap: true,
      changelog: true,
      helpCenter: true,
      supportInbox: true,
      supportTickets: true,
      statusPage: true,
      surveys: false,
      ai: false,
    });
  });

  it("preserves explicit stored false values over true defaults", () => {
    expect(
      resolveFlags({
        helpCenter: false,
        supportInbox: false,
        supportTickets: false,
        statusPage: false,
        roadmap: false,
        changelog: false,
      }),
    ).toEqual({
      feedback: true,
      roadmap: false,
      changelog: false,
      helpCenter: false,
      supportInbox: false,
      supportTickets: false,
      statusPage: false,
      surveys: false,
      ai: false,
    });
  });

  it("falls back to defaults for non-boolean stored values and keeps feedback always on", () => {
    expect(
      resolveFlags({
        feedback: false,
        helpCenter: "false",
        supportInbox: 0,
        supportTickets: null,
        statusPage: undefined,
        surveys: true,
        ai: true,
      }),
    ).toEqual({
      feedback: true,
      roadmap: true,
      changelog: true,
      helpCenter: true,
      supportInbox: true,
      supportTickets: true,
      statusPage: true,
      surveys: true,
      ai: true,
    });
  });
});

const url = process.env.QUILLS_TEST_DATABASE_URL;
const app = contractApp(quillsRouter, publicRouter);
const viewer = `labs_viewer_${Date.now().toString(36)}`;
const browserUa =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

function signSso(secret: string, claims: Record<string, unknown>) {
  const b64 = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`;
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

async function call(
  method: string,
  path: string,
  opts: { as?: string; workspace?: string; body?: unknown } = {},
) {
  const env = contractEnv();
  const ws = opts.workspace ?? env.a;
  const res = await app.request(`/quills/${ws}${path}`, {
    method,
    headers: {
      "x-test-user": opts.as ?? env.owner,
      ...(opts.body !== undefined && { "content-type": "application/json" }),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function publicCall(
  method: string,
  path: string,
  opts: {
    workspace?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const env = contractEnv();
  const ws = opts.workspace ?? env.a;
  const res = await app.request(`/quills-public/${ws}${path}`, {
    method,
    headers: {
      "user-agent": browserUa,
      "x-kaneo-client-ip": "198.51.100.42",
      ...(opts.body !== undefined && { "content-type": "application/json" }),
      ...opts.headers,
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

describe.skipIf(!url)(
  "labs defaults, setup readiness, and migration 0074",
  () => {
    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 5 });
      await startContract(pool, url!);
      const env = contractEnv();
      await env.db.insert(kaneo.userTable).values({
        id: viewer,
        name: viewer,
        email: `${viewer}@example.test`,
      });
      await env.db.insert(kaneo.workspaceUserTable).values({
        workspaceId: env.a,
        userId: viewer,
        role: "viewer",
        joinedAt: new Date(),
      });
    }, 120000);

    afterAll(async () => {
      await pool.query(
        "DELETE FROM public.workspace_member WHERE user_id = $1",
        [viewer],
      );
      await pool.query('DELETE FROM public."user" WHERE id = $1', [viewer]);
      await stopContract();
    });

    it("enables the four support modules by default on a fresh workspace and persists explicit false", async () => {
      const overview = await call("GET", "/settings", { as: viewer });
      expect(overview.status).toBe(200);
      expect(overview.body.modules).toMatchObject({
        feedback: true,
        roadmap: true,
        changelog: true,
        helpCenter: true,
        supportInbox: true,
        supportTickets: true,
        statusPage: true,
        surveys: false,
        ai: false,
      });

      const labsRead = await call("GET", "/settings/labs");
      expect(labsRead.status).toBe(200);
      expect(labsRead.body).toMatchObject({
        helpCenter: true,
        supportInbox: true,
        supportTickets: true,
        statusPage: true,
      });

      // Viewer cannot read or write /settings/labs directly.
      expect((await call("GET", "/settings/labs", { as: viewer })).status).toBe(
        403,
      );
      expect(
        (
          await call("PUT", "/settings/labs", {
            as: viewer,
            body: { supportTickets: false },
          })
        ).status,
      ).toBe(403);

      // Explicitly turning a module off persists across reads.
      const turnedOff = await call("PUT", "/settings/labs", {
        body: { supportTickets: false },
      });
      expect(turnedOff.status).toBe(200);
      expect(turnedOff.body.supportTickets).toBe(false);
      expect(
        (await call("GET", "/settings", { as: viewer })).body.modules
          .supportTickets,
      ).toBe(false);

      // Restore for downstream tests.
      await call("PUT", "/settings/labs", { body: { supportTickets: true } });
    });

    it("derives viewer-safe setup readiness flags in workspace A without leaking to workspace B", async () => {
      const env = contractEnv();

      const initial = await call("GET", "/settings/setup-state", {
        as: viewer,
      });
      expect(initial.status).toBe(200);
      expect(initial.body.readiness).toEqual({
        inboundEmailConnected: false,
        sendingDomainVerified: false,
        widgetInstalled: false,
        firstArticlePublished: false,
      });

      // 1. Inbound email connected
      const inboundRes = await call("PUT", "/support/email-channel/inbound", {
        body: { forwardingTarget: "desk@example.com" },
      });
      expect(inboundRes.status).toBe(200);
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness,
      ).toEqual({
        inboundEmailConnected: true,
        sendingDomainVerified: false,
        widgetInstalled: false,
        firstArticlePublished: false,
      });

      // 2. Sending domain verified (pending and failed domains do not count)
      await env.scoped(env.a, async (db) => {
        const [defTeam] = await db
          .select({ id: teams.id })
          .from(teams)
          .where(eq(teams.isDefault, true))
          .limit(1);
        await db.insert(emailSendingDomains).values([
          {
            owningTeamId: defTeam!.id,
            domain: `pending-${Date.now()}.example.test`,
            status: "pending",
          },
          {
            owningTeamId: defTeam!.id,
            domain: `failed-${Date.now()}.example.test`,
            status: "failed",
          },
        ]);
      });
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness.sendingDomainVerified,
      ).toBe(false);

      await env.scoped(env.a, async (db) => {
        const [defTeam] = await db
          .select({ id: teams.id })
          .from(teams)
          .where(eq(teams.isDefault, true))
          .limit(1);
        await db.insert(emailSendingDomains).values({
          owningTeamId: defTeam!.id,
          domain: `support-${Date.now()}.example.test`,
          status: "verified",
          verifiedAt: new Date(),
        });
      });
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness.sendingDomainVerified,
      ).toBe(true);

      // 3. Widget installed (via visitor_stats_daily widget pageview)
      await env.scoped(env.a, async (db) => {
        await db.insert(visitorStatsDaily).values({
          date: "2026-12-14",
          surface: "widget",
          uniqueVisitors: 1,
          pageviews: 1,
          visits: 1,
        });
      });
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness.widgetInstalled,
      ).toBe(true);

      // 4. First published help-center article (drafts, future-scheduled, and soft-deleted do not count)
      await env.scoped(env.a, async (db, actor) => {
        const [cat] = await db
          .insert(helpCenterCategories)
          .values({
            slug: `getting-started-${Date.now()}`,
            name: "Getting Started",
          })
          .returning({ id: helpCenterCategories.id });
        const now = Date.now();
        await db.insert(helpCenterArticles).values([
          {
            categoryId: cat!.id,
            principalId: actor.principalId,
            slug: `draft-${now}`,
            title: "Draft article",
            content: "Body",
            publishedAt: null,
          },
          {
            categoryId: cat!.id,
            principalId: actor.principalId,
            slug: `scheduled-${now}`,
            title: "Scheduled article",
            content: "Body",
            publishedAt: new Date(now + 86_400_000),
          },
          {
            categoryId: cat!.id,
            principalId: actor.principalId,
            slug: `deleted-${now}`,
            title: "Deleted article",
            content: "Body",
            publishedAt: new Date(now - 60_000),
            deletedAt: new Date(now - 10_000),
          },
        ]);
      });
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness.firstArticlePublished,
      ).toBe(false);

      await env.scoped(env.a, async (db, actor) => {
        const [cat] = await db
          .select({ id: helpCenterCategories.id })
          .from(helpCenterCategories)
          .limit(1);
        await db.insert(helpCenterArticles).values({
          categoryId: cat!.id,
          principalId: actor.principalId,
          slug: `live-${Date.now()}`,
          title: "Published article",
          content: "Body",
          publishedAt: new Date(Date.now() - 60_000),
        });
      });
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness,
      ).toEqual({
        inboundEmailConnected: true,
        sendingDomainVerified: true,
        widgetInstalled: true,
        firstArticlePublished: true,
      });

      // Workspace B remains isolated with all readiness flags false, and A's owner is denied on B.
      expect(
        (await call("GET", "/settings/setup-state", { workspace: env.b }))
          .status,
      ).toBe(404);
      const wsB = await call("GET", "/settings/setup-state", {
        as: env.outsider,
        workspace: env.b,
      });
      expect(wsB.status).toBe(200);
      expect(wsB.body.readiness).toEqual({
        inboundEmailConnected: false,
        sendingDomainVerified: false,
        widgetInstalled: false,
        firstArticlePublished: false,
      });

      // Reverse check: soft-deleting inbound route clears inboundEmailConnected.
      await env.scoped(env.a, async (db) => {
        const [defTeam] = await db
          .select({ id: teams.id })
          .from(teams)
          .where(eq(teams.isDefault, true))
          .limit(1);
        if (defTeam) {
          await db
            .update(channelAccounts)
            .set({ deletedAt: new Date() })
            .where(eq(channelAccounts.owningTeamId, defTeam.id));
        }
      });
      expect(
        (await call("GET", "/settings/setup-state", { as: viewer })).body
          .readiness.inboundEmailConnected,
      ).toBe(false);
    });

    it("stamps widgetInstalledFirstSeenAt from /track, /widget/anonymous-session, /widget/identify, and kvStore fallback", async () => {
      const env = contractEnv();
      const resetWidget = () =>
        env.scoped(env.b, async (db) => {
          await db.update(settings).set({
            widgetConfig: null,
            widgetInstalledFirstSeenAt: null,
            widgetInstalledLastSeenAt: null,
          });
          await db.delete(kvStore);
        });
      const readWidgetReady = async () =>
        (
          await call("GET", "/settings/setup-state", {
            as: env.outsider,
            workspace: env.b,
          })
        ).body.readiness.widgetInstalled as boolean;

      // Portal beacon and bot widget beacon do NOT mark widgetInstalled.
      await resetWidget();
      const portalRes = await publicCall("POST", "/track", {
        workspace: env.b,
        body: { url: "https://portal.example/ideas", surface: "portal" },
      });
      expect(portalRes.status).toBe(200);
      const botRes = await publicCall("POST", "/track", {
        workspace: env.b,
        headers: { "user-agent": "Googlebot/2.1" },
        body: { url: "https://host.example/app", surface: "widget" },
      });
      expect(botRes.status).toBe(200);
      expect(await readWidgetReady()).toBe(false);

      // Fresh workspace (widgetConfig === null) accepts POST /track surface:"widget" and stamps first-seen.
      const trackRes = await publicCall("POST", "/track", {
        workspace: env.b,
        body: { url: "https://host.example/app", surface: "widget" },
      });
      expect(trackRes.status).toBe(200);
      expect(await readWidgetReady()).toBe(true);

      // Anonymous widget session stamps first-seen and stays true even after session revocation.
      await resetWidget();
      const anon = await publicCall("POST", "/widget/anonymous-session", {
        workspace: env.b,
      });
      expect(anon.status).toBe(200);
      expect(await readWidgetReady()).toBe(true);
      await publicCall("DELETE", "/widget/session", {
        workspace: env.b,
        headers: { authorization: `Bearer ${anon.body.sessionToken}` },
      });
      expect(await readWidgetReady()).toBe(true);

      // Identified widget visitor stamps first-seen.
      await resetWidget();
      const secret = "test-widget-secret-for-m901-identify";
      await env.scoped(env.b, (db) =>
        db.update(settings).set({ widgetSecret: secret }),
      );
      const nowSec = Math.floor(Date.now() / 1000);
      const identifyRes = await publicCall("POST", "/widget/identify", {
        workspace: env.b,
        body: {
          ssoToken: signSso(secret, {
            sub: "cust-m901",
            email: "m901@example.test",
            name: "M901 User",
            iat: nowSec,
            exp: nowSec + 300,
          }),
        },
      });
      expect(identifyRes.status).toBe(200);
      expect(await readWidgetReady()).toBe(true);

      // kvStore widget:session: fallback marks widgetInstalled without firstSeenAt.
      await resetWidget();
      await env.scoped(env.b, (db) =>
        db.insert(kvStore).values({
          workspaceKey: "_",
          key: "widget:session:legacy-hash",
          value: "{}",
          expiresAt: new Date(Date.now() + 60_000),
        }),
      );
      expect(await readWidgetReady()).toBe(true);
      await resetWidget();
    });

    it("migration 0075 handles partial JSON, null, empty, malformed JSON, explicit booleans, and re-run idempotency", async () => {
      const env = contractEnv();
      const sqlPath = fileURLToPath(
        new URL(
          "../../../drizzle/quills/0075_preserve_existing_support_module_flags.sql",
          import.meta.url,
        ),
      );
      const migrationSql = readFileSync(sqlPath, "utf8").split(
        "--> statement-breakpoint",
      )[0]!;
      const runAndRead = async (initialFlags: string | null) => {
        await env.scoped(env.b, (db) =>
          db.update(settings).set({ featureFlags: initialFlags }),
        );
        await pool.query(migrationSql);
        const [row] = await env.scoped(env.b, (db) =>
          db.select({ featureFlags: settings.featureFlags }).from(settings),
        );
        return JSON.parse(row!.featureFlags!) as Record<string, unknown>;
      };

      // Partial JSON preserves explicit true/false and metadata.
      const first = await runAndRead(
        JSON.stringify({
          helpCenter: true,
          statusPage: false,
          preset: "solo_founder",
          setupState: { completedSteps: ["preset"], dismissed: false },
        }),
      );
      expect(first).toEqual({
        helpCenter: true,
        supportInbox: false,
        supportTickets: false,
        statusPage: false,
        preset: "solo_founder",
        setupState: { completedSteps: ["preset"], dismissed: false },
      });

      // Re-running migration 0074 is idempotent.
      await pool.query(migrationSql);
      const [afterRerun] = await env.scoped(env.b, (db) =>
        db.select({ featureFlags: settings.featureFlags }).from(settings),
      );
      expect(JSON.parse(afterRerun!.featureFlags!)).toEqual(first);

      // NULL, empty string, and malformed JSON all coerce safely to all-four false.
      const allFalse = {
        helpCenter: false,
        supportInbox: false,
        supportTickets: false,
        statusPage: false,
      };
      expect(await runAndRead(null)).toEqual(allFalse);
      expect(await runAndRead("")).toEqual(allFalse);
      expect(await runAndRead("{not-valid-json")).toEqual(allFalse);
    });
  },
);
