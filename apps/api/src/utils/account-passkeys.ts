import { passkey } from "@better-auth/passkey";
import { sendNotificationEmail } from "@kaneo/email";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import db, { schema } from "../database";
import { eq } from "drizzle-orm";
import { deleteAccountPasskey } from "./delete-account-passkey";
import { queueSignInEmail } from "./sign-in-email-tasks";

export function accountPasskeys(clientUrl: string, emailSignIn: () => boolean) {
  const web = new URL(clientUrl);
  const plugin = passkey({
    origin: web.origin,
    rpID: web.hostname,
    rpName: web.hostname,
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
    authentication: {
      async afterVerification({ ctx }) {
        await db
          .update(schema.passkeyTable)
          .set({ lastUsedAt: new Date() })
          .where(eq(schema.passkeyTable.credentialID, ctx.body.response.id));
      },
    },
  });
  return {
    ...plugin,
    schema: {
      ...plugin.schema,
      passkey: {
        ...plugin.schema.passkey,
        fields: {
          ...plugin.schema.passkey.fields,
          lastUsedAt: { type: "date" as const, input: false, required: false },
        },
      },
    },
    endpoints: {
      ...plugin.endpoints,
      deletePasskey: createAuthEndpoint(
        "/passkey/delete-passkey",
        plugin.endpoints.deletePasskey.options,
        async (ctx) => {
          await deleteAccountPasskey(
            ctx.context.session.user.id,
            ctx.body.id,
            emailSignIn(),
          );
          return ctx.json({ status: true });
        },
      ),
    },
    hooks: passkeyHooks(web),
  };
}

function validName(value: unknown) {
  return (
    value === undefined ||
    (typeof value === "string" && Boolean(value.trim()) && value.length <= 80)
  );
}

function passkeyHooks(web: URL) {
  return {
    before: [
      {
        matcher: (ctx: { path?: string }) =>
          Boolean(ctx.path?.startsWith("/passkey/")),
        handler: createAuthMiddleware(async (ctx) => {
          if (
            ctx.path === "/passkey/verify-authentication" ||
            ctx.path === "/passkey/generate-authenticate-options"
          )
            return;
          const current = await getSessionFromCtx(ctx);
          if (
            !current ||
            ("isAnonymous" in current.user && current.user.isAnonymous) ||
            ("impersonatedBy" in current.session &&
              current.session.impersonatedBy)
          )
            throw new APIError("FORBIDDEN");
          if (ctx.body?.createSession) throw new APIError("BAD_REQUEST");
          const name = ctx.body?.name ?? ctx.query?.name;
          if (!validName(name)) throw new APIError("BAD_REQUEST");
        }),
      },
    ],
    after: [
      {
        matcher: (ctx: { path?: string }) =>
          ctx.path === "/passkey/verify-registration",
        handler: createAuthMiddleware(async (ctx) => {
          const result = ctx.context.returned;
          if (
            !result ||
            typeof result !== "object" ||
            !("id" in result) ||
            typeof result.id !== "string"
          )
            return;
          const current = await getSessionFromCtx(ctx);
          if (
            !current ||
            !("userId" in result) ||
            current.user.id !== result.userId
          )
            return;
          sendPasskeyAlert(current.user.email, web);
        }),
      },
    ],
  };
}

function sendPasskeyAlert(email: string, web: URL) {
  queueSignInEmail(async () => {
    await sendNotificationEmail(
      email,
      (brand) => `A passkey was added to your ${brand} account`,
      {
        title: "New passkey",
        message:
          "A new passkey can now sign in to your account. If you did not add it, remove it and revoke unfamiliar sessions immediately.",
        actionLabel: "Review account security",
        actionUrl: new URL("/dashboard/settings/account/security", web).href,
      },
    );
  });
}
