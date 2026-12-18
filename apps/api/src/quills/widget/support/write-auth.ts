import { productSelector } from "../../products/model";
import { typeIdSchema } from "@kaneo/ids/zod";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "../../../openapi";
import {
  principal,
  settings,
  user,
} from "../../../database/quills/schema/auth";
import { kvStore } from "../../../database/quills/schema/kv";
import {
  countAudienceAttempt,
  hashToken,
  verifyIdentityToken,
  type QuillsCaller,
} from "../../framework/audience";
import type { Database } from "../../framework/define-route";
import {
  requireSurface,
  conflict,
  type PrincipalId,
} from "../../support/customer/model";

export const writeBody = z.object({
  product: productSelector,
  body: z
    .string()
    .min(1)
    .max(2000)
    .refine((value) => Boolean(value.trim()))
    .openapi({
      description: "Exact plain text signed by the host application.",
      example: "Can I help you get started?",
    }),
  teammateId: typeIdSchema("principal").openapi({
    description: "The signed author's teammate principal in this workspace.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  signature: z.string().min(1).max(4096).openapi({
    description:
      "A single-use HS256 token from the host server, issued for this workspace, visitor, author and message.",
    example: "signed-widget-write",
  }),
});
const scope = z
  .object({
    product: productSelector,
    aud: z.literal("quills.widget.write"),
    workspaceId: z.string().min(1).max(256),
    visitorSub: z.string().min(1).max(256),
    teammateId: typeIdSchema("principal"),
    bodyHash: z.string().regex(/^[0-9a-f]{64}$/),
    jti: z.string().uuid(),
    iat: z.number().int(),
    exp: z.number().int(),
  })
  .strict();

const denied = () =>
  new HTTPException(403, { message: "Invalid widget write" });
type Input = {
  db: Database;
  caller: QuillsCaller;
  workspaceId: string;
  body: z.output<typeof writeBody>;
};
function verifyClaims(
  body: Input["body"],
  workspaceId: string,
  secret: string,
) {
  const parsed = scope.safeParse(verifyIdentityToken(body.signature, secret));
  if (!parsed.success) throw denied();
  const claims = parsed.data;
  if (
    claims.product !== body.product ||
    claims.workspaceId !== workspaceId ||
    claims.teammateId !== body.teammateId ||
    claims.bodyHash !== hashToken(body.body) ||
    claims.exp <= claims.iat ||
    claims.exp - claims.iat > 300
  )
    throw denied();
  return claims;
}

export async function authorizeWrite({ db, caller, workspaceId, body }: Input) {
  await requireSurface(db, "widget", caller, "messenger");
  const [config] = await db
    .select({ secret: settings.widgetSecret })
    .from(settings)
    .limit(1);
  if (!config?.secret || !caller.customerId || !caller.principalId)
    throw denied();
  const claims = verifyClaims(body, workspaceId, config.secret);
  const [recipient] = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        eq(user.id, caller.customerId),
        eq(user.externalId, claims.visitorSub),
        eq(user.isAnonymous, false),
      ),
    )
    .limit(1);
  if (!recipient) throw denied();
  const [sender] = await db
    .select({
      userId: principal.kaneoUserId,
      name: principal.displayName,
      avatar: principal.avatarUrl,
    })
    .from(principal)
    .where(
      and(
        eq(principal.id, claims.teammateId),
        isNotNull(principal.kaneoUserId),
        isNull(principal.userId),
      ),
    )
    .limit(1);
  if (!sender?.userId) throw denied();
  return {
    userId: sender.userId,
    name: sender.name,
    avatar: sender.avatar,
    visitor: caller.principalId,
    nonce: claims.jti,
  };
}

export async function reserveWrite(
  db: Database,
  visitor: PrincipalId,
  nonce: string,
) {
  const [claimed] = await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key: "widget:write:" + nonce,
      value: { used: true },
      principalId: visitor,
      expiresAt: new Date(Date.now() + 600_000),
    })
    .onConflictDoNothing()
    .returning({ key: kvStore.key });
  if (!claimed) throw conflict("Widget write already used");
  // Updating this per-visitor row serializes concurrent writers before selecting an open thread.
  const hit = await countAudienceAttempt(db, "widget:write:" + visitor, 600);
  if (!hit || hit.count > 5)
    throw new HTTPException(429, {
      message: "Too many messages for this visitor",
    });
}
