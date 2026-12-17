import { typeIdSchema } from "@kaneo/ids/zod";
import { eq } from "drizzle-orm";
import { user } from "../../../database/quills/schema/auth";
import { hashToken } from "../../framework/audience";
import { fixture, type ContractEnv } from "../../framework/contract";
import { enableMessenger } from "../../support/customer/seed.fixture";
import { enableWidget, signIdentity } from "../seed.fixture";

export async function writeVisitor(env: ContractEnv) {
  const secret = await enableWidget(env, env.a);
  await enableMessenger(env, env.a);
  const visitor = await env.widgetVisitor(env.a);
  const foreign = await env.scoped(
    env.b,
    async (_db, actor) => actor.principalId,
  );
  const { teammateId, visitorSub } = await env.scoped(
    env.a,
    async (db, actor) => {
      const [row] = await db
        .select({ sub: user.externalId })
        .from(user)
        .where(eq(user.id, typeIdSchema("user").parse(visitor.customerId)));
      return { teammateId: actor.principalId, visitorSub: row!.sub! };
    },
  );
  const body = "Need a hand with setup?";
  const iat = Math.floor(Date.now() / 1000);
  const claims = {
    aud: "quills.widget.write",
    workspaceId: env.a,
    visitorSub,
    teammateId,
    bodyHash: hashToken(body),
    jti: crypto.randomUUID(),
    iat,
    exp: iat + 120,
  };
  return { secret, foreign, visitor, body, claims };
}

export function signedWrite(
  ids: Awaited<ReturnType<typeof writeVisitor>>,
  claims = {},
) {
  const signed = { ...ids.claims, ...claims };
  return {
    bearer: ids.visitor.token,
    body: {
      body: ids.body,
      teammateId: signed.teammateId,
      signature: signIdentity(signed, ids.secret),
    },
  };
}
export const writeQuillsWidgetMessage = fixture({
  seed: writeVisitor,
  foreign: (ids) => ({ teammateId: ids.foreign }),
  valid: (ids) => signedWrite(ids),
  hidden: (ids) => [ids.secret, ids.visitor.token, ids.foreign],
  forged: (ids) => [
    signedWrite(ids, { teammateId: ids.foreign }),
    signedWrite(ids, { teammateId: ids.visitor.principalId }),
    signedWrite(ids, { visitorSub: "other" }),
    signedWrite(ids, { workspaceId: "other" }),
    signedWrite(ids, { exp: ids.claims.iat - 1 }),
    signedWrite(ids, { aud: "identify" }),
    signedWrite(ids, { bodyHash: hashToken("different") }),
  ],
});
