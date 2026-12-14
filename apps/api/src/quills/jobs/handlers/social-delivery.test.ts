import { eq, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { Database } from "../../../database/quills/client";
import type { JobQueueRow } from "../../../database/quills/schema/job-queue";
import { principal } from "../../../database/quills/schema/auth";
import { channelAccounts } from "../../../database/quills/schema/channel-accounts";
import { channelThreads } from "../../../database/quills/schema/channel-threads";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { integrations } from "../../../database/quills/schema/integrations";
import { teams } from "../../../database/quills/schema/teams";
import * as kaneo from "../../../database/schema";
import {
  ProviderCallError,
  providerJson,
  sealCredentials,
} from "../../framework/integration-config";
import { harness } from "./harness.fixture";
import {
  buildSocialProviderRequest,
  deliverSocialChannelReply,
  settleSocialDeliveryOutcome,
  SOCIAL_PROVIDER_HOST_ALLOWLIST,
} from "./social-delivery";
import { runSocialDeliveryJob } from "./social-delivery-job";

const jobOverrides: {
  withQuillsSystemWorkspace?: (
    workspaceId: string,
    fn: (db: Database) => Promise<unknown>,
  ) => Promise<unknown>;
  loadEvent?: (db: Database, eventId: string) => Promise<unknown>;
  finishQuillsJob?: (
    db: Database,
    jobId: bigint,
    leaseToken: string,
    error?: string,
    permanent?: boolean,
  ) => Promise<void>;
  claimDelivery?: (db: Database, key: string, kind: string) => Promise<string>;
  settleDelivery?: (
    db: Database,
    key: string,
    outcome: "completed" | "failed" | "uncertain",
  ) => Promise<void>;
} = {};

vi.mock("../../../database/quills/client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../database/quills/client")>();
  return {
    ...actual,
    withQuillsSystemWorkspace: (
      workspaceId: string,
      fn: (db: Database) => Promise<unknown>,
    ) =>
      jobOverrides.withQuillsSystemWorkspace
        ? jobOverrides.withQuillsSystemWorkspace(workspaceId, fn)
        : actual.withQuillsSystemWorkspace(workspaceId, fn),
  };
});
vi.mock("../fanout", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../fanout")>();
  return {
    ...actual,
    loadEvent: (db: Database, eventId: string) =>
      jobOverrides.loadEvent
        ? jobOverrides.loadEvent(db, eventId)
        : actual.loadEvent(db, eventId),
  };
});
vi.mock("../queue", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../queue")>();
  return {
    ...actual,
    finishQuillsJob: (...args: Parameters<typeof actual.finishQuillsJob>) =>
      jobOverrides.finishQuillsJob
        ? jobOverrides.finishQuillsJob(...args)
        : actual.finishQuillsJob(...args),
  };
});
vi.mock("../ledger", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../ledger")>();
  return {
    ...actual,
    claimDelivery: (db: Database, key: string, kind: string) =>
      jobOverrides.claimDelivery
        ? jobOverrides.claimDelivery(db, key, kind)
        : actual.claimDelivery(db, key, kind),
    settleDelivery: (
      db: Database,
      key: string,
      outcome: "completed" | "failed" | "uncertain",
    ) =>
      jobOverrides.settleDelivery
        ? jobOverrides.settleDelivery(db, key, outcome)
        : actual.settleDelivery(db, key, outcome),
  };
});

let pool: Pool;
vi.mock("../../../database/index", () => ({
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
vi.mock("../../../ws", () => ({
  broadcastToUserAndWait: vi.fn(async () => {}),
}));

describe("social outbound delivery SSRF allowlist & request builders", () => {
  it("enforces strict per-provider host allowlists and rejects non-allowlisted hosts", async () => {
    expect(
      SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp.test("graph.facebook.com"),
    ).toBe(true);
    expect(
      SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp.test("evil.graph.facebook.com"),
    ).toBe(false);
    expect(SOCIAL_PROVIDER_HOST_ALLOWLIST.sms.test("api.twilio.com")).toBe(
      true,
    );
    expect(
      SOCIAL_PROVIDER_HOST_ALLOWLIST.sms.test("api.twilio.com.evil.test"),
    ).toBe(false);
    expect(SOCIAL_PROVIDER_HOST_ALLOWLIST.discord.test("discord.com")).toBe(
      true,
    );
    expect(SOCIAL_PROVIDER_HOST_ALLOWLIST.discord.test("169.254.169.254")).toBe(
      false,
    );

    await expect(
      providerJson(
        "https://169.254.169.254/latest/meta-data/",
        { method: "POST" },
        SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp,
      ),
    ).rejects.toThrow("Provider host not allowed");

    await expect(
      providerJson(
        "https://evil.example.com/v21.0/123/messages",
        { method: "POST" },
        SOCIAL_PROVIDER_HOST_ALLOWLIST.discord,
      ),
    ).rejects.toThrow("Provider host not allowed");
  });

  it("builds provider requests for WhatsApp, SMS, and Discord and rejects path traversal IDs", () => {
    const waReq = buildSocialProviderRequest({
      channel: "whatsapp",
      integrationId: "integration_01h455vb4pex5vsknk084sn02q",
      threadKey: "14155550123",
      content: "Hello from support",
      config: { externalAccountId: "1029384756" },
      secrets: { accessToken: "meta-token" },
    });
    expect("url" in waReq).toBe(true);
    if ("url" in waReq) {
      expect(waReq.url).toBe(
        "https://graph.facebook.com/v21.0/1029384756/messages",
      );
      expect(waReq.hostAllowlist).toBe(SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp);
    }

    const smsReq = buildSocialProviderRequest({
      channel: "sms",
      integrationId: "integration_01h455vb4pex5vsknk084sn02q",
      threadKey: "+14155550123",
      content: "SMS reply",
      config: { externalAccountId: "AC12345", phoneNumber: "+14155550199" },
      secrets: { authToken: "twilio-tok" },
    });
    expect("url" in smsReq).toBe(true);
    if ("url" in smsReq) {
      expect(smsReq.url).toBe(
        "https://api.twilio.com/2010-04-01/Accounts/AC12345/Messages.json",
      );
    }

    for (const traversal of [".", "..", "../../admin/steal", "foo.bar"]) {
      const badDiscord = buildSocialProviderRequest({
        channel: "discord",
        integrationId: "integration_01h455vb4pex5vsknk084sn02q",
        threadKey: traversal,
        content: "hi",
        config: {},
        secrets: { botToken: "bot-tok" },
      });
      expect("error" in badDiscord).toBe(true);

      const badWa = buildSocialProviderRequest({
        channel: "whatsapp",
        integrationId: "integration_01h455vb4pex5vsknk084sn02q",
        threadKey: "14155550123",
        content: "hi",
        config: { externalAccountId: traversal },
        secrets: { accessToken: "meta-tok" },
      });
      expect("error" in badWa).toBe(true);
    }
  });
});

describe("runSocialDeliveryJob 3-phase boundary, leaseToken, fallback & sanitization", () => {
  const MSG_ID = "conversation_msg_01h455vb4pex5vsknk084sn02q";
  const CONV_ID = "conversation_01h455vb4pex5vsknk084sn02q";
  const INT_ID = "integration_01h455vb4pex5vsknk084sn02q";

  const makeJob = (
    payload: Record<string, unknown>,
    leaseToken = "lease-tok-abc",
  ): JobQueueRow =>
    ({
      id: 42n,
      jobId: "job_01h455vb4pex5vsknk084sn02q",
      workspaceId: "ws_test",
      queue: "quills.webhook",
      payload,
      dedupeKey: "dk_1",
      status: "running",
      attempts: 1,
      maxAttempts: 3,
      runAt: new Date(),
      leaseToken,
      lockedUntil: new Date(Date.now() + 60_000),
      lockedBy: "worker",
      startedAt: new Date(),
      finishedAt: null,
      lastError: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }) as JobQueueRow;

  const makeMockDb = (selectQueue: unknown[][]) => {
    let idx = 0;
    const updates: Array<Record<string, unknown>> = [];
    const db = {
      select: () => {
        const rows = selectQueue[idx++] ?? [];
        const chain = {
          from: () => chain,
          innerJoin: () => chain,
          leftJoin: () => chain,
          where: () => chain,
          limit: async () => rows,
        };
        return chain;
      },
      update: () => ({
        set: (values: Record<string, unknown>) => {
          updates.push(values);
          return { where: async () => [] };
        },
      }),
    };
    return { db: db as unknown as Database, updates };
  };

  afterEach(() => {
    delete jobOverrides.withQuillsSystemWorkspace;
    delete jobOverrides.loadEvent;
    delete jobOverrides.finishQuillsJob;
    delete jobOverrides.claimDelivery;
    delete jobOverrides.settleDelivery;
  });

  it("passes job.leaseToken when eventId is missing", async () => {
    const { db } = makeMockDb([]);
    const finishSpy = vi.fn(async () => {});
    jobOverrides.withQuillsSystemWorkspace = async (_ws, fn) => fn(db);
    jobOverrides.finishQuillsJob = finishSpy;

    await runSocialDeliveryJob("ws_test", makeJob({}, "lease-missing-ev"));
    expect(finishSpy).toHaveBeenCalledTimes(1);
    expect(finishSpy).toHaveBeenCalledWith(db, 42n, "lease-missing-ev");
  });

  it("resolves fallback conversationId, commits claim in Tx 1 BEFORE HTTP, settles in Tx 2, and finishes with leaseToken in Tx 3", async () => {
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ??=
      "0123456789abcdef".repeat(4);
    const trace: string[] = [];
    let inTx = false;
    const { db } = makeMockDb([
      // 1) resolveConversationIdForMessage fallback query
      [{ conversationId: CONV_ID }],
      // 2) resolveDeliveryTarget join query
      [
        {
          content: "Order shipped!",
          deletedAt: null,
          senderType: "agent",
          isInternal: false,
          channel: "whatsapp",
          threadKey: "14155550123",
          accountConfig: { integrationId: INT_ID },
          accountDeletedAt: null,
        },
      ],
      // 3) loadActiveIntegration query
      [
        {
          id: INT_ID,
          config: { externalAccountId: "1029384756" },
          secrets: sealCredentials({ accessToken: "wa-live-token" }),
        },
      ],
    ]);

    let txCount = 0;
    jobOverrides.withQuillsSystemWorkspace = async (_ws, fn) => {
      const id = ++txCount;
      trace.push(`tx${id}:start`);
      inTx = true;
      try {
        return await fn(db);
      } finally {
        inTx = false;
        trace.push(`tx${id}:commit`);
      }
    };
    jobOverrides.loadEvent = async () => ({
      id: "ev_1",
      entityId: MSG_ID,
      payload: {}, // conversationId intentionally absent -> triggers DB fallback
    });
    jobOverrides.claimDelivery = async () => {
      trace.push("claimDelivery");
      return "send";
    };
    jobOverrides.settleDelivery = async (_db, _key, outcome) => {
      trace.push(`settleDelivery:${outcome}`);
    };
    const finishSpy = vi.fn(async () => {
      trace.push("finishQuillsJob");
    });
    jobOverrides.finishQuillsJob = finishSpy;

    const mockFetchJson = vi.fn(async () => {
      expect(inTx).toBe(false);
      trace.push("http:providerJson");
      return { messages: [{ id: "wamid.tx_1" }] };
    });

    await runSocialDeliveryJob(
      "ws_test",
      makeJob({ eventId: "ev_1" }, "lease-3phase"),
      {
        fetchJson: mockFetchJson as typeof providerJson,
      },
    );

    expect(trace).toEqual([
      "tx1:start",
      "claimDelivery",
      "tx1:commit",
      "http:providerJson",
      "tx2:start",
      "settleDelivery:completed",
      "tx2:commit",
      "tx3:start",
      "finishQuillsJob",
      "tx3:commit",
    ]);
    expect(finishSpy).toHaveBeenCalledWith(
      db,
      42n,
      "lease-3phase",
      undefined,
      false,
    );
  });

  it("marks uncertain outcomes as permanent=true with job.leaseToken and sanitizes non-ProviderCallError metadata", async () => {
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ??=
      "0123456789abcdef".repeat(4);
    const { db } = makeMockDb([
      [
        {
          content: "Retry check",
          deletedAt: null,
          senderType: "agent",
          isInternal: false,
          channel: "whatsapp",
          threadKey: "14155550123",
          accountConfig: { integrationId: INT_ID },
          accountDeletedAt: null,
        },
      ],
      [
        {
          id: INT_ID,
          config: { externalAccountId: "1029384756" },
          secrets: sealCredentials({ accessToken: "wa-live-token" }),
        },
      ],
    ]);

    jobOverrides.withQuillsSystemWorkspace = async (_ws, fn) => fn(db);
    jobOverrides.loadEvent = async () => ({
      id: "ev_2",
      entityId: MSG_ID,
      payload: { conversationId: CONV_ID },
    });
    jobOverrides.claimDelivery = async () => "send";
    const settleSpy = vi.fn(async () => {});
    jobOverrides.settleDelivery = settleSpy;
    const finishSpy = vi.fn(async () => {});
    jobOverrides.finishQuillsJob = finishSpy;

    await runSocialDeliveryJob(
      "ws_test",
      makeJob({ eventId: "ev_2" }, "lease-uncertain"),
      {
        fetchJson: (async () => {
          throw new ProviderCallError(503);
        }) as typeof providerJson,
      },
    );

    expect(settleSpy).toHaveBeenCalledWith(
      db,
      `social:whatsapp:${MSG_ID}`,
      "uncertain",
    );
    expect(finishSpy).toHaveBeenCalledWith(
      db,
      42n,
      "lease-uncertain",
      expect.stringContaining("uncertain"),
      true,
    );

    // Non-ProviderCallError must store sanitized "Delivery blocked" rather than raw internal error text.
    const { db: db2, updates } = makeMockDb([]);
    jobOverrides.settleDelivery = vi.fn(async () => {});
    const res = await settleSocialDeliveryOutcome(
      db2,
      {
        key: `social:whatsapp:${MSG_ID}`,
        messageId: MSG_ID as never,
        target: {
          channel: "whatsapp",
          integrationId: INT_ID as never,
          threadKey: "14155550123",
          content: "hi",
          config: {},
          secrets: {},
        },
        request: {
          url: "https://graph.facebook.com/v21.0/1/messages",
          hostAllowlist: SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp,
          init: { method: "POST", headers: {}, body: "{}" },
        },
      },
      {
        ok: false,
        error: new Error("ECONNREFUSED 10.0.0.5:443 internal-secret-host"),
      },
    );
    expect(res).toEqual({ status: "failed", error: "Delivery blocked" });
    expect(updates).toHaveLength(1);
    const { params } = new PgDialect().sqlToQuery(updates[0]!.metadata as SQL);
    const serialized = JSON.stringify(params);
    expect(serialized).toContain("Delivery blocked");
    expect(serialized).not.toContain("internal-secret-host");
  });
});

const dbUrl = process.env.QUILLS_TEST_DATABASE_URL;
const h = harness("socialdeliv");

describe.skipIf(!dbUrl)(
  "deliverSocialChannelReply idempotency & metadata settlement",
  () => {
    beforeAll(async () => {
      process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ??=
        "0123456789abcdef".repeat(4);
      pool = new Pool({ connectionString: dbUrl, max: 6 });
      await h.start(pool, dbUrl!);
    }, 120_000);

    afterAll(async () => {
      await h.stop();
      await pool?.end();
    });

    it("claims delivery idempotently, sends once via allowlisted host, and records channelDelivery metadata", async () => {
      const seeded = await h.system(h.a, async (db) => {
        const [team] = await db
          .insert(teams)
          .values({ name: "Support", isDefault: true })
          .returning({ id: teams.id });
        const [intRow] = await db
          .insert(integrations)
          .values({
            integrationType: "whatsapp",
            status: "active",
            config: { enabled: true, externalAccountId: "1029384756" },
            secrets: sealCredentials({ accessToken: "wa-live-token" }),
          })
          .returning({ id: integrations.id });
        const [acct] = await db
          .insert(channelAccounts)
          .values({
            owningTeamId: team!.id,
            channel: "whatsapp",
            role: "connection",
            config: { integrationId: intRow!.id },
          })
          .returning({ id: channelAccounts.id });
        const [visitor] = await db
          .insert(principal)
          .values({
            role: "user",
            type: "anonymous",
            displayName: "14155550123",
            createdAt: new Date(),
          })
          .returning({ id: principal.id });
        const [conv] = await db
          .insert(conversations)
          .values({
            visitorPrincipalId: visitor!.id,
            channel: "whatsapp",
            source: "whatsapp",
            channelAccountId: acct!.id,
          })
          .returning({ id: conversations.id });
        await db.insert(channelThreads).values({
          channelAccountId: acct!.id,
          externalThreadKey: "14155550123",
          conversationId: conv!.id,
        });
        const [msg] = await db
          .insert(conversationMessages)
          .values({
            conversationId: conv!.id,
            senderType: "agent",
            content: "Your order has shipped!",
            isInternal: false,
          })
          .returning({ id: conversationMessages.id });
        return { conversationId: conv!.id, messageId: msg!.id };
      });

      const mockFetchJson = vi.fn(
        async (_url: string, _init?: unknown, hosts?: RegExp) => {
          expect(hosts).toBe(SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp);
          return { messages: [{ id: "wamid.out_1" }] };
        },
      );

      const first = await h.system(h.a, (db) =>
        deliverSocialChannelReply(
          db,
          {
            workspaceId: h.a,
            conversationId: seeded.conversationId,
            messageId: seeded.messageId,
          },
          { fetchJson: mockFetchJson as typeof providerJson },
        ),
      );
      expect(first).toEqual({ status: "sent", externalId: "wamid.out_1" });
      expect(mockFetchJson).toHaveBeenCalledTimes(1);

      // Second invocation must be a no-op via hook_deliveries claimDelivery.
      const second = await h.system(h.a, (db) =>
        deliverSocialChannelReply(
          db,
          {
            workspaceId: h.a,
            conversationId: seeded.conversationId,
            messageId: seeded.messageId,
          },
          { fetchJson: mockFetchJson as typeof providerJson },
        ),
      );
      expect(second).toEqual({ status: "already_sent" });
      expect(mockFetchJson).toHaveBeenCalledTimes(1);

      // Verify metadata.channelDelivery updated on message row.
      await h.system(h.a, async (db) => {
        const [msg] = await db
          .select({ metadata: conversationMessages.metadata })
          .from(conversationMessages)
          .where(eq(conversationMessages.id, seeded.messageId));
        expect(msg?.metadata?.channelDelivery).toMatchObject({
          status: "sent",
          channel: "whatsapp",
          externalId: "wamid.out_1",
        });
      });
    });
  },
);
