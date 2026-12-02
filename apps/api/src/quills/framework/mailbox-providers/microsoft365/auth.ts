import { providerFetchJson } from "../http";
import { type MailboxOAuthCredentials, MailboxProviderError } from "../types";

const TENANT_ID_RE =
  /^(?:common|organizations|consumers|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[a-z0-9-]+(?:\.[a-z0-9-]+)+)$/i;

export const M365_SCOPES = [
  "openid",
  "email",
  "offline_access",
  "https://graph.microsoft.com/Mail.ReadWrite",
  "https://graph.microsoft.com/Mail.Send",
].join(" ");

export const M365_SHARED_SCOPES = [
  "openid",
  "email",
  "offline_access",
  "https://graph.microsoft.com/Mail.ReadWrite",
  "https://graph.microsoft.com/Mail.ReadWrite.Shared",
  "https://graph.microsoft.com/Mail.Send",
  "https://graph.microsoft.com/Mail.Send.Shared",
].join(" ");

export function validateM365TenantId(raw: string | undefined): string {
  const tenant = (raw ?? "common").trim();
  if (!TENANT_ID_RE.test(tenant)) {
    throw new MailboxProviderError("Invalid Microsoft 365 tenant ID", {
      code: "bad_request",
      recoverable: false,
    });
  }
  return tenant;
}

export function m365MailboxBasePath(mailboxPath: string | undefined): string {
  const path = (mailboxPath ?? "/me").trim();
  if (path === "/me") return "/v1.0/me";
  const match = /^\/users\/([^/\s]+@[^/\s]+)$/i.exec(path);
  if (!match) {
    throw new MailboxProviderError("Invalid Microsoft 365 mailbox path", {
      code: "bad_request",
      recoverable: false,
    });
  }
  return `/v1.0/users/${encodeURIComponent(match[1]!)}`;
}

export function buildM365AuthUrl(input: {
  clientId: string;
  tenantId?: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  sharedMailbox?: boolean;
  loginHint?: string;
}): string {
  const tenant = validateM365TenantId(input.tenantId);
  const url = new URL(
    `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/authorize`,
  );
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("response_mode", "query");
  url.searchParams.set(
    "scope",
    input.sharedMailbox ? M365_SHARED_SCOPES : M365_SCOPES,
  );
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", input.state);
  if (input.loginHint) url.searchParams.set("login_hint", input.loginHint);
  return url.toString();
}

async function fetchM365ProfileEmail(accessToken: string): Promise<string> {
  const me = await providerFetchJson<{
    mail?: string;
    userPrincipalName?: string;
  }>({
    provider: "microsoft365",
    url: "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName",
    headers: {
      authorization: `Bearer ${accessToken}`,
      Prefer: 'IdType="ImmutableId"',
    },
  });
  const email = (me.mail || me.userPrincipalName || "").trim().toLowerCase();
  if (!email) {
    throw new MailboxProviderError(
      "Could not determine Microsoft 365 email address",
      {
        code: "bad_request",
        recoverable: false,
      },
    );
  }
  return email;
}

export async function exchangeM365Code(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  tenantId?: string;
}): Promise<{ credentials: MailboxOAuthCredentials; emailAddress: string }> {
  const tenant = validateM365TenantId(input.tenantId);
  const body = new URLSearchParams({
    client_id: process.env.MICROSOFT_MAILBOX_CLIENT_ID ?? "",
    client_secret: process.env.MICROSOFT_MAILBOX_CLIENT_SECRET ?? "",
    code: input.code,
    code_verifier: input.codeVerifier,
    grant_type: "authorization_code",
    redirect_uri: input.redirectUri,
  });
  const token = await providerFetchJson<{
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  }>({
    provider: "microsoft365",
    url: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!token.refresh_token) {
    throw new MailboxProviderError("Microsoft did not return a refresh token", {
      code: "invalid_grant",
      recoverable: false,
    });
  }
  const emailAddress = await fetchM365ProfileEmail(token.access_token);
  return {
    emailAddress,
    credentials: {
      kind: "oauth",
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: new Date(
        Date.now() + (token.expires_in ?? 3600) * 1000,
      ).toISOString(),
      scope: token.scope,
    },
  };
}

export async function refreshM365Token(
  creds: MailboxOAuthCredentials,
  tenantId?: string,
): Promise<MailboxOAuthCredentials> {
  const tenant = validateM365TenantId(tenantId);
  const body = new URLSearchParams({
    client_id: process.env.MICROSOFT_MAILBOX_CLIENT_ID ?? "",
    client_secret: process.env.MICROSOFT_MAILBOX_CLIENT_SECRET ?? "",
    refresh_token: creds.refreshToken,
    grant_type: "refresh_token",
  });
  const token = await providerFetchJson<{
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  }>({
    provider: "microsoft365",
    url: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  return {
    kind: "oauth",
    accessToken: token.access_token,
    refreshToken: token.refresh_token || creds.refreshToken,
    expiresAt: new Date(
      Date.now() + (token.expires_in ?? 3600) * 1000,
    ).toISOString(),
    scope: creds.scope,
  };
}
