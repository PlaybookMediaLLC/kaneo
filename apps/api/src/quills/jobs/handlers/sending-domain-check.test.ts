import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { settings } from "../../../database/quills/schema/auth";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../../database/quills/schema/channel-accounts";
import { teams } from "../../../database/quills/schema/teams";
import * as kaneo from "../../../database/schema";
import {
  assertPublicSmtpHost,
  normalizeDkimSelector,
  normalizeSendingDomain,
} from "../../support/sending-domain-helpers";
import { harness } from "./harness.fixture";
import { resolveWorkspaceMailContext } from "./mail-sender";
import {
  buildInitialSendingDomainRecords,
  queueDueSendingDomainChecks,
  runSendingDomainCheck,
  type DnsLookupAdapter,
} from "./sending-domain-check";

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

const url = process.env.QUILLS_TEST_DATABASE_URL;

function eno(code: string): NodeJS.ErrnoException {
  const err = new Error(code) as NodeJS.ErrnoException;
  err.code = code;
  return err;
}

describe("sending-domain helpers", () => {
  it("rejects freemail and private SMTP hosts", () => {
    expect(normalizeSendingDomain("Mail.Acme.Example.")).toBe(
      "mail.acme.example",
    );
    expect(() => normalizeSendingDomain("gmail.com")).toThrow();
    expect(normalizeDkimSelector("S1")).toBe("s1");
    expect(() => normalizeDkimSelector("bad selector!")).toThrow();
    expect(assertPublicSmtpHost("smtp.example.com")).toBe("smtp.example.com");
    for (const bad of [
      "localhost",
      "127.0.0.1",
      "169.254.169.254",
      "10.0.0.5",
      "::1",
    ]) {
      expect(() => assertPublicSmtpHost(bad)).toThrow();
    }
  });
});

describe.skipIf(!url)("sending-domain verification worker", () => {
  const env = harness("senddom");

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 6 });
    await env.start(pool, url!);
    for (const workspaceId of [env.a, env.b]) {
      await withQuillsSystemWorkspace(workspaceId, async (db) => {
        await db.update(settings).set({
          name: `Workspace ${workspaceId}`,
          showPoweredBy: workspaceId === env.a ? false : true,
          logoKey:
            workspaceId === env.a ? `quills/${workspaceId}/logo/abc.png` : null,
        });
      });
    }
  });

  afterAll(async () => {
    await env.stop();
    await pool.end();
  });

  it("verifies ownership + SPF + DKIM, handles doubled-name, timeouts, 24h demotion, cross-workspace 23505, and sender resolution", async () => {
    const domain = `mail-${Date.now().toString(36)}.example.test`;
    const seededA = await withQuillsSystemWorkspace(env.a, async (db) => {
      const [team] = await db
        .insert(teams)
        .values({ name: "Default", isDefault: true })
        .returning({ id: teams.id });
      const initialRecords = buildInitialSendingDomainRecords(domain, "s1");
      const [row] = await db
        .insert(emailSendingDomains)
        .values({
          owningTeamId: team!.id,
          domain,
          dkimSelector: "s1",
          dnsRecords: initialRecords,
          autoCheckUntil: new Date(Date.now() + 3600_000),
        })
        .returning();
      await db.insert(channelAccounts).values({
        owningTeamId: team!.id,
        role: "sending",
        address: `support@${domain}`,
        module: "support",
        sendingDomainId: row!.id,
      });
      return row!;
    });

    const ownershipToken = seededA.dnsRecords.find(
      (r) => r.purpose === "ownership",
    )!.value;

    // 1. Before verification, mail context falls back to platform sender (undefined) and respects white-label
    const beforeCtx = await withQuillsSystemWorkspace(env.a, (db) =>
      resolveWorkspaceMailContext(db, env.a, "support", {
        channelAccountId: null,
        assignedTeamId: null,
      }),
    );
    expect(beforeCtx.from).toBeUndefined();
    expect(beforeCtx.showPoweredBy).toBe(false);
    expect(beforeCtx.logoUrl).toContain("/branding/logo");

    // 2. Doubled-name detection when user accidentally appended domain twice
    const doubledDns: DnsLookupAdapter = {
      resolveTxt: async (host) => {
        if (host === `_quills-mail.${domain}.${domain}`)
          return [[ownershipToken]];
        throw eno("ENOTFOUND");
      },
      resolveCname: async () => {
        throw eno("ENOTFOUND");
      },
      resolveMx: async () => {
        throw eno("ENOTFOUND");
      },
    };
    await runSendingDomainCheck(env.a, seededA.id, doubledDns);
    const [afterDoubled] = await withQuillsSystemWorkspace(env.a, (db) =>
      db
        .select()
        .from(emailSendingDomains)
        .where(eq(emailSendingDomains.id, seededA.id)),
    );
    expect(afterDoubled?.status).toBe("pending");
    expect(
      afterDoubled?.dnsRecords.find((r) => r.purpose === "ownership")?.check
        ?.reason,
    ).toBe("doubled-name");

    // 3. Full ownership + SPF + DKIM pass -> verified
    const validDns: DnsLookupAdapter = {
      resolveTxt: async (host) => {
        if (host === `_quills-mail.${domain}`) return [[ownershipToken]];
        if (host === domain) return [["v=spf1 include:_spf.example.test ~all"]];
        if (host === `s1._domainkey.${domain}`)
          return [["v=DKIM1; k=rsa; p=MIGfMA0"]];
        throw eno("ENOTFOUND");
      },
      resolveCname: async () => {
        throw eno("ENOTFOUND");
      },
      resolveMx: async () => {
        throw eno("ENOTFOUND");
      },
    };
    await runSendingDomainCheck(env.a, seededA.id, validDns);
    const [verifiedA] = await withQuillsSystemWorkspace(env.a, (db) =>
      db
        .select()
        .from(emailSendingDomains)
        .where(eq(emailSendingDomains.id, seededA.id)),
    );
    expect(verifiedA?.status).toBe("verified");
    expect(verifiedA?.verifiedAt).not.toBeNull();

    // Unassigned conversation now resolves to verified custom support address
    const afterCtx = await withQuillsSystemWorkspace(env.a, (db) =>
      resolveWorkspaceMailContext(db, env.a, "support", {
        channelAccountId: null,
        assignedTeamId: null,
      }),
    );
    expect(afterCtx.from).toBe(`support@${domain}`);

    // 4. Cross-workspace claim hits 23505 -> cleanly marked failed/claimed_elsewhere
    const seededB = await withQuillsSystemWorkspace(env.b, async (db) => {
      const [team] = await db
        .insert(teams)
        .values({ name: "Default B", isDefault: true })
        .returning({ id: teams.id });
      const recs = buildInitialSendingDomainRecords(domain, "s1");
      const [row] = await db
        .insert(emailSendingDomains)
        .values({
          owningTeamId: team!.id,
          domain,
          dkimSelector: "s1",
          dnsRecords: recs,
          autoCheckUntil: new Date(Date.now() + 3600_000),
        })
        .returning();
      return row!;
    });
    const tokenB = seededB.dnsRecords.find(
      (r) => r.purpose === "ownership",
    )!.value;
    await runSendingDomainCheck(env.b, seededB.id, {
      ...validDns,
      resolveTxt: async (host) =>
        host === `_quills-mail.${domain}`
          ? [[tokenB]]
          : validDns.resolveTxt(host),
    });
    const [failedB] = await withQuillsSystemWorkspace(env.b, (db) =>
      db
        .select()
        .from(emailSendingDomains)
        .where(eq(emailSendingDomains.id, seededB.id)),
    );
    expect(failedB?.status).toBe("failed");
    expect(failedB?.failureReason).toBe("claimed_elsewhere");

    // 5. Transient timeout preserves verified status on Workspace A
    const timeoutDns: DnsLookupAdapter = {
      resolveTxt: async () => {
        throw eno("ETIMEOUT");
      },
      resolveCname: async () => {
        throw eno("ETIMEOUT");
      },
      resolveMx: async () => {
        throw eno("ETIMEOUT");
      },
    };
    await runSendingDomainCheck(env.a, seededA.id, timeoutDns);
    const [afterTimeout] = await withQuillsSystemWorkspace(env.a, (db) =>
      db
        .select()
        .from(emailSendingDomains)
        .where(eq(emailSendingDomains.id, seededA.id)),
    );
    expect(afterTimeout?.status).toBe("verified");

    // 6. Two-strike 24h demotion on answered missing DNS
    const missingDns: DnsLookupAdapter = {
      resolveTxt: async () => {
        throw eno("ENOTFOUND");
      },
      resolveCname: async () => {
        throw eno("ENOTFOUND");
      },
      resolveMx: async () => {
        throw eno("ENOTFOUND");
      },
    };
    await runSendingDomainCheck(env.a, seededA.id, missingDns);
    const [firstStrike] = await withQuillsSystemWorkspace(env.a, (db) =>
      db
        .select()
        .from(emailSendingDomains)
        .where(eq(emailSendingDomains.id, seededA.id)),
    );
    expect(firstStrike?.status).toBe("verified");
    expect(firstStrike?.failingSince).not.toBeNull();

    // Backdate failingSince > 24h and re-check -> demoted to failed, verifiedAt = null
    await withQuillsSystemWorkspace(env.a, (db) =>
      db
        .update(emailSendingDomains)
        .set({
          failingSince: new Date(Date.now() - 25 * 3600_000),
          lastCheckedAt: new Date(Date.now() - 25 * 3600_000),
        })
        .where(eq(emailSendingDomains.id, seededA.id)),
    );
    const queued = await withQuillsSystemWorkspace(env.a, (db) =>
      queueDueSendingDomainChecks(db),
    );
    expect(queued).toBe(1);

    await runSendingDomainCheck(env.a, seededA.id, missingDns);
    const [demoted] = await withQuillsSystemWorkspace(env.a, (db) =>
      db
        .select()
        .from(emailSendingDomains)
        .where(eq(emailSendingDomains.id, seededA.id)),
    );
    expect(demoted?.status).toBe("failed");
    expect(demoted?.verifiedAt).toBeNull();
    expect(demoted?.failureReason).toBe("dns_missing");
  });
});
