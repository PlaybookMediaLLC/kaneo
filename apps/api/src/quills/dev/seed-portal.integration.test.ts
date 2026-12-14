import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import bcrypt from "bcryptjs";
import { and, count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../database/schema";
import { withQuillsWorkspace } from "../../database/quills/client";
import { statusIncidentComponents } from "../../database/quills/schema/status";
import { settings } from "../../database/quills/schema/auth";
import {
  posts,
  postComments,
  postVotes,
} from "../../database/quills/schema/posts";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../database/quills/schema/kb";
import { changelogEntries } from "../../database/quills/schema/changelog";
import { kvStore } from "../../database/quills/schema/kv";
import { auditLog } from "../../database/quills/schema/audit-log";
import { events } from "../../database/quills/schema/events";
import * as changes from "../events";
import { seedPortalShowcase } from "./showcase";
import * as showcase from "./showcase";
import quillsRouter from "../index";
import publicRouter from "../public";
import {
  contractApp,
  contractSession,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import { seedPortal } from "./seed-portal";
import { DEMO_CUSTOMER, seedDemoLogins } from "./demo-logins";

let pool: Pool;
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  getDatabase: () => drizzle(pool, { schema }),
  get schema() {
    return schema;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema });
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

describe.skipIf(!url)("portal demo seed integration", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("NODE_ENV", "test");
  }, 120000);
  afterAll(async () => {
    const db = drizzle(pool, { schema });
    const [workspace] = await db
      .select({ metadata: schema.workspaceTable.metadata })
      .from(schema.workspaceTable)
      .where(eq(schema.workspaceTable.id, "quills_portal_demo"));
    if (
      workspace &&
      JSON.parse(workspace.metadata ?? "{}").fixture === "quills-portal-demo-v1"
    ) {
      await db
        .delete(schema.workspaceTable)
        .where(eq(schema.workspaceTable.id, "quills_portal_demo"));
      await db
        .delete(schema.userTable)
        .where(eq(schema.userTable.id, "quills_portal_demo_user"));
    }
    await db
      .delete(schema.userTable)
      .where(
        and(
          eq(schema.userTable.id, DEMO_CUSTOMER.id),
          eq(schema.userTable.email, DEMO_CUSTOMER.email),
        ),
      );
    vi.unstubAllEnvs();
    await stopContract();
  }, 60000);

  it("rolls back the showcase and its receipt when recording the import fails", async () => {
    const record = changes.recordQuillsChange;
    const spy = vi
      .spyOn(changes, "recordQuillsChange")
      .mockImplementation(async (...args) => {
        const eventId = await record(...args);
        if (args[2].type === "workspace.imported")
          throw new Error("injected showcase failure");
        return eventId;
      });
    try {
      await expect(seedPortal()).rejects.toThrow("injected showcase failure");
    } finally {
      spy.mockRestore();
    }
    await withQuillsWorkspace(
      { workspaceId: "quills_portal_demo", userId: "quills_portal_demo_user" },
      async (db) => {
        expect(await db.select({ id: posts.id }).from(posts)).toEqual([]);
        expect(await db.select({ key: kvStore.key }).from(kvStore)).toEqual([]);
        expect(
          await db
            .select({ id: auditLog.id })
            .from(auditLog)
            .where(eq(auditLog.eventType, "workspace.imported")),
        ).toEqual([]);
        expect(
          await db
            .select({ id: events.eventId })
            .from(events)
            .where(eq(events.type, "workspace.imported")),
        ).toEqual([]);
      },
    );
  }, 30000);

  it("seeds a visible incident idempotently with a complete brand color pair", async () => {
    const skipShowcase = vi
      .spyOn(showcase, "seedPortalShowcase")
      .mockResolvedValue();
    let identity: Awaited<ReturnType<typeof seedPortal>>;
    try {
      identity = await seedPortal({ modules: ["portal"] });
      await seedPortal({ modules: ["portal"] });
    } finally {
      skipShowcase.mockRestore();
    }
    const response = await app.request(
      `/quills-public/${identity.workspaceId}/status`,
    );
    expect(response.status, await response.clone().text()).toBe(200);
    const body = await response.json();
    expect(body.activeIncidents).toHaveLength(1);
    expect(body.activeIncidents[0].title).toBe("Portal demo incident");
    expect(body.activeIncidents[0].affectedComponents).toHaveLength(1);
    expect(body.activeIncidents[0].affectedComponents[0].name).toBe("API");
    expect(body.topLevelStatus).toBe("degraded_performance");
    await withQuillsWorkspace(identity, async (db) => {
      expect(await db.select().from(statusIncidentComponents)).toHaveLength(1);
      const [row] = await db
        .select({ branding: settings.brandingConfig })
        .from(settings);
      expect(JSON.parse(row!.branding!).light).toMatchObject({
        primary: "oklch(0.55 0.2 260)",
        primaryForeground: "oklch(1 0 0)",
      });
    });
  }, 30000);

  it("keeps real counts, paginates discussion, and preserves edits on reseed", async () => {
    const identity = {
      workspaceId: "quills_portal_demo",
      userId: "quills_portal_demo_user",
    };
    await withQuillsWorkspace(identity, async (db) => {
      expect(await db.select().from(kvStore)).toEqual([]);
      expect(await db.select({ count: count() }).from(posts)).toEqual([
        { count: 1 },
      ]);
    });
    const selective = { modules: ["portal", "team"] as const };
    await Promise.all([
      withQuillsWorkspace(identity, (db, actor) =>
        seedPortalShowcase(db, actor, selective),
      ),
      withQuillsWorkspace(identity, (db, actor) =>
        seedPortalShowcase(db, actor, selective),
      ),
    ]);
    let featuredId = "";
    await withQuillsWorkspace(identity, async (db) => {
      expect(await db.select().from(kvStore)).toHaveLength(2);
      expect(
        await db
          .select({ count: count() })
          .from(events)
          .where(eq(events.type, "workspace.imported")),
      ).toEqual([{ count: 2 }]);
      expect(await db.select({ count: count() }).from(posts)).toEqual([
        { count: 124 },
      ]);
      expect(
        await db.select({ count: count() }).from(helpCenterArticles),
      ).toEqual([{ count: 49 }]);
      expect(
        await db.select({ count: count() }).from(helpCenterCategories),
      ).toEqual([{ count: 8 }]);
      expect(
        await db.select({ count: count() }).from(changelogEntries),
      ).toEqual([{ count: 9 }]);
      const [featured] = await db
        .select()
        .from(posts)
        .where(eq(posts.title, "Linear integration"));
      featuredId = featured!.id;
      expect(featured!.voteCount).toBe(144);
      expect(featured!.commentCount).toBe(128);
      expect(
        await db
          .select({ count: count() })
          .from(postVotes)
          .where(eq(postVotes.postId, featured!.id)),
      ).toEqual([{ count: 144 }]);
      expect(
        await db
          .select({ count: count() })
          .from(postComments)
          .where(eq(postComments.postId, featured!.id)),
      ).toEqual([{ count: 128 }]);
      const mismatch = await db.execute(
        sql`select id from quills.posts p where vote_count <> (select count(*) from quills.post_votes v where v.post_id = p.id) or comment_count <> (select count(*) from quills.post_comments c where c.post_id = p.id)`,
      );
      expect(mismatch.rows).toEqual([]);
      await db
        .update(posts)
        .set({ content: "An edit made while exploring the demo." })
        .where(eq(posts.id, featured!.id));
    });
    await Promise.all([seedPortal(selective), seedPortal(selective)]);
    const first = await app.request(
      `/quills-public/${identity.workspaceId}/portal/posts/${featuredId}/comments?limit=100&offset=0`,
    );
    expect(first.status).toBe(200);
    const firstPage = await first.json();
    expect(firstPage.items).toHaveLength(100);
    const second = await app.request(
      `/quills-public/${identity.workspaceId}/portal/posts/${featuredId}/comments?limit=100&offset=100`,
    );
    const secondPage = await second.json();
    expect(second.status).toBe(200);
    expect(secondPage.items).toHaveLength(28);
    expect(
      new Set([...firstPage.items, ...secondPage.items].map((item) => item.id))
        .size,
    ).toBe(128);
    await withQuillsWorkspace(identity, async (db) => {
      const [featured] = await db
        .select({ content: posts.content })
        .from(posts)
        .where(eq(posts.title, "Linear integration"));
      expect(featured!.content).toBe("An edit made while exploring the demo.");
      expect(await db.select({ count: count() }).from(posts)).toEqual([
        { count: 124 },
      ]);
      expect(
        await db
          .select({ count: count() })
          .from(auditLog)
          .where(eq(auditLog.eventType, "workspace.imported")),
      ).toEqual([{ count: 2 }]);
    });
    const env = contractEnv();
    await expect(env.scoped(env.b, seedPortalShowcase)).rejects.toThrow(
      "owned demo workspace",
    );
    await env.scoped(env.b, async (db) => {
      expect(await db.select({ id: posts.id }).from(posts)).toEqual([]);
    });
  }, 30000);
  it("gives every teammate page data, sets the demo sign-ins and reseeds on reset", async () => {
    const identity = {
      workspaceId: "quills_portal_demo",
      userId: "quills_portal_demo_user",
    };
    const summary = () =>
      withQuillsWorkspace(identity, async (db) => {
        const result = await db.execute(sql`select
          (select count(*)::int from quills.conversations where status = 'open' and assigned_agent_principal_id is null) as unassigned,
          (select count(*)::int from quills.conversations where status = 'open' and assigned_agent_principal_id is not null) as assigned,
          (select count(*)::int from quills.conversations where status = 'snoozed' and snoozed_until > now()) as snoozed,
          (select count(*)::int from quills.conversations where status = 'closed') as closed,
          (select count(*)::int from quills.conversation_messages) as messages,
          (select count(distinct status_id)::int from quills.tickets) as "ticketStatuses",
          (select count(distinct priority)::int from quills.tickets) as "ticketPriorities",
          (select string_agg(distinct status, ',' order by status) from quills.feedback_signals) as signals,
          (select count(*)::int from quills.post_merge_suggestions where status = 'pending') as duplicates,
          (select count(*)::int from quills.posts where score_reach is not null) as scored,
          (select count(*) > 0 from quills.post_votes v join quills.posts p on p.id = v.post_id where v.importance is not null and p.widget_metadata->>'fixture' = 'portal-showcase-v1') as importance,
          (select count(*)::int from quills.survey_responses) as responses,
          (select count(*)::int from quills.boards where visible_segment_ids is not null) as "segmentBoards",
          (select count(*)::int from quills.user_segments) as members,
          (select count(*) > 0 from quills.changelog_reactions) as reactions,
          (select count(*)::int from quills.changelog_reads) as reads,
          (select count(*)::int from quills.posts) as posts`);
        return result.rows[0];
      });
    const seeded = {
      unassigned: 4,
      assigned: 3,
      snoozed: 2,
      closed: 3,
      messages: 36,
      ticketStatuses: 7,
      ticketPriorities: 5,
      signals: "accepted,dismissed,pending",
      duplicates: 4,
      scored: 12,
      importance: true,
      responses: 74,
      segmentBoards: 1,
      members: 48,
      reactions: true,
      reads: 60,
      posts: 124,
    };
    expect(await summary()).toEqual(seeded);

    await seedDemoLogins(identity.userId, "local-demo-password");
    const accounts = await drizzle(pool, { schema })
      .select({
        userId: schema.accountTable.userId,
        password: schema.accountTable.password,
      })
      .from(schema.accountTable)
      .where(eq(schema.accountTable.providerId, "credential"));
    for (const userId of [identity.userId, DEMO_CUSTOMER.id]) {
      const account = accounts.find((row) => row.userId === userId);
      expect(
        await bcrypt.compare("local-demo-password", account!.password!),
      ).toBe(true);
    }

    const edited = "An edit that only a reset removes.";
    const featured = () =>
      withQuillsWorkspace(identity, async (db) => {
        const [row] = await db
          .select({ content: posts.content })
          .from(posts)
          .where(eq(posts.title, "Linear integration"));
        return row!.content;
      });
    await withQuillsWorkspace(identity, (db) =>
      db
        .update(posts)
        .set({ content: edited })
        .where(eq(posts.title, "Linear integration")),
    );
    const selective = { modules: ["portal", "team"] as const };
    await seedPortal(selective);
    expect(await featured()).toBe(edited);
    await seedPortal({ reset: true, ...selective });
    expect(await summary()).toEqual(seeded);
    expect(await featured()).not.toBe(edited);
  }, 120000);

  it("seeds all 6 maximal modules idempotently and preserves settings JSON on reseed", async () => {
    const identity = {
      workspaceId: "quills_portal_demo",
      userId: "quills_portal_demo_user",
    };
    const first = await seedPortal(true);
    expect(first.modules).toEqual([
      "portal",
      "team",
      "kaneo",
      "ai-studio",
      "support-ops",
      "track-c",
    ]);

    const snapshot = async () => {
      const db = drizzle(pool, { schema });
      const quillsSummary = await withQuillsWorkspace(identity, async (qdb) => {
        const result = await qdb.execute(sql`select
          (select count(*)::int from quills.kv_store) as receipts,
          (select count(*)::int from quills.events where type = 'workspace.imported') as import_events,
          (select count(*)::int from quills.audit_log where event_type = 'workspace.imported') as import_audits,
          (select count(*)::int from quills.agent_skills) as skills,
          (select count(*)::int from quills.assistant_guidance_rules) as guidance_rules,
          (select count(*)::int from quills.agent_decline_topics) as decline_topics,
          (select count(*)::int from quills.ai_eval_runs) as eval_runs,
          (select count(*)::int from quills.assistant_release_bundles) as releases,
          (select count(*)::int from quills.connectors) as connectors,
          (select count(*)::int from quills.assistant_pending_actions) as pending_actions,
          (select count(*)::int from quills.ai_usage_log) as usage_logs,
          (select count(*)::int from quills.macros) as macros,
          (select count(*)::int from quills.sla_policies) as sla_policies,
          (select count(*)::int from quills.workflows) as workflows,
          (select count(*)::int from quills.workflow_runs) as workflow_runs,
          (select count(*)::int from quills.kb_article_translations) as article_translations,
          (select count(*)::int from quills.kb_category_translations) as category_translations,
          (select count(*)::int from quills.kb_search_synonyms) as search_synonyms,
          (select count(*)::int from quills.hc_redirect_rules) as redirect_rules,
          (select count(*)::int from quills.status_component_groups) as status_groups,
          (select count(*)::int from quills.status_components) as status_components,
          (select count(*)::int from quills.status_incident_templates) as status_templates,
          (select count(*)::int from quills.status_subscriptions) as status_subscribers,
          (select count(*)::int from quills.qa_scorecards) as qa_scorecards,
          (select count(*)::int from quills.qa_evaluations) as qa_evaluations,
          (select count(*)::int from quills.operator_threads) as operator_threads,
          (select count(*)::int from quills.operator_messages) as operator_messages,
          (select count(*)::int from quills.operator_proposals) as operator_proposals,
          (select count(*)::int from quills.voice_call_sessions) as voice_calls,
          (select count(*)::int from quills.channel_accounts) as channel_accounts,
          (select count(*)::int from quills.conversations) as conversations`);
        const [cfg] = await qdb
          .select({
            metadata: settings.metadata,
            helpCenterConfig: settings.helpCenterConfig,
            assistantConfig: settings.assistantConfig,
          })
          .from(settings);
        return { counts: result.rows[0], cfg };
      });
      const kaneoResult = await db.execute(sql`select
        (select count(*)::int from public.project where workspace_id = ${identity.workspaceId}) as projects,
        (select count(*)::int from public.column c join public.project p on p.id = c.project_id where p.workspace_id = ${identity.workspaceId}) as columns,
        (select count(*)::int from public.task t join public.project p on p.id = t.project_id where p.workspace_id = ${identity.workspaceId}) as tasks,
        (select plan from public.workspace_billing where workspace_id = ${identity.workspaceId}) as billing_plan,
        (select ai_reply_credits from public.workspace_billing where workspace_id = ${identity.workspaceId}) as ai_reply_credits,
        (select count(*)::int from public.billing_ai_credit_ledger where workspace_id = ${identity.workspaceId}) as credit_ledger`);
      const parseJson = (value: unknown) =>
        typeof value === "string"
          ? JSON.parse(value)
          : ((value as Record<string, unknown>) ?? {});
      return {
        quills: quillsSummary.counts,
        kaneo: kaneoResult.rows[0],
        metadata: parseJson(quillsSummary.cfg!.metadata),
        helpCenterConfig: parseJson(quillsSummary.cfg!.helpCenterConfig),
        assistantConfig: parseJson(quillsSummary.cfg!.assistantConfig),
      };
    };

    const expectedQuills = {
      receipts: 5,
      import_events: 5,
      import_audits: 5,
      skills: 5,
      guidance_rules: 8,
      decline_topics: 8,
      eval_runs: 3,
      releases: 3,
      connectors: 3,
      pending_actions: 4,
      usage_logs: 18,
      macros: 6,
      sla_policies: 3,
      workflows: 3,
      workflow_runs: 6,
      article_translations: 36,
      category_translations: 24,
      search_synonyms: 6,
      redirect_rules: 5,
      status_groups: 3,
      status_components: 6,
      status_templates: 3,
      status_subscribers: 6,
      qa_scorecards: 3,
      qa_evaluations: 12,
      operator_threads: 3,
      operator_messages: 12,
      operator_proposals: 4,
      voice_calls: 5,
      channel_accounts: 6,
    };
    const expectedKaneo = {
      projects: 3,
      columns: 12,
      tasks: 18,
      billing_plan: "growth",
      ai_reply_credits: 1500,
      credit_ledger: 3,
    };

    const initial = await snapshot();
    expect(initial.quills).toMatchObject(expectedQuills);
    expect(Number(initial.quills!.conversations)).toBeGreaterThanOrEqual(26);
    expect(initial.kaneo).toEqual(expectedKaneo);
    expect(initial.helpCenterConfig.locales?.additional).toEqual([
      "fr",
      "es",
      "de",
    ]);
    expect(initial.metadata.defaultSlaPolicy?.policyId).toBeTruthy();
    expect(initial.assistantConfig.qaEvalCases?.length).toBeGreaterThan(0);

    // Concurrent idempotent reseed without reset must not duplicate rows or clobber merged JSON settings.
    await Promise.all([seedPortal(), seedPortal()]);
    const afterReseed = await snapshot();
    expect(afterReseed.quills).toEqual(initial.quills);
    expect(afterReseed.kaneo).toEqual(expectedKaneo);
    expect(afterReseed.helpCenterConfig.locales?.additional).toEqual([
      "fr",
      "es",
      "de",
    ]);
    expect(afterReseed.metadata.defaultSlaPolicy?.policyId).toBe(
      initial.metadata.defaultSlaPolicy?.policyId,
    );
    expect(afterReseed.assistantConfig.qaEvalCases).toEqual(
      initial.assistantConfig.qaEvalCases,
    );
  }, 120000);

  it("refuses demo sign-ins when another account has the customer email", async () => {
    const db = drizzle(pool, { schema });
    await db
      .delete(schema.userTable)
      .where(eq(schema.userTable.id, DEMO_CUSTOMER.id));
    await db.insert(schema.userTable).values({
      id: "quills_portal_demo_other",
      name: "Another account",
      email: DEMO_CUSTOMER.email,
    });
    try {
      await expect(
        seedDemoLogins("quills_portal_demo_user", "local-demo-password"),
      ).rejects.toThrow("belongs to another account");
    } finally {
      await db
        .delete(schema.userTable)
        .where(eq(schema.userTable.id, "quills_portal_demo_other"));
    }
  });
});
