import { getTableName } from "drizzle-orm";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  checkAiReplyQuota,
  getPlanAiReplyLimit,
  getPlanMemberLimit,
  hasPlanTier,
  planSatisfiesTier,
} from "../../../apps/api/src/billing/controllers/ai-quota";

const CLOUD_KEYS = [
  "KANEO_CLOUD",
  "CREEM_API_KEY",
  "CREEM_WEBHOOK_SECRET",
  "CREEM_PRODUCT_STARTER_MONTHLY",
  "CREEM_PRODUCT_GROWTH_MONTHLY",
  "CREEM_PRODUCT_BUSINESS_MONTHLY",
  "CREEM_PRODUCT_AI_REPLIES_1000",
];

let savedEnv: Record<string, string | undefined>;

beforeEach(() => {
  savedEnv = {};
  for (const key of CLOUD_KEYS) {
    savedEnv[key] = process.env[key];
  }
  process.env.KANEO_CLOUD = "true";
  process.env.CREEM_API_KEY = "creem_key";
  process.env.CREEM_WEBHOOK_SECRET = "creem_secret";
  process.env.CREEM_PRODUCT_AI_REPLIES_1000 = "prod_ai_pack_1000";
});

afterEach(() => {
  for (const key of CLOUD_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
});

type FakeBillingRow = {
  id: string;
  workspaceId: string;
  foundingFree: boolean;
  plan: string | null;
  status: string | null;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
  creemCustomerId: string | null;
  aiReplyCredits: number;
};

/** In-memory Drizzle-like double enforcing atomic conditional credit updates and unique event/ledger keys. */
function createFakeBillingDb(initial: FakeBillingRow) {
  const row: FakeBillingRow = { ...initial };
  const events = new Set<string>();
  const ledger = new Map<
    string,
    {
      workspaceId: string;
      delta: number;
      reason: string;
      externalEventId: string;
    }
  >();
  let updateCalls = 0;

  const tableNameOf = (table: unknown) => {
    try {
      return getTableName(table as never);
    } catch {
      return "";
    }
  };

  const tx = {
    select: () => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () =>
            tableNameOf(table) === "workspace_billing" ? [{ ...row }] : [],
        }),
      }),
    }),
    insert: (table: unknown) => ({
      values: (vals: Record<string, unknown>) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            const name = tableNameOf(table);
            if (name === "billing_event") {
              const id = String(vals.id);
              if (events.has(id)) return [];
              events.add(id);
              return [{ id }];
            }
            if (name === "billing_ai_credit_ledger") {
              const extId = String(vals.externalEventId);
              if (ledger.has(extId)) return [];
              ledger.set(extId, {
                workspaceId: String(vals.workspaceId),
                delta: Number(vals.delta),
                reason: String(vals.reason),
                externalEventId: extId,
              });
              return [{ id: `led_${ledger.size}` }];
            }
            return [];
          },
        }),
        onConflictDoUpdate: async () => [],
      }),
    }),
    update: (table: unknown) => ({
      set: (vals: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => {
            updateCalls += 1;
            if (tableNameOf(table) !== "workspace_billing") return [];
            if ("aiReplyCredits" in vals) {
              // Distinguish decrement (-1 from consumeOverageCredit) vs increment (+N from webhook pack).
              const expr = vals.aiReplyCredits as { queryChunks?: unknown[] };
              const chunks = Array.isArray(expr?.queryChunks)
                ? expr.queryChunks
                : [];
              const rawSql = chunks
                .map((c) =>
                  typeof c === "object" && c && "value" in c
                    ? String((c as { value: unknown }).value)
                    : String(c),
                )
                .join("");
              if (rawSql.includes("- 1")) {
                if (row.aiReplyCredits <= 0) return [];
                row.aiReplyCredits -= 1;
                return [{ aiReplyCredits: row.aiReplyCredits }];
              }
              const added = chunks.find((c) => typeof c === "number");
              if (typeof added === "number") {
                row.aiReplyCredits += added;
              }
              return [{ id: row.id, aiReplyCredits: row.aiReplyCredits }];
            }
            return [{ id: row.id }];
          },
        }),
      }),
    }),
    transaction: async <T>(fn: (t: typeof tx) => Promise<T>) => fn(tx),
  };

  return {
    db: tx as never,
    row,
    events,
    ledger,
    getUpdateCalls: () => updateCalls,
  };
}

describe("plan limits (AI replies and members)", () => {
  it("returns exact monthly AI reply limits for current, legacy, and unlimited plans", () => {
    expect(getPlanAiReplyLimit("starter", false, true)).toBe(1_000);
    expect(getPlanAiReplyLimit("growth", false, true)).toBe(5_000);
    expect(getPlanAiReplyLimit("business", false, true)).toBe(20_000);
    expect(getPlanAiReplyLimit("personal", false, true)).toBe(1_000);
    expect(getPlanAiReplyLimit("team", false, true)).toBe(5_000);
    expect(getPlanAiReplyLimit(null, false, true)).toBe(1_000);
    expect(getPlanAiReplyLimit("enterprise", false, true)).toBeNull();
    expect(getPlanAiReplyLimit("starter", true, true)).toBeNull();
    expect(getPlanAiReplyLimit("starter", false, false)).toBeNull();
  });

  it("returns 2 included members for starter/personal and unlimited (null) for others", () => {
    expect(getPlanMemberLimit("starter", false, true)).toBe(2);
    expect(getPlanMemberLimit("personal", false, true)).toBe(2);
    expect(getPlanMemberLimit("growth", false, true)).toBeNull();
    expect(getPlanMemberLimit("team", false, true)).toBeNull();
    expect(getPlanMemberLimit("business", false, true)).toBeNull();
    expect(getPlanMemberLimit("enterprise", false, true)).toBeNull();
    expect(getPlanMemberLimit("starter", true, true)).toBeNull();
    expect(getPlanMemberLimit("starter", false, false)).toBeNull();
  });

  it("evaluates tier hierarchy accurately", async () => {
    expect(planSatisfiesTier("starter", "starter", false, true)).toBe(true);
    expect(planSatisfiesTier("starter", "growth", false, true)).toBe(false);
    expect(planSatisfiesTier("personal", "growth", false, true)).toBe(false);
    expect(planSatisfiesTier("team", "growth", false, true)).toBe(true);
    expect(planSatisfiesTier("team", "business", false, true)).toBe(false);
    expect(planSatisfiesTier("business", "growth", false, true)).toBe(true);
    expect(planSatisfiesTier("business", "business", false, true)).toBe(true);
    expect(planSatisfiesTier("starter", "business", true, true)).toBe(true);
    expect(planSatisfiesTier("starter", "business", false, false)).toBe(true);

    const activeGrowth = createFakeBillingDb({
      id: "wb_1",
      workspaceId: "ws_1",
      foundingFree: false,
      plan: "growth",
      status: "active",
      currentPeriodEnd: null,
      trialEndsAt: null,
      creemCustomerId: "cus_1",
      aiReplyCredits: 0,
    });
    expect(await hasPlanTier("ws_1", "starter", activeGrowth.db)).toBe(true);
    expect(await hasPlanTier("ws_1", "growth", activeGrowth.db)).toBe(true);
    expect(await hasPlanTier("ws_1", "business", activeGrowth.db)).toBe(false);

    const expiredBusiness = createFakeBillingDb({
      id: "wb_2",
      workspaceId: "ws_2",
      foundingFree: false,
      plan: "business",
      status: "expired",
      currentPeriodEnd: new Date(Date.now() - 60_000),
      trialEndsAt: new Date(Date.now() - 60_000),
      creemCustomerId: "cus_2",
      aiReplyCredits: 0,
    });
    expect(await hasPlanTier("ws_2", "starter", expiredBusiness.db)).toBe(
      false,
    );
  });
});

describe("checkAiReplyQuota (BYOK exemption + atomic overage credit consumption)", () => {
  it("always exempts BYOK without touching DB or consuming credits", async () => {
    const fake = createFakeBillingDb({
      id: "wb_byok",
      workspaceId: "ws_byok",
      foundingFree: false,
      plan: "starter",
      status: "active",
      currentPeriodEnd: null,
      trialEndsAt: null,
      creemCustomerId: null,
      aiReplyCredits: 5,
    });

    const result = await checkAiReplyQuota(
      {
        workspaceId: "ws_byok",
        usedThisMonth: 999_999,
        isByok: true,
        consume: true,
      },
      fake.db,
    );

    expect(result).toEqual({
      allowed: true,
      byokExempt: true,
      source: "byok",
      remaining: null,
    });
    expect(fake.row.aiReplyCredits).toBe(5);
    expect(fake.getUpdateCalls()).toBe(0);
  });

  it("allows within monthly included limit without consuming overage credits", async () => {
    const fake = createFakeBillingDb({
      id: "wb_inc",
      workspaceId: "ws_inc",
      foundingFree: false,
      plan: "starter",
      status: "active",
      currentPeriodEnd: null,
      trialEndsAt: null,
      creemCustomerId: null,
      aiReplyCredits: 1_000,
    });

    const result = await checkAiReplyQuota(
      {
        workspaceId: "ws_inc",
        usedThisMonth: 999,
        isByok: false,
        consume: true,
      },
      fake.db,
    );

    expect(result).toEqual({
      allowed: true,
      byokExempt: false,
      source: "included",
      remaining: 0,
    });
    expect(fake.row.aiReplyCredits).toBe(1_000);
    expect(fake.getUpdateCalls()).toBe(0);
  });

  it("peeks overage credits without decrementing when consume is false, and atomically consumes when consume is true", async () => {
    const fake = createFakeBillingDb({
      id: "wb_ov",
      workspaceId: "ws_ov",
      foundingFree: false,
      plan: "starter",
      status: "active",
      currentPeriodEnd: null,
      trialEndsAt: null,
      creemCustomerId: null,
      aiReplyCredits: 2,
    });

    const peek = await checkAiReplyQuota(
      {
        workspaceId: "ws_ov",
        usedThisMonth: 1_000,
        isByok: false,
        consume: false,
      },
      fake.db,
    );
    expect(peek).toEqual({
      allowed: true,
      byokExempt: false,
      source: "overage",
      remaining: 2,
    });
    expect(fake.row.aiReplyCredits).toBe(2);
    expect(fake.getUpdateCalls()).toBe(0);

    const first = await checkAiReplyQuota(
      {
        workspaceId: "ws_ov",
        usedThisMonth: 1_000,
        isByok: false,
        consume: true,
      },
      fake.db,
    );
    expect(first).toEqual({
      allowed: true,
      byokExempt: false,
      source: "overage",
      remaining: 1,
    });
    expect(fake.row.aiReplyCredits).toBe(1);

    const second = await checkAiReplyQuota(
      {
        workspaceId: "ws_ov",
        usedThisMonth: 1_001,
        isByok: false,
        consume: true,
      },
      fake.db,
    );
    expect(second).toEqual({
      allowed: true,
      byokExempt: false,
      source: "overage",
      remaining: 0,
    });
    expect(fake.row.aiReplyCredits).toBe(0);

    const exhausted = await checkAiReplyQuota(
      {
        workspaceId: "ws_ov",
        usedThisMonth: 1_002,
        isByok: false,
        consume: true,
      },
      fake.db,
    );
    expect(exhausted).toEqual({
      allowed: false,
      byokExempt: false,
      source: "exhausted",
      remaining: 0,
      reason: "ai_reply_quota_exceeded",
    });
    expect(fake.row.aiReplyCredits).toBe(0);
  });
});

describe("idempotent Creem AI replies pack webhook crediting", () => {
  it("credits +1,000 AI replies once and ignores duplicate deliveries", async () => {
    const fake = createFakeBillingDb({
      id: "wb_pack",
      workspaceId: "ws_pack",
      foundingFree: false,
      plan: "growth",
      status: "active",
      currentPeriodEnd: null,
      trialEndsAt: null,
      creemCustomerId: "cus_pack",
      aiReplyCredits: 250,
    });

    vi.resetModules();
    vi.doMock("../../../apps/api/src/database", () => ({
      default: fake.db,
    }));
    const { default: handleWebhook } =
      await import("../../../apps/api/src/billing/controllers/handle-webhook");

    const event = {
      id: "evt_pack_001",
      type: "checkout.completed",
      data: {
        id: "chk_pack_001",
        product: { id: "prod_ai_pack_1000" },
        customer: { id: "cus_pack" },
        metadata: { workspaceId: "ws_pack", kind: "ai_replies_1000" },
      },
    };

    const first = await handleWebhook(event);
    expect(first).toEqual({ processed: true, duplicate: false });
    expect(fake.row.aiReplyCredits).toBe(1_250);
    expect(fake.row.plan).toBe("growth");
    expect(fake.row.status).toBe("active");
    expect(fake.ledger.get("evt_pack_001")).toEqual({
      workspaceId: "ws_pack",
      delta: 1_000,
      reason: "creem_ai_replies_1000",
      externalEventId: "evt_pack_001",
    });

    // Duplicate delivery with same event ID must be a no-op
    const second = await handleWebhook(event);
    expect(second).toEqual({ processed: false, duplicate: true });
    expect(fake.row.aiReplyCredits).toBe(1_250);

    // Event without outer event.id still deduplicates via checkout:<id> in the ledger
    const noIdFirst = await handleWebhook({
      type: "checkout.completed",
      data: {
        id: "chk_pack_002",
        product: { id: "prod_ai_pack_1000" },
        units: 2,
        metadata: { workspaceId: "ws_pack" },
      },
    });
    expect(noIdFirst).toEqual({ processed: true, duplicate: false });
    expect(fake.row.aiReplyCredits).toBe(3_250);

    const noIdRetry = await handleWebhook({
      type: "checkout.completed",
      data: {
        id: "chk_pack_002",
        product: { id: "prod_ai_pack_1000" },
        units: 2,
        metadata: { workspaceId: "ws_pack" },
      },
    });
    expect(noIdRetry).toEqual({ processed: false, duplicate: true });
    expect(fake.row.aiReplyCredits).toBe(3_250);

    vi.doUnmock("../../../apps/api/src/database");
  });
});

describe("getWorkspaceBilling aiReplies.used and aiCreditLedger", () => {
  it("returns monthly non-BYOK aiReplies.used and up to 10 newest aiCreditLedger rows", async () => {
    const ledgerRows = Array.from({ length: 12 }, (_, idx) => ({
      id: `led_${idx + 1}`,
      delta: 1_000,
      reason: "creem_ai_replies_1000",
      referenceId: idx === 0 ? null : `evt_${idx + 1}`,
      createdAt: new Date(Date.UTC(2026, 11, 14 - idx, 12, 0, 0)),
    }));
    const billingRow = {
      id: "wb_meter",
      workspaceId: "ws_meter",
      foundingFree: false,
      trialEndsAt: null,
      creemCustomerId: "cus_meter",
      creemSubscriptionId: "sub_meter",
      creemProductId: "prod_growth",
      plan: "growth",
      billingInterval: "monthly",
      status: "active",
      seats: 4,
      aiReplyCredits: 1_500,
      currentPeriodEnd: new Date("2026-12-31T23:59:59.000Z"),
      canceledAt: null,
    };
    let capturedLedgerLimit: number | undefined;
    const mockDb = {
      select: () => ({
        from: (table: unknown) => {
          const name = getTableName(table as never);
          if (name === "workspace_billing") {
            return { where: async () => [billingRow] };
          }
          if (name === "billing_ai_credit_ledger") {
            return {
              where: () => ({
                orderBy: () => ({
                  limit: async (n: number) => {
                    capturedLedgerLimit = n;
                    return ledgerRows.slice(0, n);
                  },
                }),
              }),
            };
          }
          return { where: async () => [] };
        },
      }),
    };

    vi.resetModules();
    vi.doMock("../../../apps/api/src/database", () => ({ default: mockDb }));
    vi.doMock("../../../apps/api/src/database/quills/client", () => ({
      QuillsWorkspaceUnavailable: class extends Error {},
      withQuillsWorkspace: async (
        _ctx: unknown,
        fn: (quillsDb: unknown) => Promise<unknown>,
      ) =>
        fn({
          select: () => ({
            from: () => ({
              limit: async () => [{ providerSecrets: null }],
              where: async () => [{ n: 347 }],
            }),
          }),
        }),
    }));

    const [{ default: getWorkspaceBilling }, { workspaceBillingSchema }] =
      await Promise.all([
        import("../../../apps/api/src/billing/controllers/get-workspace-billing"),
        import("../../../apps/api/src/billing/response"),
      ]);

    const result = await getWorkspaceBilling("ws_meter", "user_owner");
    expect(capturedLedgerLimit).toBe(10);
    expect(result.aiReplies).toEqual({
      included: 5_000,
      used: 347,
      overageRemaining: 1_500,
      byokExempt: false,
    });
    expect(result.aiCreditLedger).toHaveLength(10);
    expect(result.aiCreditLedger[0]).toEqual({
      id: "led_1",
      delta: 1_000,
      reason: "creem_ai_replies_1000",
      referenceId: null,
      createdAt: ledgerRows[0]!.createdAt,
    });
    expect(result.aiCreditLedger[1]?.referenceId).toBe("evt_2");
    expect(workspaceBillingSchema.safeParse(result).success).toBe(true);

    vi.doUnmock("../../../apps/api/src/database");
    vi.doUnmock("../../../apps/api/src/database/quills/client");
  });

  it("resolves plan display allowance in demo preview when billing is disabled while keeping quota enforcement unlimited", async () => {
    delete process.env.KANEO_CLOUD;
    delete process.env.CREEM_API_KEY;
    delete process.env.CREEM_WEBHOOK_SECRET;

    const makeMockDb = (plan: string | null) => ({
      select: () => ({
        from: (table: unknown) => {
          const name = getTableName(table as never);
          if (name === "workspace_billing") {
            return {
              where: async () => [
                {
                  id: "wb_demo",
                  workspaceId: "ws_demo",
                  foundingFree: false,
                  trialEndsAt: null,
                  creemCustomerId: null,
                  creemSubscriptionId: null,
                  creemProductId: null,
                  plan,
                  billingInterval: plan ? "monthly" : null,
                  status: plan ? "active" : null,
                  seats: 8,
                  aiReplyCredits: 1_500,
                  currentPeriodEnd: null,
                  canceledAt: null,
                },
              ],
            };
          }
          if (name === "billing_ai_credit_ledger") {
            return {
              where: () => ({
                orderBy: () => ({
                  limit: async () => [],
                }),
              }),
            };
          }
          return { where: async () => [] };
        },
      }),
    });

    vi.resetModules();
    vi.doMock("../../../apps/api/src/database", () => ({
      default: makeMockDb("growth"),
    }));
    vi.doMock("../../../apps/api/src/database/quills/client", () => ({
      QuillsWorkspaceUnavailable: class extends Error {},
      withQuillsWorkspace: async (
        _ctx: unknown,
        fn: (quillsDb: unknown) => Promise<unknown>,
      ) =>
        fn({
          select: () => ({
            from: () => ({
              limit: async () => [{ providerSecrets: null }],
              where: async () => [{ n: 17 }],
            }),
          }),
        }),
    }));

    const [{ default: getWorkspaceBilling }, { workspaceBillingSchema }] =
      await Promise.all([
        import("../../../apps/api/src/billing/controllers/get-workspace-billing"),
        import("../../../apps/api/src/billing/response"),
      ]);

    const demoGrowth = await getWorkspaceBilling("ws_demo", "user_owner");
    expect(demoGrowth.billingEnabled).toBe(false);
    expect(demoGrowth.aiReplies).toEqual({
      included: 5_000,
      used: 17,
      overageRemaining: 1_500,
      byokExempt: false,
    });
    expect(workspaceBillingSchema.safeParse(demoGrowth).success).toBe(true);

    // Enforcement stays unlimited when billing is disabled even with high usage
    const quota = await checkAiReplyQuota({
      workspaceId: "ws_demo",
      usedThisMonth: 999_999,
      isByok: false,
      consume: true,
    });
    expect(quota).toEqual({
      allowed: true,
      byokExempt: false,
      source: "unlimited",
      remaining: null,
    });

    // Without a populated plan and with billing disabled, included remains null
    vi.resetModules();
    vi.doMock("../../../apps/api/src/database", () => ({
      default: makeMockDb(null),
    }));
    vi.doMock("../../../apps/api/src/database/quills/client", () => ({
      QuillsWorkspaceUnavailable: class extends Error {},
      withQuillsWorkspace: async (
        _ctx: unknown,
        fn: (quillsDb: unknown) => Promise<unknown>,
      ) =>
        fn({
          select: () => ({
            from: () => ({
              limit: async () => [{ providerSecrets: null }],
              where: async () => [{ n: 0 }],
            }),
          }),
        }),
    }));
    const { default: getWorkspaceBillingNoPlan } =
      await import("../../../apps/api/src/billing/controllers/get-workspace-billing");
    const noPlan = await getWorkspaceBillingNoPlan("ws_demo", "user_owner");
    expect(noPlan.billingEnabled).toBe(false);
    expect(noPlan.aiReplies.included).toBeNull();

    vi.doUnmock("../../../apps/api/src/database");
    vi.doUnmock("../../../apps/api/src/database/quills/client");
  });
});
