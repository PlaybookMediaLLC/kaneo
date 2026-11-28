import { requestAccessLinks } from "../../../database/quills/schema/conversation";
import { fixture, type ContractEnv } from "../../framework/contract";
import { mintRequestLinkToken } from "../../framework/request-magic-link";
import { conversationOf, plainCustomer } from "./seed.fixture";

async function side(env: ContractEnv, workspaceId: string) {
  const customer = await plainCustomer(env, workspaceId);
  const conversation = await conversationOf(
    env,
    workspaceId,
    customer.principalId,
    "email",
  );
  const link = mintRequestLinkToken({
    workspaceId,
    resourceType: "conversation",
    resourceId: conversation.conversationId,
    principalId: customer.principalId,
  });
  await env.scoped(workspaceId, (db) =>
    db.insert(requestAccessLinks).values({
      tokenHash: link.tokenHash,
      resourceType: "conversation",
      resourceId: conversation.conversationId,
      principalId: customer.principalId,
      expiresAt: link.expiresAt,
    }),
  );
  return { ...conversation, token: link.token };
}
const seed = async (env: ContractEnv) => ({
  a: await side(env, env.a),
  b: await side(env, env.b),
});
type Links = Awaited<ReturnType<typeof seed>>;
const hidden = ({ a, b }: Links) => [
  a.text.note,
  a.text.deleted,
  b.text.visitor,
  b.text.reply,
];

export const getQuillsRequestByMagicLink = fixture({
  seed,
  valid: ({ a }) => ({ params: { token: a.token } }),
  foreign: ({ b }) => ({ token: b.token }),
  hidden,
});
export const replyQuillsRequestByMagicLink = fixture({
  seed,
  valid: ({ a }) => ({
    params: { token: a.token },
    body: { content: "A reply through the signed link" },
  }),
  foreign: ({ b }) => ({ token: b.token }),
  hidden,
});
export const downloadQuillsRequestLinkFile = fixture({
  seed,
  valid: ({ a }) => ({ params: { token: a.token, fileId: a.fileId } }),
  foreign: ({ b }) => ({ token: b.token, fileId: b.fileId }),
  hidden,
});
