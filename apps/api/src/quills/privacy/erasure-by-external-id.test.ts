import { and, eq, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { principal, user } from "../../database/quills/schema/auth";
import { emailLog } from "../../database/quills/schema/email-log";
import { events } from "../../database/quills/schema/events";
import { kvStore, presenceStream } from "../../database/quills/schema/kv";
import { portalInvites } from "../../database/quills/schema/portal-invites";
import { privacyRequests } from "../../database/quills/schema/privacy";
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
import { enableWidget, signIdentity } from "../widget/seed.fixture";
import { portalLinkKey } from "../widget/portal-link";
import { getOrCreateDeletedPrincipal } from "./tombstone";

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
const exp = () => Math.floor(Date.now() / 1000) + 300;

async function callAdmin(
  workspace: string,
  path: string,
  body: unknown,
  testUser?: string,
) {
  const env = contractEnv();
  const res = await app.request(`/quills/${workspace}${path}`, {
    method: "POST",
    headers: {
      "x-test-user": testUser ?? env.owner,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function callPublic(
  method: string,
  workspace: string,
  path: string,
  options: { bearer?: string; body?: unknown; testUser?: string } = {},
) {
  const res = await app.request(`/quills-public/${workspace}${path}`, {
    method,
    headers: {
      ...(options.bearer && { authorization: `Bearer ${options.bearer}` }),
      ...(options.testUser && { "x-test-user": options.testUser }),
      ...(options.body !== undefined && {
        "content-type": "application/json",
      }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

describe.skipIf(!url)(
  "Quills GDPR erasure by externalId, kv_store scrub, and deadlock-free concurrency",
  () => {
    let secretA: string;

    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 10 });
      await startContract(pool, url!);
      const env = contractEnv();
      secretA = await enableWidget(env, env.a);
    }, 120_000);

    afterAll(async () => {
      await stopContract();
    });

    it("enforces cross-workspace isolation on /privacy/erasure/by-external-id", async () => {
      const env = contractEnv();
      const sharedExtId = `ext-iso-${Date.now()}`;
      const emailB = `iso-b-${Date.now()}@privacy.test`;

      await env.scoped(env.b, async (tx) => {
        const [u] = await tx
          .insert(user)
          .values({
            name: "Workspace B Customer",
            email: emailB,
            externalId: sharedExtId,
          })
          .returning({ id: user.id });
        await tx.insert(principal).values({
          userId: u!.id,
          type: "user",
          role: "user",
          displayName: "Workspace B Customer",
          contactEmail: emailB,
          createdAt: new Date(),
        });
      });

      const notFound = await callAdmin(
        env.a,
        "/privacy/erasure/by-external-id",
        { externalId: sharedExtId },
      );
      expect(notFound.status).toBe(404);

      const idemp = await callAdmin(env.a, "/privacy/erasure/by-external-id", {
        externalId: sharedExtId,
        idempotent: true,
      });
      expect(idemp.status).toBe(200);
      expect(idemp.body).toMatchObject({
        requestId: null,
        status: "already_erased",
        summary: null,
        completedAt: null,
        createdAt: null,
      });

      // Workspace B customer must remain intact.
      const stillInB = await env.scoped(env.b, (tx) =>
        tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.externalId, sharedExtId)),
      );
      expect(stillInB).toHaveLength(1);
    });

    it("scrubs tagged + legacy kv_store, presence_stream, DSAR access exports, and is idempotent without duplicate receipts/events", async () => {
      const env = contractEnv();
      const extId = `ext-full-${Date.now()}`;
      const email = `full-${Date.now()}@privacy.test`;
      const ssoToken = signIdentity(
        {
          sub: extId,
          email,
          name: "Full Scrub User",
          exp: exp(),
        },
        secretA,
      );

      const identified = await callPublic("POST", env.a, "/widget/identify", {
        body: { ssoToken },
      });
      expect(identified.status).toBe(200);
      const bearer = identified.body.sessionToken as string;
      expect(bearer).toBeTruthy();

      const sessionBefore = await callPublic("GET", env.a, "/widget/session", {
        bearer,
      });
      expect(sessionBefore.status).toBe(200);

      const seeded = await env.scoped(env.a, async (tx) => {
        const [u] = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.externalId, extId))
          .limit(1);
        const [p] = await tx
          .select({ id: principal.id })
          .from(principal)
          .where(eq(principal.userId, u!.id))
          .limit(1);
        const pid = p!.id;

        // Confirm mintWidgetSession stamped principal_id on kv_store!
        const taggedRows = await tx
          .select({ key: kvStore.key })
          .from(kvStore)
          .where(eq(kvStore.principalId, pid));
        expect(taggedRows.length).toBeGreaterThanOrEqual(1);

        // Insert presence_stream + legacy principal_id IS NULL kv_store rows + DSAR access requests.
        const expiresAt = new Date(Date.now() + 3_600_000);
        await tx.insert(presenceStream).values({
          workspaceKey: "_",
          principalId: pid,
          streamId: `stream-${Date.now()}`,
        });
        await tx.insert(kvStore).values([
          {
            workspaceKey: "_",
            key: `contact-email:sends:${pid}`,
            principalId: null,
            value: { count: 1 },
            expiresAt,
          },
          {
            workspaceKey: "_",
            key: `contact-email:change:${pid}`,
            principalId: null,
            value: { email, nonce: "n1", tries: 0 },
            expiresAt,
          },
          {
            workspaceKey: "_",
            key: `receipt:post:${pid}:legacy-1`,
            principalId: null,
            value: { postId: "post_legacy" },
            expiresAt,
          },
          {
            workspaceKey: "_",
            key: portalLinkKey(email),
            principalId: null,
            value: { principalId: pid },
            expiresAt,
          },
          {
            workspaceKey: "_",
            key: `widget-session:legacy-${Date.now()}`,
            principalId: null,
            value: { principalId: pid },
            expiresAt,
          },
        ]);

        const [doneAccess] = await tx
          .insert(privacyRequests)
          .values({
            type: "access",
            subjectPrincipalId: pid,
            status: "completed",
            exportS3Key: `${env.a}/quills/privacy/export-secret.zip`,
            exportFileName: "export-secret.zip",
            exportExpiresAt: expiresAt,
            summary: { exportBytes: 123 },
          })
          .returning({ id: privacyRequests.id });
        const [runningAccess] = await tx
          .insert(privacyRequests)
          .values({
            type: "access",
            subjectPrincipalId: pid,
            status: "running",
            summary: {},
          })
          .returning({ id: privacyRequests.id });

        return {
          pid,
          doneAccessId: doneAccess!.id,
          runningAccessId: runningAccess!.id,
        };
      });

      const erased = await callAdmin(env.a, "/privacy/erasure/by-external-id", {
        externalId: extId,
        mode: "delete",
      });
      expect(erased.status).toBe(200);
      expect(erased.body.status).toBe("completed");
      expect(typeof erased.body.requestId).toBe("string");

      // Erased widget bearer must immediately fail with 401.
      const sessionAfter = await callPublic("GET", env.a, "/widget/session", {
        bearer,
      });
      expect(sessionAfter.status).toBe(401);

      // Verify zero kv_store, presence_stream, user, or principal remnants, and scrubbed DSAR access exports.
      const postErase = await env.scoped(env.a, async (tx) => {
        const kvRem = await tx
          .select({ key: kvStore.key })
          .from(kvStore)
          .where(
            or(
              eq(kvStore.principalId, seeded.pid),
              eq(kvStore.key, `contact-email:sends:${seeded.pid}`),
              eq(kvStore.key, `contact-email:change:${seeded.pid}`),
              eq(kvStore.key, `receipt:post:${seeded.pid}:legacy-1`),
              eq(kvStore.key, portalLinkKey(email)),
              sql`${kvStore.value}->>'principalId' = ${seeded.pid}`,
            ),
          );
        const presRem = await tx
          .select({ streamId: presenceStream.streamId })
          .from(presenceStream)
          .where(eq(presenceStream.principalId, seeded.pid));
        const [doneAcc] = await tx
          .select({
            exportS3Key: privacyRequests.exportS3Key,
            exportFileName: privacyRequests.exportFileName,
            exportExpiresAt: privacyRequests.exportExpiresAt,
            status: privacyRequests.status,
          })
          .from(privacyRequests)
          .where(eq(privacyRequests.id, seeded.doneAccessId));
        const [runAcc] = await tx
          .select({
            status: privacyRequests.status,
            error: privacyRequests.error,
          })
          .from(privacyRequests)
          .where(eq(privacyRequests.id, seeded.runningAccessId));
        const evts = await tx
          .select({ id: events.id, payload: events.payload })
          .from(events)
          .where(
            and(
              eq(events.type, "privacy.customer_erased"),
              eq(events.entityId, erased.body.requestId),
            ),
          );
        const receipts = await tx
          .select({ id: privacyRequests.id })
          .from(privacyRequests)
          .where(eq(privacyRequests.type, "erasure"));
        return {
          kvRem,
          presRem,
          doneAcc,
          runAcc,
          evts,
          receiptCount: receipts.length,
        };
      });

      expect(postErase.kvRem).toHaveLength(0);
      expect(postErase.presRem).toHaveLength(0);
      expect(postErase.doneAcc).toEqual({
        exportS3Key: null,
        exportFileName: null,
        exportExpiresAt: null,
        status: "completed",
      });
      expect(postErase.runAcc).toEqual({
        status: "failed",
        error: "Subject erased",
      });
      expect(postErase.evts).toHaveLength(1);
      expect(JSON.stringify(postErase.evts[0]!.payload)).not.toContain(extId);

      // Repeat with idempotent: true -> 200 already_erased, 0 new receipts, 0 new events.
      const repeat = await callAdmin(env.a, "/privacy/erasure/by-external-id", {
        externalId: extId,
        idempotent: true,
      });
      expect(repeat.status).toBe(200);
      expect(repeat.body).toMatchObject({
        requestId: null,
        status: "already_erased",
        summary: null,
      });

      const afterRepeat = await env.scoped(env.a, async (tx) => {
        const receipts = await tx
          .select({ id: privacyRequests.id })
          .from(privacyRequests)
          .where(eq(privacyRequests.type, "erasure"));
        const evts = await tx
          .select({ id: events.id })
          .from(events)
          .where(eq(events.type, "privacy.customer_erased"));
        return { receipts: receipts.length, evts: evts.length };
      });
      expect(afterRepeat.receipts).toBe(postErase.receiptCount);
      expect(afterRepeat.evts).toBe(1);
    });

    it("rejects teammates, teammate portal profiles, service accounts, and tombstones with 409, while erasing non-teammate portal customers and orphaned customer_identity rows", async () => {
      const env = contractEnv();
      const suffix = Date.now();
      const portalCustomerKaneoId = env.outsider;
      const orphanEmail = `orphan-${suffix}@privacy.test`;

      const ids = await env.scoped(env.a, async (tx, actor) => {
        // 1. Direct teammate principal (use existing env.owner principal in env.a) linked to a customer_identity
        const [uTeammate] = await tx
          .insert(user)
          .values({
            name: "Teammate",
            email: `tm-${suffix}@privacy.test`,
            externalId: `ext-tm-${suffix}`,
          })
          .returning({ id: user.id });
        // Update owner's principal only for the linked-user teammate test — better yet, use env.member if present, or test via principalId directly + teammate portal profile!
        const [ownerPrincipal] = await tx
          .select({ id: principal.id, kaneoUserId: principal.kaneoUserId })
          .from(principal)
          .where(eq(principal.id, actor.principalId))
          .limit(1);

        // 2. Teammate portal profile (principal.kaneoUserId is null, but user.kaneoUserId matches existing teammate env.owner)
        const [uTmPortal] = await tx
          .insert(user)
          .values({
            name: "Teammate Portal Profile",
            email: `tm-portal-${suffix}@privacy.test`,
            externalId: `ext-tm-portal-${suffix}`,
            kaneoUserId: ownerPrincipal!.kaneoUserId,
          })
          .returning({ id: user.id });
        await tx.insert(principal).values({
          userId: uTmPortal!.id,
          type: "user",
          role: "user",
          displayName: "Teammate Portal Profile",
          createdAt: new Date(),
        });

        // 3. Service account
        const [uSvc] = await tx
          .insert(user)
          .values({
            name: "Service Bot",
            email: `svc-${suffix}@privacy.test`,
            externalId: `ext-svc-${suffix}`,
          })
          .returning({ id: user.id });
        await tx.insert(principal).values({
          userId: uSvc!.id,
          type: "service",
          role: "user",
          displayName: "Service Bot",
          createdAt: new Date(),
        });

        // 4. System tombstone
        const tombstoneId = await getOrCreateDeletedPrincipal(tx);

        // 5. Legitimate non-teammate portal customer (user.kaneoUserId set to outsider, NOT a workspace teammate)
        await tx.execute(
          sql`SELECT set_config('quills.customer_user_id', ${portalCustomerKaneoId}, true)`,
        );
        const [uPortalCust] = await tx
          .insert(user)
          .values({
            name: "Portal Customer",
            email: `portal-cust-${suffix}@privacy.test`,
            externalId: `ext-portal-cust-${suffix}`,
            kaneoUserId: portalCustomerKaneoId,
          })
          .returning({ id: user.id });
        await tx.insert(principal).values({
          userId: uPortalCust!.id,
          type: "user",
          role: "user",
          displayName: "Portal Customer",
          contactEmail: `portal-cust-${suffix}@privacy.test`,
          createdAt: new Date(),
        });

        // 6. Orphaned customer_identity (no principal row) with portal_invites, email_log, kv_store
        await tx.insert(user).values({
          name: "Orphan User",
          email: orphanEmail,
          externalId: `ext-orphan-${suffix}`,
        });
        await tx.insert(portalInvites).values({
          email: orphanEmail,
          tokenHashes: [`tok-${suffix}`],
          invitedByPrincipalId: actor.principalId,
          expiresAt: new Date(Date.now() + 3_600_000),
        });
        await tx.insert(emailLog).values({
          direction: "outbound",
          emailType: "invite",
          address: orphanEmail,
          status: "sent",
        });
        await tx.insert(kvStore).values({
          workspaceKey: "_",
          key: portalLinkKey(orphanEmail),
          value: { orphan: true },
          expiresAt: new Date(Date.now() + 3_600_000),
        });

        // Remove unused uTeammate placeholder
        await tx.delete(user).where(eq(user.id, uTeammate!.id));

        return {
          ownerPrincipalId: actor.principalId,
          tombstoneId,
          uTmPortalId: uTmPortal!.id,
        };
      });

      const rTeammate = await callAdmin(env.a, "/privacy/erasure", {
        principalId: ids.ownerPrincipalId,
      });
      expect(rTeammate.status).toBe(409);

      const rTmPortal = await callAdmin(
        env.a,
        "/privacy/erasure/by-external-id",
        { externalId: `ext-tm-portal-${suffix}` },
      );
      expect(rTmPortal.status).toBe(409);

      // Remove uTmPortal's principal row so it becomes an orphaned customer_identity linked to a teammate -> must still return 409!
      await env.scoped(env.a, (tx) =>
        tx.delete(principal).where(eq(principal.userId, ids.uTmPortalId)),
      );
      const rOrphanTm = await callAdmin(
        env.a,
        "/privacy/erasure/by-external-id",
        { externalId: `ext-tm-portal-${suffix}` },
      );
      expect(rOrphanTm.status).toBe(409);

      const rService = await callAdmin(
        env.a,
        "/privacy/erasure/by-external-id",
        { externalId: `ext-svc-${suffix}` },
      );
      expect(rService.status).toBe(409);

      const rTombstone = await callAdmin(env.a, "/privacy/erasure", {
        principalId: ids.tombstoneId,
      });
      expect(rTombstone.status).toBe(409);

      const rPortalCust = await callAdmin(
        env.a,
        "/privacy/erasure/by-external-id",
        { externalId: `ext-portal-cust-${suffix}` },
      );
      expect(rPortalCust.status).toBe(200);
      expect(rPortalCust.body.status).toBe("completed");

      const rOrphan = await callAdmin(
        env.a,
        "/privacy/erasure/by-external-id",
        { externalId: `ext-orphan-${suffix}` },
      );
      expect(rOrphan.status).toBe(200);
      expect(rOrphan.body.status).toBe("completed");
      expect(rOrphan.body.summary.emailLogs).toBe(1);

      const orphanRem = await env.scoped(env.a, async (tx) => {
        const uRem = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.externalId, `ext-orphan-${suffix}`));
        const invRem = await tx
          .select({ id: portalInvites.id })
          .from(portalInvites)
          .where(eq(portalInvites.email, orphanEmail));
        const mailRem = await tx
          .select({ id: emailLog.id })
          .from(emailLog)
          .where(eq(emailLog.address, orphanEmail));
        const kvRem = await tx
          .select({ key: kvStore.key })
          .from(kvStore)
          .where(eq(kvStore.key, portalLinkKey(orphanEmail)));
        return {
          uRem: uRem.length,
          invRem: invRem.length,
          mailRem: mailRem.length,
          kvRem: kvRem.length,
        };
      });
      expect(orphanRem).toEqual({
        uRem: 0,
        invRem: 0,
        mailRem: 0,
        kvRem: 0,
      });
    });

    it("handles concurrent identify + anonymous-merge + portal-link + erase with 0 PostgreSQL deadlocks", async () => {
      const env = contractEnv();

      for (let round = 0; round < 3; round++) {
        const extId = `ext-race-${Date.now()}-${round}`;
        const email = `race-${Date.now()}-${round}@privacy.test`;

        // Create an anonymous session so identify triggers mergeAnonymousSession inside the race.
        const anon = await callPublic(
          "POST",
          env.a,
          "/widget/anonymous-session",
          {
            body: {},
          },
        );
        expect(anon.status).toBe(200);
        const anonBearer = anon.body.sessionToken as string;

        const ssoToken = signIdentity(
          {
            sub: extId,
            email,
            name: `Race User ${round}`,
            exp: exp(),
          },
          secretA,
        );

        // Pre-seed identified user so portal-link & erase both contend with identify/merge.
        const firstId = await callPublic("POST", env.a, "/widget/identify", {
          body: { ssoToken },
        });
        expect(firstId.status).toBe(200);
        const identifiedBearer = firstId.body.sessionToken as string;

        const results = await Promise.all([
          // Identify with anonymous bearer + previousToken (triggers anonymous-merge!)
          callPublic("POST", env.a, "/widget/identify", {
            bearer: anonBearer,
            body: { ssoToken, previousToken: anonBearer },
          }),
          // Identify again concurrently
          callPublic("POST", env.a, "/widget/identify", {
            body: { ssoToken },
          }),
          // Request portal-link concurrently (writes kv_store portalLinkKey)
          callPublic("POST", env.a, "/widget/portal-link", {
            bearer: identifiedBearer,
            body: {},
          }),
          // Erase by externalId concurrently
          callAdmin(env.a, "/privacy/erasure/by-external-id", {
            externalId: extId,
            idempotent: true,
          }),
          // Second concurrent erase
          callAdmin(env.a, "/privacy/erasure/by-external-id", {
            externalId: extId,
            idempotent: true,
          }),
        ]);

        // Zero 500s (PostgreSQL 40P01 deadlocks surface as 500 in Hono).
        for (const r of results) {
          expect(r.status).toBeLessThan(500);
        }
      }
    });
  },
);
