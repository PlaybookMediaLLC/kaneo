import { providerFetchJson } from "../http";
import { type MailboxOAuthCredentials, MailboxProviderError } from "../types";

export const GMAIL_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send",
].join(" ");

export function buildGmailAuthUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  loginHint?: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GMAIL_SCOPES);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", input.state);
  if (input.loginHint) url.searchParams.set("login_hint", input.loginHint);
  return url.toString();
}

export async function exchangeGmailCode(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<{ credentials: MailboxOAuthCredentials; emailAddress: string }> {
  const clientId = process.env.GOOGLE_MAILBOX_CLIENT_ID ?? "";
  const clientSecret = process.env.GOOGLE_MAILBOX_CLIENT_SECRET ?? "";
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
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
    provider: "gmail",
    url: "https://oauth2.googleapis.com/token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!token.refresh_token) {
    throw new MailboxProviderError("Google did not return a refresh token", {
      code: "invalid_grant",
      recoverable: false,
    });
  }
  const profile = await providerFetchJson<{ emailAddress: string }>({
    provider: "gmail",
    url: "https://gmail.googleapis.com/gmail/v1/users/me/profile",
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  return {
    emailAddress: profile.emailAddress.trim().toLowerCase(),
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

export async function refreshGmailToken(
  creds: MailboxOAuthCredentials,
): Promise<MailboxOAuthCredentials> {
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_MAILBOX_CLIENT_ID ?? "",
    client_secret: process.env.GOOGLE_MAILBOX_CLIENT_SECRET ?? "",
    refresh_token: creds.refreshToken,
    grant_type: "refresh_token",
  });
  const token = await providerFetchJson<{
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  }>({
    provider: "gmail",
    url: "https://oauth2.googleapis.com/token",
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
