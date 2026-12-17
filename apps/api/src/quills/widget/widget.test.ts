import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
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
import { signedWrite, writeVisitor } from "./support/write.fixture";
import { resolveLocale } from "./config";
import { enableWidget, pairingCode, signIdentity } from "./seed.fixture";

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

async function call(
  method: string,
  path: string,
  options: { bearer?: string; body?: unknown; workspace?: string } = {},
) {
  const res = await app.request(
    `/quills-public/${options.workspace ?? contractEnv().a}${path}`,
    {
      method,
      headers: {
        ...(options.bearer && { authorization: `Bearer ${options.bearer}` }),
        ...(options.body !== undefined && {
          "content-type": "application/json",
        }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    },
  );
  return { status: res.status, body: await res.json().catch(() => null) };
}

describe("widget locale", () => {
  it("prefers a supported explicit locale, then Accept-Language weights", () => {
    expect(resolveLocale(null, "fr-CA")).toBe("fr");
    expect(resolveLocale("de;q=0.5, nl;q=0.9, xx", "unknown")).toBe("nl");
    expect(resolveLocale("zh-HK", undefined)).toBe("zh-tw");
    expect(resolveLocale("pt-PT, en;q=0", undefined)).toBe("pt-br");
    expect(resolveLocale("en;q=0, xx", undefined)).toBe("en");
  });
});

describe.skipIf(!url)("Albus widget identity", () => {
  let secret: string;
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
    secret = await enableWidget(contractEnv(), contractEnv().a);
  }, 120000);
  afterAll(() => stopContract());

  it("identifies a visitor and stores only the hash of its session token", async () => {
    const env = contractEnv();
    const sub = env.id("sub");
    const first = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          { sub, email: `${sub}@Example.test`, exp: exp() },
          secret,
        ),
      },
    });
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ email: `${sub}@example.test` });
    const token = first.body.sessionToken as string;
    const stored = await pool.query(
      "SELECT key, value::text FROM quills.kv_store WHERE workspace_id=$1 AND key LIKE 'widget:session:%'",
      [env.a],
    );
    const hash = createHash("sha256").update(token).digest("hex");
    expect(stored.rows.map((row) => row.key)).toContain(
      `widget:session:${hash}`,
    );
    expect(JSON.stringify(stored.rows)).not.toContain(token);

    const session = await call("GET", "/widget/session", { bearer: token });
    expect(session.body.user).toMatchObject({ id: first.body.user.id });
    expect(
      (await call("GET", "/widget/session", { bearer: `${token}x` })).status,
    ).toBe(401);

    // The same signed sub with a new email updates the same customer.
    const second = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          { sub, email: `new-${sub}@example.test`, exp: exp() },
          secret,
        ),
      },
    });
    expect(second.body.user.id).toBe(first.body.user.id);
    expect(second.body.principalId).toBe(first.body.principalId);

    // Another visitor cannot take that email.
    const other = env.id("sub");
    const taken = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          { sub: other, email: `${other}@example.test`, exp: exp() },
          secret,
        ),
      },
    });
    expect(taken.status).toBe(200);
    const clash = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          { sub: other, email: `new-${sub}@example.test`, exp: exp() },
          secret,
        ),
      },
    });
    expect(clash.status).toBe(409);

    // A blocked person cannot identify, and their sessions stop working.
    await env.scoped(env.a, (db) =>
      db
        .update(principal)
        .set({ blockedAt: new Date() })
        .where(eq(principal.id, first.body.principalId)),
    );
    expect(
      (await call("GET", "/widget/session", { bearer: token })).status,
    ).toBe(403);
    const blocked = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          { sub, email: `new-${sub}@example.test`, exp: exp() },
          secret,
        ),
      },
    });
    expect(blocked.status).toBe(403);
  });

  it("keeps the signed sub ahead of an email match, and serializes a first visit", async () => {
    const env = contractEnv();
    const sub = env.id("sub");
    const identify = (claims: Record<string, unknown>) =>
      call("POST", "/widget/identify", {
        body: { ssoToken: signIdentity({ exp: exp(), ...claims }, secret) },
      });
    // Two tabs identify a new visitor at once: one customer, no error.
    const [one, two] = await Promise.all([
      identify({ sub, email: `${sub}@example.test` }),
      identify({ sub, email: `${sub}@example.test` }),
    ]);
    expect([one.status, two.status]).toEqual([200, 200]);
    expect(one.body.user.id).toBe(two.body.user.id);
    // A teammate-made customer holds another email and has no external ID.
    const taken = `${env.id("taken")}@example.test`;
    await env.scoped(env.a, (db) =>
      db.insert(customer).values({ name: "Directory", email: taken }),
    );
    expect((await identify({ sub, email: taken })).status).toBe(409);
    // A numeric id stands in for sub; a bad optional claim is dropped.
    const numeric = await identify({
      id: 4242,
      email: `${env.id("num")}@example.test`,
      name: "",
      avatarUrl: "/relative.png",
    });
    expect(numeric.status).toBe(200);
    expect(numeric.body.user.avatarUrl).toBeNull();
  });

  it("ends widget sessions when the secret rotates or the widget turns off", async () => {
    const env = contractEnv();
    const visitor = await env.widgetVisitor(env.a);
    const session = () =>
      call("GET", "/widget/session", { bearer: visitor.token });
    expect((await session()).status).toBe(200);
    await env.scoped(env.a, (db) =>
      db
        .update(settings)
        .set({ widgetConfig: JSON.stringify({ enabled: false }) }),
    );
    expect((await session()).status).toBe(401);
    await env.scoped(env.a, (db) =>
      db
        .update(settings)
        .set({ widgetConfig: JSON.stringify({ enabled: true }) }),
    );
    expect((await session()).status).toBe(200);
    const rotated = await app.request(
      `/quills/${env.a}/settings/widget/secret`,
      { method: "POST", headers: { "x-test-user": env.owner } },
    );
    expect(rotated.status).toBe(200);
    expect((await session()).status).toBe(401);
    secret = ((await rotated.json()) as { secret: string }).secret;
  });

  it("shows the team's reply time, Home greeting and up to four avatars that a teammate set", async () => {
    const env = contractEnv();
    const saved = await app.request(`/quills/${env.a}/settings/widget`, {
      method: "PUT",
      headers: { "x-test-user": env.owner, "content-type": "application/json" },
      body: JSON.stringify({
        enabled: true,
        replyTime: "hours",
        home: { greeting: "Hello from Acme", showTeamAvatars: true },
      }),
    });
    expect(saved.status).toBe(200);
    expect(((await saved.json()) as { replyTime: string }).replyTime).toBe(
      "hours",
    );
    const config = (await call("GET", "/widget/config.json")).body.config;
    expect(config).toMatchObject({
      replyTime: "hours",
      home: { greeting: "Hello from Acme", showTeamAvatars: true },
    });
    expect(
      (await call("GET", "/widget/team-avatars")).body.items.length,
    ).toBeLessThanOrEqual(4);
    await app.request(`/quills/${env.a}/settings/widget`, {
      method: "PUT",
      headers: { "x-test-user": env.owner, "content-type": "application/json" },
      body: JSON.stringify({
        replyTime: null,
        home: { showTeamAvatars: false },
      }),
    });
    expect(
      (await call("GET", "/widget/config.json")).body.config.replyTime,
    ).toBe(null);
    expect((await call("GET", "/widget/team-avatars")).body.items).toEqual([]);
  });

  it("refuses identify while the widget is off", async () => {
    const env = contractEnv();
    await env.scoped(env.a, (db) =>
      db
        .update(settings)
        .set({ widgetConfig: JSON.stringify({ enabled: false }) }),
    );
    const sub = env.id("sub");
    const res = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          { sub, email: `${sub}@example.test`, exp: exp() },
          secret,
        ),
      },
    });
    expect(res.status).toBe(403);
    expect((await call("GET", "/widget/config.json")).body).toEqual({
      enabled: false,
      config: null,
    });
  });

  it("redeems an install code at most twice, turns the widget on and returns workspace setup metadata", async () => {
    const env = contractEnv();
    const code = await pairingCode(env, env.a);
    const first = await call("POST", "/widget/install-context", {
      body: { code },
    });
    expect(first.status).toBe(200);
    expect(first.body).toEqual(
      expect.objectContaining({
        signingSecret: secret,
        tabs: expect.objectContaining({
          home: true,
          feedback: true,
          tickets: true,
        }),
        portalEnabled: expect.any(Boolean),
        widgetSignIn: expect.any(Boolean),
        userAttributes: expect.any(Array),
        manualSegments: expect.any(Array),
      }),
    );
    expect((await call("GET", "/widget/config.json")).body.enabled).toBe(true);
    expect(
      (await call("POST", "/widget/install-context", { body: { code } }))
        .status,
    ).toBe(200);
    expect(
      (await call("POST", "/widget/install-context", { body: { code } }))
        .status,
    ).toBe(404);
    // A code of workspace A means nothing in workspace B.
    const other = await pairingCode(env, env.a);
    expect(
      (
        await call("POST", "/widget/install-context", {
          body: { code: other },
          workspace: env.b,
        })
      ).status,
    ).toBe(404);
  });

  it("verifies a signed token read-only with warnings and creates no customer rows", async () => {
    const env = contractEnv();
    const sub = env.id("dry-run");
    const email = `${sub}@example.test`;
    const before = await env.scoped(env.a, (db) =>
      db
        .select({ id: customer.id })
        .from(customer)
        .where(eq(customer.externalId, sub)),
    );
    expect(before).toHaveLength(0);

    const res = await call("POST", "/widget/verify-token", {
      body: {
        ssoToken: signIdentity(
          {
            sub,
            email,
            name: "Dry Run User",
            plan: "pro",
            segments: ["missing-segment"],
            companies: [
              { id: "org_1", name: "Acme Inc", domain: "acme.test" },
              { id: "org_2", name: "Ignored Corp" },
            ],
            exp: exp(),
          },
          secret,
        ),
      },
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      valid: true,
      claims: {
        sub,
        email,
        name: "Dry Run User",
        avatarUrl: null,
        attributes: [],
        segments: [],
        company: { id: "org_1", name: "Acme Inc", domain: "acme.test" },
      },
      warnings: expect.arrayContaining([
        { code: "ATTRIBUTE_IGNORED", field: "plan" },
        { code: "SEGMENT_IGNORED", field: "segments:missing-segment" },
        { code: "COMPANY_IGNORED", field: "companies[1]" },
      ]),
    });

    const after = await env.scoped(env.a, (db) =>
      db
        .select({ id: customer.id })
        .from(customer)
        .where(eq(customer.externalId, sub)),
    );
    expect(after).toHaveLength(0);

    // A token signed with workspace A's secret is rejected in workspace B.
    const foreign = await call("POST", "/widget/verify-token", {
      workspace: env.b,
      body: {
        ssoToken: signIdentity({ sub, email, exp: exp() }, secret),
      },
    });
    expect(foreign.status).toBe(403);

    // Prototype keys, invalid company domains, and large companies arrays are handled safely.
    const edge = await call("POST", "/widget/verify-token", {
      body: {
        ssoToken: signIdentity(
          {
            sub,
            email,
            traits: { toString: "custom" },
            companies: [
              { id: "org_1", name: "Acme Inc", domain: "https://acme.test" },
              ...Array.from({ length: 80 }, (_, i) => ({
                id: `extra_${i}`,
                name: `Extra ${i}`,
              })),
            ],
            exp: exp(),
          },
          secret,
        ),
      },
    });
    expect(edge.status).toBe(200);
    expect(edge.body.claims.company).toEqual({
      id: "org_1",
      name: "Acme Inc",
      domain: null,
    });
    expect(edge.body.warnings).toEqual(
      expect.arrayContaining([
        { code: "ATTRIBUTE_IGNORED", field: "toString" },
        { code: "COMPANY_DOMAIN_IGNORED", field: "companies[0].domain" },
      ]),
    );
    expect(
      edge.body.warnings.filter(
        (w: { code: string }) => w.code === "COMPANY_IGNORED",
      ),
    ).toHaveLength(50);
  });

  it("revokes only the caller's own session via DELETE /widget/session and requires https:// for identify avatarUrl", async () => {
    const env = contractEnv();
    const visitorA = await env.widgetVisitor(env.a);
    const visitorB = await env.widgetVisitor(env.a);

    expect(
      (await call("GET", "/widget/session", { bearer: visitorA.token })).status,
    ).toBe(200);
    expect(
      (await call("GET", "/widget/session", { bearer: visitorB.token })).status,
    ).toBe(200);

    // Revoking visitor A immediately invalidates visitor A's token while leaving visitor B active.
    const revoked = await call("DELETE", "/widget/session", {
      bearer: visitorA.token,
    });
    expect(revoked.status).toBe(200);
    expect(revoked.body).toEqual({ revoked: true });
    expect(
      (await call("GET", "/widget/session", { bearer: visitorA.token })).status,
    ).toBe(401);
    expect(
      (await call("GET", "/widget/session", { bearer: visitorB.token })).status,
    ).toBe(200);

    // Plaintext http:// avatarUrl is dropped on signed identify; https:// is accepted.
    const subHttp = env.id("sub_http");
    const httpAvatar = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          {
            sub: subHttp,
            email: `${subHttp}@example.test`,
            avatarUrl: "http://cdn.example.test/avatar.png",
            exp: exp(),
          },
          secret,
        ),
      },
    });
    expect(httpAvatar.status).toBe(200);
    expect(httpAvatar.body.user.avatarUrl).toBeNull();

    const subHttps = env.id("sub_https");
    const httpsAvatar = await call("POST", "/widget/identify", {
      body: {
        ssoToken: signIdentity(
          {
            sub: subHttps,
            email: `${subHttps}@example.test`,
            avatarUrl: "https://cdn.example.test/avatar.png",
            exp: exp(),
          },
          secret,
        ),
      },
    });
    expect(httpsAvatar.status).toBe(200);
    expect(httpsAvatar.body.user.avatarUrl).toBe(
      "https://cdn.example.test/avatar.png",
    );
  });
  it("delivers a write once, keeps attribution on follow-ups, and limits the visitor", async () => {
    const ids = await writeVisitor(contractEnv());
    const input = signedWrite(ids);
    // Load the real signer like the browser adapter in host.test.ts, outside the API compilation root.
    const signer = fileURLToPath(
      new URL(
        "../../../../../packages/widget/src/server/index.ts",
        import.meta.url,
      ),
    );
    const { signQuillsWrite } = await import(/* @vite-ignore */ signer);
    input.body.signature = await signQuillsWrite(
      {
        workspaceId: ids.claims.workspaceId,
        visitorSub: ids.claims.visitorSub,
        teammateId: ids.claims.teammateId,
        body: ids.body,
      },
      ids.secret,
    );
    const post = (options: typeof input) =>
      call("POST", "/widget/write", options);
    expect(
      (await post({ ...input, body: { ...input.body, signature: "bad" } }))
        .status,
    ).toBe(403);
    expect(
      (await post({ ...input, body: { ...input.body, body: "Forged" } }))
        .status,
    ).toBe(403);
    const outcomes = await Promise.all([post(input), post(input)]);
    expect(outcomes.map((r) => r.status).sort()).toEqual([200, 409]);
    const first = outcomes.find((r) => r.status === 200)!.body;
    expect(first.created).toBe(true);
    const next = () => post(signedWrite(ids, { jti: crypto.randomUUID() }));
    const second = await next();
    expect(second.body).toMatchObject({
      conversationId: first.conversationId,
      created: false,
    });
    const result = await call(
      "GET",
      "/widget/conversations/" + first.conversationId,
      { bearer: ids.visitor.token },
    );
    expect(result.body.messages).toHaveLength(2);
    expect(result.body.messages[0]).toMatchObject({
      id: first.messageId,
      content: ids.body,
      senderType: "agent",
      fromVisitor: false,
      author: { name: first.name },
    });
    const rest = await Promise.all([next(), next(), next(), next()]);
    expect(rest.map((r) => r.status).sort()).toEqual([200, 200, 200, 429]);
  });
});
