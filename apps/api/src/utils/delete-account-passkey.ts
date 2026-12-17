import { APIError } from "better-auth/api";
import { and, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import db, { schema } from "../database";
import { isGithubSsoConfigured } from "./github-sso-env";
import { resolveFileSecret } from "./file-secret";

function configuredProviders() {
  const providers: string[] = [];
  if (isGithubSsoConfigured()) providers.push("github");
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
    providers.push("google");
  if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET)
    providers.push("discord");
  if (
    process.env.CUSTOM_OAUTH_CLIENT_ID &&
    resolveFileSecret("CUSTOM_OAUTH_CLIENT_SECRET")
  )
    providers.push("custom");
  return providers;
}

export async function deleteAccountPasskey(
  userId: string,
  id: string,
  emailSignIn: boolean,
) {
  const { userTable: user, passkeyTable: key, accountTable: account } = schema;
  await db.transaction(async (tx) => {
    // Serialize simultaneous removals even when they target different keys.
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("update")
      .limit(1);
    const [deleted] = await tx
      .delete(key)
      .where(and(eq(key.id, id), eq(key.userId, userId)))
      .returning({ id: key.id });
    if (!deleted) throw new APIError("NOT_FOUND");
    if (emailSignIn) return;
    const [other] = await tx
      .select({ id: key.id })
      .from(key)
      .where(eq(key.userId, userId))
      .limit(1);
    if (other) return;
    const [linked] = await tx
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, userId),
          or(
            and(
              eq(account.providerId, "credential"),
              isNotNull(account.password),
              ne(account.password, ""),
            ),
            inArray(account.providerId, configuredProviders()),
          ),
        ),
      )
      .limit(1);
    if (!linked)
      throw new APIError("CONFLICT", {
        code: "LAST_SIGN_IN_METHOD",
        message: "Set up another sign-in method before removing this passkey.",
      });
  });
}
