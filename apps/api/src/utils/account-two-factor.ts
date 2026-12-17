import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { QUILLS_PORTAL_SESSION_PATH } from "./quills-portal-session";
import { twoFactor } from "better-auth/plugins";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";

// Better Auth's built-in matcher only covers password sign-in. Token exchanges
// for a device authorized by an existing session are not first-factor sign-ins.
function primarySignIn(path: string) {
  return (
    path === QUILLS_PORTAL_SESSION_PATH ||
    path.startsWith("/sign-in/") ||
    path.startsWith("/callback/") ||
    path.startsWith("/oauth2/callback/") ||
    path === "/magic-link/verify" ||
    path === "/email-otp/verify-email" ||
    path === "/verify-email" ||
    path === "/passkey/verify-authentication"
  );
}

export function accountTwoFactor(clientUrl: string) {
  const plugin = twoFactor({
    allowPasswordless: true,
    twoFactorCookieMaxAge: 300,
  });
  const challenge = plugin.hooks.after[0];
  if (!challenge) throw new Error("Missing second-factor challenge handler");
  challenge.matcher = (ctx) => primarySignIn(ctx.path ?? "");
  const redirect = {
    id: "account-challenge-redirect",
    hooks: {
      after: [
        {
          matcher: (ctx: { path?: string }) => primarySignIn(ctx.path ?? ""),
          handler: createAuthMiddleware(async (ctx) => {
            const result = ctx.context.returned;
            if (
              !result ||
              typeof result !== "object" ||
              !("twoFactorRedirect" in result) ||
              result.twoFactorRedirect !== true
            )
              return;
            const headers = ctx.context.responseHeaders;
            if (headers?.has("location")) {
              const target = new URL("/auth/sign-in", clientUrl);
              target.searchParams.set("challenge", "totp");
              const original = new URL(headers.get("location")!, clientUrl);
              if (original.origin === target.origin)
                target.searchParams.set(
                  "redirect",
                  original.pathname + original.search + original.hash,
                );
              headers.set("location", target.toString());
            }
          }),
        },
      ],
    },
  };
  return [plugin, redirect] as const;
}

export async function factorPolicy(
  ctx: import("better-auth").GenericEndpointContext,
) {
  if (!ctx.path.startsWith("/two-factor/")) return;
  if (ctx.path === "/two-factor/get-totp-uri" || ctx.body?.trustDevice)
    throw new APIError("FORBIDDEN");
  if (
    ctx.path.endsWith("/verify-totp") ||
    ctx.path.endsWith("/verify-backup-code")
  )
    return;
  const current = await getSessionFromCtx(ctx);
  if (
    !current ||
    ("isAnonymous" in current.user && current.user.isAnonymous) ||
    ("impersonatedBy" in current.session && current.session.impersonatedBy)
  )
    throw new APIError("FORBIDDEN");
  if (ctx.path === "/two-factor/enable") {
    const { instanceName } = await getInstanceSettings();
    ctx.body.issuer = instanceName;
  }
}
