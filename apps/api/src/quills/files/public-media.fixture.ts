import { eq } from "drizzle-orm";
import { files } from "../../database/quills/schema/files";
import { fixture, type ContractEnv } from "../framework/contract";
import { mintPublicMediaToken } from "../framework/request-magic-link";
import {
  conversationOf,
  plainCustomer,
} from "../support/customer/seed.fixture";

async function side(env: ContractEnv, workspaceId: string) {
  const customer = await plainCustomer(env, workspaceId);
  const conversation = await conversationOf(
    env,
    workspaceId,
    customer.principalId,
    "email",
  );
  await env.scoped(workspaceId, (db) =>
    db
      .update(files)
      .set({ contentType: "image/png", family: "image", name: "image.png" })
      .where(eq(files.id, conversation.fileId)),
  );
  return {
    ...conversation,
    token: mintPublicMediaToken({ workspaceId, fileId: conversation.fileId }),
  };
}
export const getQuillsPublicMedia = fixture({
  seed: async (env) => ({
    a: await side(env, env.a),
    b: await side(env, env.b),
  }),
  valid: ({ a }) => ({ params: { token: a.token } }),
  foreign: ({ b }) => ({ token: b.token }),
  hidden: ({ a, b }) => [
    a.text.note,
    a.text.deleted,
    b.text.visitor,
    b.text.reply,
  ],
});
