import * as mail from "@kaneo/email";
import { drainSignInEmails } from "../../apps/api/src/utils/sign-in-email-tasks";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  mintGrant,
  PORTAL_TOKEN_PROVIDER,
  portalTokenAccountId,
} from "../../apps/api/src/quills/framework/portal-sign-in";
import {
  newPortalBrowser,
  portalBrowserCookie,
} from "../../apps/api/src/utils/quills-portal-browser";
import { auth } from "../../apps/api/src/auth";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { signUpWithSession } from "./helpers/auth-session";
import { resetTestDatabase } from "./helpers/database";

vi.mock("../../apps/api/src/events", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../apps/api/src/events")>()),
  publishEvent: vi.fn().mockResolvedValue(undefined),
}));
beforeEach(resetTestDatabase);
const password = "correct horse battery staple";
const email = "challenge@example.com";
const origin = "http://localhost:5173";

function cookie(response: Response) {
  return response.headers
    .getSetCookie()
    .map((s) => s.split(";")[0])
    .filter((s) => s && !s.endsWith("="))
    .join("; ");
}

async function enroll() {
  const { app } = createApp();
  const post = (path: string, body: unknown, session = "") =>
    app.request("/api/auth/" + path, {
      method: "POST",
      headers: { origin, "content-type": "application/json", cookie: session },
      body: JSON.stringify(body),
    });
  const admin = await signUpWithSession(app, {
    email: "admin@example.com",
    name: "Owner",
    role: "admin",
  });
  const user = await signUpWithSession(app, {
    email,
    name: "Teammate",
    role: "user",
  });
  const response = await post("two-factor/enable", { password }, user.cookies);
  expect(response.status).toBe(200);
  const setup = (await response.json()) as {
    totpURI: string;
    backupCodes: string[];
  };
  expect(Object.keys(setup)).toContain("totpURI");
  const encoded = new URL(setup.totpURI).searchParams.get("secret")!;
  const bits = Array.from(encoded.replaceAll("=", ""), (c) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"),
  ).join("");
  const secret = (bits.match(/.{8}/g) ?? [])
    .map((byte) => String.fromCharCode(Number.parseInt(byte, 2)))
    .join("");
  const { code } = await auth.api.generateTOTP({ body: { secret } });
  const verified = await post("two-factor/verify-totp", { code }, user.cookies);
  expect(verified.status).toBe(200);
  const session = cookie(verified);
  const [stored] = await db
    .select()
    .from(schema.twoFactorTable)
    .where(eq(schema.twoFactorTable.userId, user.userId));
  expect(stored?.verified).toBe(true);
  expect(stored?.secret).not.toBe(secret);
  expect(stored?.backupCodes).not.toContain(setup.backupCodes[0]);
  return {
    app,
    user,
    admin,
    post,
    session,
    code,
    backup: setup.backupCodes[0]!,
  };
}

describe("Account second factor", () => {
  it("blocks replacing an active factor or reading its secret, including without a password", async () => {
    const { app, user, post, session, code, backup } = await enroll();
    expect(
      (await post("two-factor/enable", { password }, session)).status,
    ).toBe(400);
    expect(
      (await post("two-factor/get-totp-uri", { password }, session)).ok,
    ).toBe(false);
    expect(
      (
        await app.request("/api/auth/two-factor/get-totp-uri", {
          headers: { cookie: session, origin },
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await post(
          "two-factor/view-backup-codes",
          { userId: user.userId },
          session,
        )
      ).ok,
    ).toBe(false);
    expect(
      (await post("two-factor/generate-backup-codes", { password, code })).ok,
    ).toBe(false);
    expect(
      (await post("two-factor/verify-backup-code", { code: backup })).ok,
    ).toBe(false);
    await db
      .delete(schema.accountTable)
      .where(eq(schema.accountTable.userId, user.userId));
    expect((await post("two-factor/enable", {}, session)).status).toBe(400);
    expect((await post("two-factor/disable", {}, session)).ok).toBe(false);
    expect(
      (await post("two-factor/generate-backup-codes", {}, session)).ok,
    ).toBe(false);
    expect((await post("two-factor/disable", { code }, session)).status).toBe(
      200,
    );
  });

  it("withholds the bearer and session until an expiring one-use challenge is answered", async () => {
    const { post, session, code } = await enroll();
    expect((await post("two-factor/disable", { password }, session)).ok).toBe(
      false,
    );
    expect((await post("sign-out", {}, session)).ok).toBe(true);
    const pending = await post("sign-in/email", { email, password });
    expect(await pending.json()).toMatchObject({ twoFactorRedirect: true });
    expect(pending.headers.has("set-auth-token")).toBe(false);
    const challenge = cookie(pending);
    expect(
      await auth.api.getSession({
        headers: new Headers({ cookie: challenge }),
      }),
    ).toBeNull();
    expect(
      (await post("two-factor/verify-totp", { code: "bad" }, challenge)).ok,
    ).toBe(false);
    const signed = await post("two-factor/verify-totp", { code }, challenge);
    expect(signed.status).toBe(200);
    expect(signed.headers.has("set-auth-token")).toBe(true);
    expect((await post("two-factor/verify-totp", { code }, challenge)).ok).toBe(
      false,
    );
    expect(
      (await post("two-factor/disable", { password, code }, cookie(signed)))
        .status,
    ).toBe(200);
  });
  it("requires the same challenge after email OTP and magic link verification", async () => {
    const { app, post } = await enroll();
    const otp = vi.spyOn(mail, "sendOtpEmail").mockResolvedValue(undefined);
    const magic = vi
      .spyOn(mail, "sendMagicLinkEmail")
      .mockResolvedValue(undefined);
    try {
      expect(
        (
          await post("email-otp/send-verification-otp", {
            email,
            type: "sign-in",
          })
        ).status,
      ).toBe(200);
      await drainSignInEmails();
      const data = otp.mock.lastCall?.[2] as { otp: string };
      const pending = await post("sign-in/email-otp", { email, otp: data.otp });
      expect(await pending.json()).toMatchObject({ twoFactorRedirect: true });
      expect(pending.headers.has("set-auth-token")).toBe(false);
      expect(
        (
          await post("sign-in/magic-link", {
            email,
            callbackURL: origin + "/dashboard",
          })
        ).status,
      ).toBe(200);
      await drainSignInEmails();
      const link = magic.mock.lastCall?.[2] as { magicLink: string };
      const redirect = await app.request(link.magicLink);
      expect(redirect.status).toBe(302);
      expect(redirect.headers.get("location")).toContain(
        "/auth/sign-in?challenge=totp",
      );
      expect(redirect.headers.has("set-auth-token")).toBe(false);
      expect(
        await auth.api.getSession({
          headers: new Headers({ cookie: cookie(redirect) }),
        }),
      ).toBeNull();
    } finally {
      otp.mockRestore();
      magic.mockRestore();
    }
  });
  it("redirects OAuth callbacks to the challenge before issuing a session", async () => {
    const { app, post, user } = await enroll();
    const github = (await auth.$context).socialProviders.find(
      (provider) => provider.id === "github",
    )!;
    const accountId = "9191888";
    await db.insert(schema.accountTable).values({
      id: "github-link",
      providerId: "github",
      accountId,
      userId: user.userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const authorize = vi
      .spyOn(github, "createAuthorizationURL")
      .mockImplementation(({ state }) => {
        const url = new URL("https://local.invalid/authorize");
        url.searchParams.set("state", state);
        return Promise.resolve(url);
      });
    const exchange = vi
      .spyOn(github, "validateAuthorizationCode")
      .mockResolvedValue({ accessToken: "local" });
    const profile = vi.spyOn(github, "getUserInfo").mockResolvedValue({
      user: { id: accountId, name: "Teammate", email, emailVerified: true },
      data: { id: accountId },
    });
    try {
      const start = await post("sign-in/social", {
        provider: "github",
        callbackURL: origin + "/dashboard",
        disableRedirect: true,
      });
      expect(start.status).toBe(200);
      const { url } = (await start.json()) as { url: string };
      const state = new URL(url).searchParams.get("state")!;
      const response = await app.request(
        "/api/auth/callback/github?code=local&state=" +
          encodeURIComponent(state),
        {
          headers: { cookie: cookie(start) },
        },
      );
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toContain(
        "/auth/sign-in?challenge=totp",
      );
      expect(response.headers.has("set-auth-token")).toBe(false);
      expect(
        await auth.api.getSession({
          headers: new Headers({ cookie: cookie(response) }),
        }),
      ).toBeNull();
    } finally {
      authorize.mockRestore();
      exchange.mockRestore();
      profile.mockRestore();
    }
  });
  it("requires a challenge when a returning portal account uses a signed grant", async () => {
    const { app, post, user, code } = await enroll();
    const workspaceId = "portal-workspace";
    const customerId = "portal-customer";
    const { browser, state } = newPortalBrowser(workspaceId);
    await db.insert(schema.accountTable).values({
      id: "portal-link",
      providerId: PORTAL_TOKEN_PROVIDER,
      accountId: portalTokenAccountId(workspaceId, customerId),
      userId: user.userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const grant = mintGrant("session", {
      workspaceId,
      customerId,
      name: "Teammate",
      email,
      state,
      next: "/boards/demo",
    });
    const redirect = await app.request(
      "/api/auth/quills/portal-session?grant=" + grant,
      {
        headers: { cookie: portalBrowserCookie(false) + "=" + browser },
      },
    );
    expect(redirect.status).toBe(302);
    const target = new URL(redirect.headers.get("location")!, origin);
    expect(target.pathname).toBe("/auth/sign-in");
    expect(target.searchParams.get("challenge")).toBe("totp");
    expect(target.searchParams.get("redirect")).toContain("/boards/demo");
    expect(redirect.headers.has("set-auth-token")).toBe(false);
    const challenge = cookie(redirect);
    expect(
      await auth.api.getSession({
        headers: new Headers({ cookie: challenge }),
      }),
    ).toBeNull();
    const signed = await post("two-factor/verify-totp", { code }, challenge);
    expect(signed.status).toBe(200);
    expect(
      (
        await auth.api.getSession({
          headers: new Headers({ cookie: cookie(signed) }),
        })
      )?.user.id,
    ).toBe(user.userId);
  });
  it("consumes recovery codes once and restricts reset to a different administrator", async () => {
    const { app, post, user, admin, backup } = await enroll();
    const verify = async () =>
      post(
        "two-factor/verify-backup-code",
        { code: backup },
        cookie(await post("sign-in/email", { email, password })),
      );
    const recovered = await verify();
    expect(recovered.status).toBe(200);
    expect((await verify()).ok).toBe(false);
    const reset = (session: string) =>
      app.request("/api/admin/users/" + user.userId + "/two-factor", {
        method: "DELETE",
        headers: { origin, cookie: session },
      });
    expect((await reset(cookie(recovered))).status).toBe(403);
    expect((await reset(admin.cookies)).status).toBe(200);
    expect(
      await auth.api.getSession({
        headers: new Headers({ cookie: cookie(recovered) }),
      }),
    ).toBeNull();
    const login = await post("sign-in/email", { email, password });
    expect(login.headers.has("set-auth-token")).toBe(true);
  });
});
