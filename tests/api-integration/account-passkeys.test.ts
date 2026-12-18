import * as mail from "@kaneo/email";
import { eq } from "drizzle-orm";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { drainSignInEmails } from "../../apps/api/src/utils/sign-in-email-tasks";
import { signUpWithSession } from "./helpers/auth-session";
import { resetTestDatabase } from "./helpers/database";
import { testPasskey } from "./helpers/test-passkey";

vi.mock("../../apps/api/src/events", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../apps/api/src/events")>()),
  publishEvent: vi.fn().mockResolvedValue(undefined),
}));
const origin = "http://localhost:5173";
const email = "key@example.com";
beforeEach(resetTestDatabase);
afterEach(() => vi.restoreAllMocks());
async function fixture() {
  const { app } = createApp();
  const owner = await signUpWithSession(app, { email, name: "Key owner" });
  const notify = vi
    .spyOn(mail, "sendNotificationEmail")
    .mockResolvedValue({ success: true });
  const request = (path: string, cookie = "", body?: unknown) =>
    app.request("/api/auth/passkey/" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, origin, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  async function options(cookies = "") {
    const response = await request(
      cookies ? "generate-register-options" : "generate-authenticate-options",
      cookies,
    );
    expect(response.status).toBe(200);
    const cookie = [
      cookies,
      ...response.headers.getSetCookie().map((c) => c.split(";")[0]),
    ]
      .filter(Boolean)
      .join("; ");
    const data = (await response.json()) as {
      challenge: string;
      rp?: { id: string };
      rpId?: string;
    };
    expect(data.rp?.id ?? data.rpId).toBe("localhost");
    return { cookie, challenge: data.challenge };
  }
  async function register() {
    const key = testPasskey();
    const { cookie, challenge } = await options(owner.cookies);
    const response = await request("verify-registration", cookie, {
      name: "Laptop",
      response: key.register(challenge, origin),
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as { id: string };
    return { key, id: data.id };
  }
  return { owner, app, request, notify, options, register };
}

describe("WebAuthn", () => {
  it("verifies a real assertion, sends one alert, rejects replays and isolates removal", async () => {
    const { app, register, owner, notify, request, options } = await fixture();
    const { key, id } = await register();
    await drainSignInEmails();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(
      email,
      expect.any(Function),
      expect.objectContaining({
        actionUrl: origin + "/dashboard/settings/account/security",
      }),
    );
    const { cookie, challenge } = await options();
    const body = { response: key.authenticate(challenge, origin) };
    const response = await request("verify-authentication", cookie, body);
    expect(response.status).toBe(200);
    expect(response.headers.has("set-auth-token")).toBe(true);
    expect((await request("verify-authentication", cookie, body)).ok).toBe(
      false,
    );
    expect(
      (await request("update-passkey", owner.cookies, { id, name: "Phone" }))
        .ok,
    ).toBe(true);
    expect(
      await (await request("list-user-passkeys", owner.cookies)).json(),
    ).toEqual([
      expect.objectContaining({
        id,
        name: "Phone",
        lastUsedAt: expect.any(String),
      }),
    ]);
    const other = await signUpWithSession(app, {
      email: "other@example.com",
      name: "Other",
    });
    expect((await request("delete-passkey", other.cookies, { id })).ok).toBe(
      false,
    );
    expect((await request("delete-passkey", owner.cookies, { id })).ok).toBe(
      true,
    );
    expect(
      await (await request("list-user-passkeys", owner.cookies)).json(),
    ).toEqual([]);
  });
  it("does not return an interactive session before the second factor", async () => {
    const { register, owner, request, options } = await fixture();
    const { key } = await register();
    await db
      .update(schema.userTable)
      .set({ twoFactorEnabled: true })
      .where(eq(schema.userTable.id, owner.userId));
    const { cookie, challenge } = await options();
    const response = await request("verify-authentication", cookie, {
      response: key.authenticate(challenge, origin),
    });
    expect(response.headers.has("set-auth-token")).toBe(false);
    expect(await response.json()).toMatchObject({ twoFactorRedirect: true });
  });
  it("rejects a different web origin and unauthenticated registration", async () => {
    const { request, owner, notify, options } = await fixture();
    expect((await request("generate-register-options")).ok).toBe(false);
    const { cookie, challenge } = await options(owner.cookies);
    const result = await request("verify-registration", cookie, {
      name: "Laptop",
      response: testPasskey().register(challenge, "https://wrong.example.com"),
    });
    expect(result.ok).toBe(false);
    await drainSignInEmails();
    expect(notify).not.toHaveBeenCalled();
    expect(await db.select().from(schema.passkeyTable).limit(1)).toHaveLength(
      0,
    );
  });
  it("serializes concurrent removals to protect the last sign-in method", async () => {
    const { request, register, owner } = await fixture();
    const first = await register();
    const second = await register();
    await db
      .delete(schema.accountTable)
      .where(eq(schema.accountTable.userId, owner.userId));
    const results = await Promise.all(
      [first, second].map(({ id }) =>
        request("delete-passkey", owner.cookies, { id }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await db.select().from(schema.passkeyTable).limit(2)).toHaveLength(
      1,
    );
  });
});
