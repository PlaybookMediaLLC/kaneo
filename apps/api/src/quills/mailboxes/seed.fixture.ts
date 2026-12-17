import type { ConversationId, EmailMailboxId, PrincipalId } from "@kaneo/ids";
import { and, eq } from "drizzle-orm";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import {
  conversationDrafts,
  conversationShares,
  emailMailboxes,
} from "../../database/quills/schema/email-mailboxes";
import { files } from "../../database/quills/schema/files";
import { principal } from "../../database/quills/schema/auth";
import * as kaneo from "../../database/schema";
import type { ContractEnv } from "../framework/contract";
import { sealMailboxCredentials } from "../framework/mailbox-crypto";
import { setMailboxHttpFetchForTest } from "../framework/mailbox-providers/http";
import { setImapSessionFactoryForTest } from "../framework/mailbox-providers/imap";
import {
  buildTestEml,
  createFakeGmailServer,
  createFakeImapServer,
} from "./__tests__/fake-providers.fixture";

export function installMailboxTestProviders(oauthEmail = "oauth@acme.test") {
  const fakeGmail = createFakeGmailServer(oauthEmail);
  const fakeImap = createFakeImapServer();
  setMailboxHttpFetchForTest(fakeGmail.handleFetch);
  setImapSessionFactoryForTest(async () => fakeImap.session);
  return { fakeGmail, fakeImap };
}

async function ensureMemberPrincipal(
  env: ContractEnv,
  workspaceId: string,
  userId: string,
  name: string,
): Promise<PrincipalId> {
  await env.db
    .insert(kaneo.userTable)
    .values({ id: userId, name, email: `${userId}@contract.test` })
    .onConflictDoNothing();
  await env.db
    .insert(kaneo.workspaceUserTable)
    .values({ workspaceId, userId, role: "member", joinedAt: new Date() })
    .onConflictDoNothing();
  return env.scoped(workspaceId, async (db) => {
    const [existing] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(eq(principal.kaneoUserId, userId))
      .limit(1);
    if (existing) return existing.id;
    const [created] = await db
      .insert(principal)
      .values({
        kaneoUserId: userId,
        role: "member",
        type: "user",
        displayName: name,
        createdAt: new Date(),
      })
      .returning({ id: principal.id });
    return created!.id;
  });
}

async function insertSealedMailbox(
  db: Parameters<Parameters<ContractEnv["scoped"]>[1]>[0],
  workspaceId: string,
  row: typeof emailMailboxes.$inferInsert,
  seal = true,
) {
  const [inserted] = await db
    .insert(emailMailboxes)
    .values(row)
    .returning({ id: emailMailboxes.id });
  if (seal) {
    const sealed = sealMailboxCredentials(
      { workspaceId, mailboxId: inserted!.id },
      {
        kind: "oauth",
        accessToken: "gmail-access-1",
        refreshToken: "gmail-refresh-1",
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
    );
    await db
      .update(emailMailboxes)
      .set({ encryptedCredentials: sealed })
      .where(eq(emailMailboxes.id, inserted!.id));
  }
  return inserted!.id;
}

async function seedWorkspaceMailboxes(
  env: ContractEnv,
  workspaceId: string,
  ownerUserId: string,
  tag: string,
  departedPrincipalId: PrincipalId,
) {
  return env.scoped(
    workspaceId,
    async (db, actor) => {
      const mailboxId = await insertSealedMailbox(db, workspaceId, {
        provider: "gmail",
        accountKind: "shared",
        emailAddress: `support-${tag}@acme.test`,
        displayName: "Support Mailbox",
        status: "active",
      });
      const ownMailboxId = await insertSealedMailbox(db, workspaceId, {
        provider: "gmail",
        accountKind: "private",
        ownerPrincipalId: actor.principalId,
        emailAddress: `own-${tag}@acme.test`,
        displayName: "My Mailbox",
        status: "active",
      });
      const departedMailboxId = await insertSealedMailbox(
        db,
        workspaceId,
        {
          provider: "gmail",
          accountKind: "private",
          ownerPrincipalId: departedPrincipalId,
          emailAddress: `departed-${tag}@acme.test`,
          displayName: "Departed Private",
          status: "active",
        },
        false,
      );
      return { mailboxId, ownMailboxId, departedMailboxId };
    },
    ownerUserId,
  );
}

async function seedMessageAndDraft(
  env: ContractEnv,
  opts: {
    workspaceId: string;
    ownerUserId: string;
    mailboxId: EmailMailboxId;
    conversationId: ConversationId;
    tag: string;
  },
) {
  return env.scoped(
    opts.workspaceId,
    async (db, actor) => {
      const [msg] = await db
        .insert(conversationMessages)
        .values({
          conversationId: opts.conversationId,
          principalId: actor.principalId,
          senderType: "visitor",
          content: "Original body",
          mailboxId: opts.mailboxId,
          externalMessageId: `ext-${opts.tag}`,
          externalThreadId: `thr-${opts.tag}`,
          metadata: { to: ["vip@client.test"] },
        })
        .returning({ id: conversationMessages.id });
      const rawBytes = buildTestEml({
        from: "vip@client.test",
        to: [`support-${opts.tag}@acme.test`],
        subject: "Private Thread",
        messageId: `raw-${opts.tag}@client.test`,
        text: "Reprocessed body",
      });
      await db.insert(files).values({
        name: "message.eml",
        contentType: "message/rfc822",
        family: "other",
        size: rawBytes.byteLength,
        sha256: "0".repeat(64),
        storageKey: `quills/${opts.workspaceId}/raw-${opts.tag}.eml`,
        previewStatus: "none",
        kind: "raw_eml",
        source: "email",
        messageId: msg!.id,
        uploadedById: actor.principalId,
      });
      await db.insert(conversationDrafts).values({
        conversationId: opts.conversationId,
        mailboxId: opts.mailboxId,
        authorPrincipalId: actor.principalId,
        toAddresses: ["vip@client.test"],
        ccAddresses: [],
        bccAddresses: [],
        bodyText: "Draft text",
      });
      return msg!.id;
    },
    opts.ownerUserId,
  );
}

async function seedThreadAndShare(
  env: ContractEnv,
  opts: {
    workspaceId: string;
    ownerUserId: string;
    mailboxId: EmailMailboxId;
    teammatePrincipalId: PrincipalId;
  },
) {
  return env.scoped(
    opts.workspaceId,
    async (db, actor) => {
      const [conv] = await db
        .insert(conversations)
        .values({
          visitorPrincipalId: actor.principalId,
          visitorEmail: "vip@client.test",
          channel: "email",
          source: "email",
          subject: "Private Thread",
          mailboxId: opts.mailboxId,
          visibility: "private",
          ownerPrincipalId: actor.principalId,
          aiExcluded: true,
        })
        .returning({ id: conversations.id });
      const [share] = await db
        .insert(conversationShares)
        .values({
          conversationId: conv!.id,
          sharedWithPrincipalId: opts.teammatePrincipalId,
          sharedByPrincipalId: actor.principalId,
          canReply: false,
        })
        .returning({ id: conversationShares.id });
      return { conversationId: conv!.id, shareId: share!.id };
    },
    opts.ownerUserId,
  );
}

async function seedMailboxSide(
  env: ContractEnv,
  workspaceId: string,
  ownerUserId: string,
) {
  const tag = env.id("mbx").slice(-6);
  const departedId = `dep_${tag}`;
  const departedPrincipalId = await ensureMemberPrincipal(
    env,
    workspaceId,
    departedId,
    "Departed Member",
  );
  const teammatePrincipalId = await ensureMemberPrincipal(
    env,
    workspaceId,
    `peer_${tag}`,
    "Peer Teammate",
  );
  const boxes = await seedWorkspaceMailboxes(
    env,
    workspaceId,
    ownerUserId,
    tag,
    departedPrincipalId,
  );
  await env.db
    .delete(kaneo.workspaceUserTable)
    .where(
      and(
        eq(kaneo.workspaceUserTable.workspaceId, workspaceId),
        eq(kaneo.workspaceUserTable.userId, departedId),
      ),
    );
  const thread = await seedThreadAndShare(env, {
    workspaceId,
    ownerUserId,
    mailboxId: boxes.mailboxId,
    teammatePrincipalId,
  });
  const messageId = await seedMessageAndDraft(env, {
    workspaceId,
    ownerUserId,
    mailboxId: boxes.mailboxId,
    conversationId: thread.conversationId,
    tag,
  });
  return { ...boxes, ...thread, messageId, teammatePrincipalId };
}

export async function seedBothMailboxes(env: ContractEnv, caller: string) {
  installMailboxTestProviders();
  return {
    a: await seedMailboxSide(env, env.a, caller),
    b: await seedMailboxSide(env, env.b, env.outsider),
    env,
  };
}
export type MailboxSeed = Awaited<ReturnType<typeof seedBothMailboxes>>;
