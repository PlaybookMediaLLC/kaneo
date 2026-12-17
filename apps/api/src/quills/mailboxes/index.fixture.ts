import { eq } from "drizzle-orm";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { fixture, type ContractEnv } from "../framework/contract";
import { mintMailboxOAuthState } from "../framework/signed";
import {
  installMailboxTestProviders,
  seedBothMailboxes,
  type MailboxSeed,
} from "./seed.fixture";

export const listQuillsMailboxes = fixture({
  seed: seedBothMailboxes,
  valid: () => ({}),
});

export const startQuillsMailboxOAuth = fixture({
  seed: seedBothMailboxes,
  valid: () => ({ body: { provider: "gmail", accountKind: "private" } }),
});

export const connectQuillsImapMailbox = fixture({
  seed: async (env: ContractEnv, caller: string) => {
    process.env.KANEO_ALLOW_PRIVATE_MAIL_HOSTS = "true";
    return seedBothMailboxes(env, caller);
  },
  valid: () => ({
    body: {
      accountKind: "private",
      emailAddress: `imap-${Math.random().toString(36).slice(2, 8)}@acme.test`,
      displayName: "My IMAP",
      imapHost: "imap.acme.test",
      imapPort: 993,
      imapTls: true,
      username: "user@acme.test",
      password: "imap-secret-password",
    },
  }),
  hidden: () => ["imap-secret-password"],
});

export const updateQuillsMailbox = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { mailboxId: a.ownMailboxId },
    body: { displayName: "Updated My Mailbox" },
  }),
  foreign: ({ b }: MailboxSeed) => ({ mailboxId: b.ownMailboxId }),
});

export const triggerQuillsMailboxSync = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({ params: { mailboxId: a.ownMailboxId } }),
  foreign: ({ b }: MailboxSeed) => ({ mailboxId: b.ownMailboxId }),
});

export const reconnectQuillsMailbox = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({ params: { mailboxId: a.ownMailboxId } }),
  foreign: ({ b }: MailboxSeed) => ({ mailboxId: b.ownMailboxId }),
});

export const disconnectQuillsMailbox = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({ params: { mailboxId: a.ownMailboxId } }),
  foreign: ({ b }: MailboxSeed) => ({ mailboxId: b.ownMailboxId }),
});

export const listQuillsOffboardingMailboxes = fixture({
  seed: seedBothMailboxes,
  valid: () => ({}),
});

export const adminDisconnectQuillsMailbox = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { mailboxId: a.departedMailboxId },
  }),
  foreign: ({ b }: MailboxSeed) => ({ mailboxId: b.departedMailboxId }),
});

export const listQuillsConversationShares = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
  }),
  foreign: ({ b }: MailboxSeed) => ({ conversationId: b.conversationId }),
});

export const shareQuillsConversation = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
    body: { principalId: a.teammatePrincipalId, canReply: true },
  }),
  foreign: ({ b }: MailboxSeed) => ({
    conversationId: b.conversationId,
    principalId: b.teammatePrincipalId,
  }),
});

export const revokeQuillsConversationShare = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId, shareId: a.shareId },
  }),
  foreign: ({ b }: MailboxSeed) => ({
    conversationId: b.conversationId,
    shareId: b.shareId,
  }),
});

export const getQuillsConversationDraft = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
  }),
  foreign: ({ b }: MailboxSeed) => ({ conversationId: b.conversationId }),
});

export const saveQuillsConversationDraft = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
    body: {
      mode: "reply",
      to: ["vip@client.test"],
      cc: [],
      bcc: [],
      body: "Updated draft body",
      attachmentFileIds: [],
    },
  }),
  foreign: ({ b }: MailboxSeed) => ({ conversationId: b.conversationId }),
});

export const deleteQuillsConversationDraft = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
  }),
  foreign: ({ b }: MailboxSeed) => ({ conversationId: b.conversationId }),
});

export const moveQuillsConversationFolder = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
    body: { folderRole: "archive" },
  }),
  foreign: ({ b }: MailboxSeed) => ({ conversationId: b.conversationId }),
});

export const starQuillsConversation = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId },
    body: { starred: true },
  }),
  foreign: ({ b }: MailboxSeed) => ({ conversationId: b.conversationId }),
});

/** Only a failed outbound delivery can be retried. */
const failDelivery = (
  env: ContractEnv,
  workspaceId: string,
  messageId: MailboxSeed["a"]["messageId"],
) =>
  env.scoped(workspaceId, async (db) => {
    await db
      .update(conversationMessages)
      .set({
        senderType: "agent",
        metadata: {
          to: ["vip@client.test"],
          channelDelivery: {
            status: "failed",
            channel: "email",
            at: new Date().toISOString(),
            error: "The provider refused the message.",
          },
        },
      })
      .where(eq(conversationMessages.id, messageId));
  });

export const retryQuillsConversationMessageSend = fixture({
  seed: async (env: ContractEnv, caller: string) => {
    const seeded = await seedBothMailboxes(env, caller);
    await failDelivery(env, env.a, seeded.a.messageId);
    await failDelivery(env, env.b, seeded.b.messageId);
    return seeded;
  },
  valid: ({ a }: MailboxSeed) => ({
    params: { conversationId: a.conversationId, messageId: a.messageId },
  }),
  foreign: ({ b }: MailboxSeed) => ({
    conversationId: b.conversationId,
    messageId: b.messageId,
  }),
});

export const getQuillsConversationMessageRaw = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({ params: { messageId: a.messageId } }),
  foreign: ({ b }: MailboxSeed) => ({ messageId: b.messageId }),
});

export const reprocessQuillsConversationMessage = fixture({
  seed: seedBothMailboxes,
  valid: ({ a }: MailboxSeed) => ({ params: { messageId: a.messageId } }),
  foreign: ({ b }: MailboxSeed) => ({ messageId: b.messageId }),
});

const mailboxCallbackReq = (
  workspaceId: string,
  userId: string,
  headers?: Record<string, string>,
) => ({
  params: { provider: "gmail" },
  query: {
    code: "fake-auth-code",
    state: mintMailboxOAuthState({
      workspaceId,
      userId,
      provider: "gmail",
      accountKind: "shared",
      codeVerifier: "pkce-verifier-contract",
    }),
  },
  headers: { "x-test-user": userId, ...headers },
});

export const completeQuillsMailboxOAuthCallback = fixture({
  // A new account per seed: each signed delivery connects a new mailbox, not a duplicate (409).
  seed: async (env: ContractEnv) => {
    installMailboxTestProviders(`${env.id("oauth")}@acme.test`);
    return env;
  },
  valid: (env: ContractEnv) => mailboxCallbackReq(env.a, env.owner),
  hidden: () => ["gmail-access-1", "gmail-refresh-1"],
  forged: (env: ContractEnv) => [
    {
      params: { provider: "gmail" },
      query: { code: "x", state: "forged.state" },
      headers: { "x-test-user": env.owner },
    },
  ],
  crossed: (env: ContractEnv) => [
    mailboxCallbackReq(env.b, env.outsider, { "x-test-user": env.owner }),
    mailboxCallbackReq(env.b, env.outsider),
  ],
  actor: (env: ContractEnv) =>
    env.scoped(env.a, async (_db, actor) => actor.principalId),
});
