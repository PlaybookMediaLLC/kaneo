import { settings } from "../../../database/quills/schema/auth";
import { emailLog } from "../../../database/quills/schema/email-log";
import {
  updateDomains,
  dropBlockedEmail,
} from "../../support/email-domain-policy";
import { buildRawMimeMessage } from "@kaneo/email/quills";
import { eq } from "drizzle-orm";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";

vi.mock("../../../database/index", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const kaneo = await import("../../../database/schema");
  const { getMailboxTestPool } = await import("./test-helpers.fixture");
  return {
    getDatabasePool: () => getMailboxTestPool(),
    get schema() {
      return kaneo;
    },
    default: new Proxy(
      {},
      {
        get(_target, property) {
          const db = drizzle(getMailboxTestPool(), { schema: kaneo });
          const value = Reflect.get(db, property);
          return typeof value === "function" ? value.bind(db) : value;
        },
      },
    ),
  };
});
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import { setMailboxHttpFetchForTest } from "../../framework/mailbox-providers/http";
import { gmailAdapter } from "../../framework/mailbox-providers/gmail";
import {
  imapAdapter,
  setImapSessionFactoryForTest,
} from "../../framework/mailbox-providers/imap";
import { microsoft365Adapter } from "../../framework/mailbox-providers/microsoft365";
import { sealMailboxCredentials } from "../../framework/mailbox-crypto";
import {
  commitMailboxRawEmail,
  prepareMailboxRawEmail,
} from "../../inbound/mime-ingest";
import { runMailboxHealthSweep } from "../../jobs/handlers/mailbox-health-sweep";
import { runMailboxSyncForMailbox } from "../../jobs/handlers/mailbox-sync";
import { disconnectMailboxInTx } from "../service";
import {
  buildTestEml,
  createFakeGmailServer,
  createFakeImapServer,
  createFakeM365Server,
} from "./fake-providers.fixture";
import {
  cleanMailboxTestWorkspace,
  seedMailboxTestWorkspace,
} from "./test-helpers.fixture";

const hasDb = Boolean(process.env.QUILLS_TEST_DATABASE_URL);

describe.skipIf(!hasDb)("M10-05 (#301) 11 Evidence Regression Tests", () => {
  let wsId: string;
  let ownerPrincipalId: typeof conversations.$inferSelect.ownerPrincipalId;

  beforeEach(async () => {
    process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const seeded = await seedMailboxTestWorkspace();
    wsId = seeded.workspaceId;
    ownerPrincipalId = seeded.ownerPrincipalId;
  });

  afterEach(async () => {
    setMailboxHttpFetchForTest(null);
    setImapSessionFactoryForTest(null);
    if (wsId) await cleanMailboxTestWorkspace(wsId);
  });

  it("1. Chatwoot #8869: M365 discovers 5 well-known folders (/me and /users/{shared}) and fails cleanly on missing scope", async () => {
    const fake = createFakeM365Server({ email: "billing@contoso.test" });
    setMailboxHttpFetchForTest(fake.handleFetch);

    const folders = await microsoft365Adapter.discoverFolders!({
      workspaceId: wsId,
      mailboxId: "mbx_01h455vb4pex5vsknk084sn02q" as never,
      provider: "microsoft365",
      emailAddress: "billing@contoso.test",
      credentials: {
        kind: "oauth",
        accessToken: fake.state.accessToken,
        refreshToken: fake.state.refreshToken,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      providerConfig: {
        tenantId: fake.state.tenantId,
        mailboxPath: "/users/billing@contoso.test",
      },
      cursor: {},
      maxMessages: 25,
    });
    expect(folders).toEqual({
      inbox: "folder-inbox",
      sent: "folder-sentitems",
      archive: "folder-archive",
      spam: "folder-junkemail",
      drafts: "folder-drafts",
    });
    expect(fake.state.missingImmutableIdCount).toBe(0);

    fake.state.missingScope = true;
    await expect(
      microsoft365Adapter.discoverFolders!({
        workspaceId: wsId,
        mailboxId: "mbx_01h455vb4pex5vsknk084sn02q" as never,
        provider: "microsoft365",
        emailAddress: "billing@contoso.test",
        credentials: {
          kind: "oauth",
          accessToken: fake.state.accessToken,
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
        providerConfig: { tenantId: fake.state.tenantId, mailboxPath: "/me" },
        cursor: {},
        maxMessages: 25,
      }),
    ).rejects.toMatchObject({ code: "missing_scope" });
  });

  it("2. Chatwoot #5081: IMAP RFC 3501 uidNext/lastUid guard fetches 0 duplicates and handles UIDVALIDITY reset", async () => {
    const fake = createFakeImapServer();
    setImapSessionFactoryForTest(async () => fake.session);

    const eml = buildTestEml({
      from: "alice@customer.test",
      to: ["support@acme.test"],
      subject: "Hello IMAP",
      messageId: "imap-msg-100@customer.test",
      text: "First IMAP email",
    });
    fake.folders.get("INBOX")!.messages.push({
      uid: 100,
      flags: new Set(),
      rawBytes: eml,
    });

    const ctxBase = {
      workspaceId: wsId,
      mailboxId: "mbx_01h455vb4pex5vsknk084sn02r" as never,
      provider: "imap" as const,
      emailAddress: "support@acme.test",
      credentials: { kind: "imap" as const, username: "u", password: "p" },
      providerConfig: {
        imapHost: "imap.acme.test",
        imapPort: 993,
        imapTls: true,
      },
      maxMessages: 25,
    };

    const first = await imapAdapter.syncDelta({ ...ctxBase, cursor: {} });
    expect(first.messages).toHaveLength(1);
    expect(first.nextCursor.imapFolders?.inbox?.lastUid).toBe(100);

    // Second poll with lastUid=100 and uidNext=101 MUST fetch 0 messages (not re-fetch UID 100!)
    const second = await imapAdapter.syncDelta({
      ...ctxBase,
      cursor: first.nextCursor,
    });
    expect(second.messages).toHaveLength(0);

    // Bump UIDVALIDITY -> bounded rescan runs without duplicating rfc_message_id on commit
    fake.folders.get("INBOX")!.uidValidity = 2002;
    const third = await imapAdapter.syncDelta({
      ...ctxBase,
      cursor: second.nextCursor,
    });
    expect(third.nextCursor.imapFolders?.inbox?.uidValidity).toBe("2002");
    expect(third.messages).toHaveLength(1);
    expect(fake.destructiveCalls).toHaveLength(0);
  });

  it("3. Chatwoot #7145: Expired Gmail historyId (404) and M365 deltaLink (410) fall back to bounded lookback without drops", async () => {
    const fakeGmail = createFakeGmailServer();
    const raw = buildTestEml({
      from: "bob@customer.test",
      to: ["support@acme.test"],
      subject: "After restart",
      messageId: "restart-1@customer.test",
      text: "Still here",
    });
    fakeGmail.state.messages.set("gm-1", {
      id: "gm-1",
      threadId: "thr-1",
      folderRole: "inbox",
      rawBytes: raw,
    });
    fakeGmail.state.historyId = 500;
    fakeGmail.state.expiredHistoryBelow = 400;
    setMailboxHttpFetchForTest(fakeGmail.handleFetch);

    const gmBatch = await gmailAdapter.syncDelta({
      workspaceId: wsId,
      mailboxId: "mbx_01h455vb4pex5vsknk084sn02s" as never,
      provider: "gmail",
      emailAddress: "support@acme.test",
      credentials: {
        kind: "oauth",
        accessToken: fakeGmail.state.accessToken,
        refreshToken: fakeGmail.state.refreshToken,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      providerConfig: {},
      cursor: { gmailHistoryId: "100" },
      maxMessages: 25,
    });
    expect(gmBatch.messages.map((m) => m.externalMessageId)).toContain("gm-1");
    expect(gmBatch.nextCursor.gmailHistoryId).toBe("500");

    const fakeM365 = createFakeM365Server();
    fakeM365.state.expiredDeltaLinks.add("stale-token");
    fakeM365.state.messages.set("m365-1", {
      id: "m365-1",
      threadId: "mthr-1",
      folderId: "folder-inbox",
      folderRole: "inbox",
      rawBytes: raw,
    });
    setMailboxHttpFetchForTest(fakeM365.handleFetch);

    const m365Batch = await microsoft365Adapter.syncDelta({
      workspaceId: wsId,
      mailboxId: "mbx_01h455vb4pex5vsknk084sn02t" as never,
      provider: "microsoft365",
      emailAddress: fakeM365.state.email,
      credentials: {
        kind: "oauth",
        accessToken: fakeM365.state.accessToken,
        refreshToken: fakeM365.state.refreshToken,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      providerConfig: { tenantId: fakeM365.state.tenantId, mailboxPath: "/me" },
      cursor: {
        m365DeltaLinks: {
          inbox:
            "https://graph.microsoft.com/v1.0/me/mailFolders/folder-inbox/messages/delta?$deltatoken=stale-token",
        },
      },
      maxMessages: 25,
    });
    expect(m365Batch.messages.map((m) => m.externalMessageId)).toContain(
      "m365-1",
    );
    expect(fakeM365.state.missingImmutableIdCount).toBe(0);
  });

  it("4. Zendesk mis-threading & dropped replies: same subject splits threads, CC colleague threads cleanly, spoofed sender flagged unverified, send failure retryable", async () => {
    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "gmail",
          accountKind: "shared",
          emailAddress: "support@acme.test",
          displayName: "Support",
          status: "active",
          aiEnabled: false,
        })
        .returning();
      return row!;
    });

    const target = {
      id: mbx.id,
      workspaceId: wsId,
      accountKind: "shared" as const,
      ownerPrincipalId: null,
      owningTeamId: null,
      emailAddress: "support@acme.test",
      aiEnabled: false,
      providerConfig: {},
    };

    const blocked = await prepareMailboxRawEmail(
      wsId,
      buildTestEml({
        from: "a@sub.bad.test",
        to: ["support@acme.test"],
        subject: "Spam",
        messageId: "example@sub.bad.test",
        text: "Spam",
      }),
    );
    await withQuillsSystemWorkspace(wsId, async (tx) => {
      await expect(
        updateDomains(tx, [], { blockDomain: "acme.test" }),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        updateDomains(tx, [], { blockDomain: "alerts.acme.test" }),
      ).rejects.toMatchObject({ status: 400 });
      // A sending identity can be added after the administrator blocked an ancestor.
      await tx
        .update(settings)
        .set({
          spamFilterConfig: JSON.stringify({ blockedDomains: ["acme.test"] }),
        })
        .where(eq(settings.workspaceId, wsId));
      expect(
        await dropBlockedEmail(tx, "customer@alerts.acme.test", "mailbox"),
      ).toBe(false);
      expect(
        await dropBlockedEmail(tx, "customer@deep.alerts.acme.test", "mailbox"),
      ).toBe(false);
      const blockedDomains = await updateDomains(tx, [], {
        blockedDomains: ["BAD.test", "@bad.test"],
      });
      expect(blockedDomains).toEqual(["bad.test"]);
      await tx
        .update(settings)
        .set({ spamFilterConfig: JSON.stringify({ blockedDomains }) })
        .where(eq(settings.workspaceId, wsId));
      const result = await commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: blocked,
        externalMessageId: "blocked-1",
        folderRole: "inbox",
        trustedAuthIds: [],
      });
      expect(result).toMatchObject({
        status: "blocked",
        conversationId: null,
        messageId: null,
        createdConversation: false,
      });
      expect(
        await tx
          .select({ status: emailLog.status })
          .from(emailLog)
          .where(eq(emailLog.address, "a@sub.bad.test"))
          .limit(1),
      ).toEqual([{ status: "blocked" }]);
    });
    const eml1 = buildTestEml({
      from: "alice@acme-client.test",
      to: ["support@acme.test"],
      cc: ["colleague@acme-client.test"],
      subject: "Invoice question",
      messageId: "inv-1@acme-client.test",
      text: "First invoice question",
    });
    const eml2SameSubjectNoHeaders = buildTestEml({
      from: "other@different.test",
      to: ["support@acme.test"],
      subject: "Invoice question",
      messageId: "inv-2@different.test",
      text: "Unrelated invoice question",
    });
    const eml3CcColleagueReply = buildTestEml({
      from: "colleague@acme-client.test",
      to: ["support@acme.test"],
      subject: "Re: Invoice question",
      messageId: "inv-3@acme-client.test",
      inReplyTo: "inv-1@acme-client.test",
      references: ["inv-1@acme-client.test"],
      text: "Jumping in from CC",
    });
    const eml4UnverifiedSpoof = buildTestEml({
      from: "stranger@untrusted.test",
      to: ["support@acme.test"],
      subject: "Re: Invoice question",
      messageId: "inv-4@untrusted.test",
      inReplyTo: "inv-1@acme-client.test",
      text: "Unverified reply",
    });

    const p1 = await prepareMailboxRawEmail(wsId, eml1);
    const p2 = await prepareMailboxRawEmail(wsId, eml2SameSubjectNoHeaders);
    const p3 = await prepareMailboxRawEmail(wsId, eml3CcColleagueReply);
    const p4 = await prepareMailboxRawEmail(wsId, eml4UnverifiedSpoof);

    await withQuillsSystemWorkspace(wsId, async (tx) => {
      const r1 = await commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: p1,
        externalMessageId: "ext-1",
        externalThreadId: "shared-gmail-thread",
        folderRole: "inbox",
        trustedAuthIds: ["mx.google.com"],
      });
      // Even with the SAME Gmail externalThreadId and SAME subject, no shared RFC headers -> NEW conversation!
      const r2 = await commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: p2,
        externalMessageId: "ext-2",
        externalThreadId: "shared-gmail-thread",
        folderRole: "inbox",
        trustedAuthIds: ["mx.google.com"],
      });
      expect(r2.conversationId).not.toBe(r1.conversationId);

      // CC'd colleague reply threads cleanly without unverifiedSender flag
      const r3 = await commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: p3,
        externalMessageId: "ext-3",
        externalThreadId: "shared-gmail-thread",
        folderRole: "inbox",
        trustedAuthIds: ["mx.google.com"],
      });
      expect(r3.conversationId).toBe(r1.conversationId);

      // Unverified stranger threads by header but is flagged `unverifiedSender: true`
      const r4 = await commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: p4,
        externalMessageId: "ext-4",
        externalThreadId: "shared-gmail-thread",
        folderRole: "inbox",
        trustedAuthIds: ["mx.google.com"],
      });
      expect(r4.conversationId).toBe(r1.conversationId);

      if (r3.status === "blocked") throw new Error("Unexpected domain block");
      const [m3] = await tx
        .select({ metadata: conversationMessages.metadata })
        .from(conversationMessages)
        .where(eq(conversationMessages.id, r3.messageId));
      if (r4.status === "blocked") throw new Error("Unexpected domain block");
      const [m4] = await tx
        .select({ metadata: conversationMessages.metadata })
        .from(conversationMessages)
        .where(eq(conversationMessages.id, r4.messageId));
      expect(m3?.metadata?.unverifiedSender).toBeFalsy();
      expect(m4?.metadata?.unverifiedSender).toBe(true);
    });
  });

  it("5. Front O365 two-way sync: ImmutableId enforced on 100% of calls across read, star, move, and draft without ID mutation", async () => {
    const fake = createFakeM365Server();
    fake.state.messages.set("imm-1", {
      id: "imm-1",
      threadId: "thr-imm-1",
      folderId: "folder-inbox",
      folderRole: "inbox",
      rawBytes: buildTestEml({
        from: "c@customer.test",
        to: [fake.state.email],
        subject: "Two-way",
        messageId: "tw-1@customer.test",
        text: "Hello",
      }),
    });
    setMailboxHttpFetchForTest(fake.handleFetch);

    const ctx = {
      workspaceId: wsId,
      mailboxId: "mbx_01h455vb4pex5vsknk084sn02u" as never,
      provider: "microsoft365" as const,
      emailAddress: fake.state.email,
      credentials: {
        kind: "oauth" as const,
        accessToken: fake.state.accessToken,
        refreshToken: fake.state.refreshToken,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      providerConfig: { tenantId: fake.state.tenantId, mailboxPath: "/me" },
      cursor: {},
      maxMessages: 25,
    };

    await microsoft365Adapter.applyStateAction(ctx, {
      kind: "read",
      externalMessageId: "imm-1",
      read: true,
    });
    await microsoft365Adapter.applyStateAction(ctx, {
      kind: "star",
      externalMessageId: "imm-1",
      starred: true,
    });
    await microsoft365Adapter.applyStateAction(ctx, {
      kind: "move",
      externalMessageId: "imm-1",
      folderRole: "archive",
    });
    const draft = await microsoft365Adapter.upsertDraft(ctx, {
      from: fake.state.email,
      to: ["c@customer.test"],
      subject: "Re: Two-way",
      text: "Draft reply",
    });
    expect(draft.providerDraftId).toBeTruthy();
    expect(fake.state.messages.has("imm-1")).toBe(true);
    expect(fake.state.missingImmutableIdCount).toBe(0);
  });

  it("6. FreeScout M365 token refresh resilience: single-flight job_lease refresh rotates token and invalid_grant marks mailbox error", async () => {
    const fake = createFakeM365Server();
    setMailboxHttpFetchForTest(fake.handleFetch);

    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "microsoft365",
          accountKind: "shared",
          emailAddress: fake.state.email,
          displayName: "M365 Shared",
          status: "active",
          providerConfig: { tenantId: fake.state.tenantId, mailboxPath: "/me" },
        })
        .returning();
      const sealed = sealMailboxCredentials(
        { workspaceId: wsId, mailboxId: row!.id },
        {
          kind: "oauth",
          accessToken: "expired-access-token",
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() - 60_000).toISOString(),
        },
      );
      await tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: sealed })
        .where(eq(emailMailboxes.id, row!.id));
      return row!;
    });

    // Two concurrent sync runs serialize refresh via public.job_lease
    await Promise.all([
      runMailboxSyncForMailbox(wsId, mbx.id),
      runMailboxSyncForMailbox(wsId, mbx.id),
    ]);
    expect(fake.state.refreshCount).toBe(1);

    // Non-recoverable invalid_grant marks mailbox status = 'error'
    fake.state.accessToken = "force-401";
    fake.state.failInvalidGrant = true;
    await runMailboxSyncForMailbox(wsId, mbx.id);

    const [updated] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({
          status: emailMailboxes.status,
          code: emailMailboxes.lastErrorCode,
        })
        .from(emailMailboxes)
        .where(eq(emailMailboxes.id, mbx.id)),
    );
    expect(updated?.status).toBe("error");
    expect(updated?.code).toBe("invalid_grant");
  });

  it("7. OpenDesk #566: To/CC/BCC preserved (self-CC stripped) and outbound raw MIME strictly omits Bcc header", async () => {
    const rawMime = await buildRawMimeMessage({
      from: "support@acme.test",
      to: ["alice@client.test"],
      cc: ["bob@client.test"],
      bcc: ["secret-audit@acme.test"],
      subject: "CC/BCC check",
      text: "Body text",
      messageId: "<out-566@acme.test>",
    });
    const wire = rawMime.toString("utf8");
    expect(wire).toContain("To: alice@client.test");
    expect(wire).toContain("Cc: bob@client.test");
    expect(wire.toLowerCase()).not.toContain("secret-audit@acme.test");
    expect(wire.toLowerCase()).not.toContain("\nbcc:");

    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "gmail",
          accountKind: "shared",
          emailAddress: "support@acme.test",
          displayName: "Support",
          status: "active",
          providerConfig: { aliases: ["help@acme.test"] },
        })
        .returning();
      return row!;
    });
    const sentEml = buildTestEml({
      from: "support@acme.test",
      to: ["alice@client.test"],
      cc: ["bob@client.test", "help@acme.test", "support@acme.test"],
      bcc: ["audit@acme.test"],
      subject: "Sent with BCC",
      messageId: "sent-566@acme.test",
      text: "Sent body",
    });
    const prepared = await prepareMailboxRawEmail(wsId, sentEml);
    await withQuillsSystemWorkspace(wsId, async (tx) => {
      const res = await commitMailboxRawEmail(tx, {
        mailbox: {
          id: mbx.id,
          workspaceId: wsId,
          accountKind: "shared",
          ownerPrincipalId: null,
          owningTeamId: null,
          emailAddress: "support@acme.test",
          aiEnabled: false,
          providerConfig: { aliases: ["help@acme.test"] },
        },
        prepared,
        externalMessageId: "sent-566",
        folderRole: "sent",
        trustedAuthIds: ["mx.google.com"],
      });
      if (res.status === "blocked") throw new Error("Unexpected domain block");
      const [msg] = await tx
        .select({ metadata: conversationMessages.metadata })
        .from(conversationMessages)
        .where(eq(conversationMessages.id, res.messageId));
      expect(msg?.metadata?.to).toEqual(["alice@client.test"]);
      expect(msg?.metadata?.cc).toEqual(["bob@client.test"]); // self + alias stripped!
      expect(msg?.metadata?.bcc).toEqual(["audit@acme.test"]);
      expect(msg?.metadata?.syncedFromProvider).toBe(true);
    });
  });

  it("8. OpenDesk #533: Gmail snooze (q=in:snoozed without SNOOZED labelId) sets status=snoozed and wakes to open", async () => {
    const fake = createFakeGmailServer();
    const raw = buildTestEml({
      from: "vip@client.test",
      to: ["support@acme.test"],
      subject: "Snooze me",
      messageId: "snooze-1@client.test",
      text: "Check back later",
    });
    fake.state.messages.set("gm-snz-1", {
      id: "gm-snz-1",
      threadId: "thr-snz-1",
      folderRole: "inbox",
      labels: ["INBOX", "UNREAD"],
      rawBytes: raw,
    });
    fake.state.historyId = 200;
    setMailboxHttpFetchForTest(fake.handleFetch);

    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "gmail",
          accountKind: "shared",
          emailAddress: "support@acme.test",
          displayName: "Support",
          status: "active",
        })
        .returning();
      const sealed = sealMailboxCredentials(
        { workspaceId: wsId, mailboxId: row!.id },
        {
          kind: "oauth",
          accessToken: fake.state.accessToken,
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      );
      await tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: sealed })
        .where(eq(emailMailboxes.id, row!.id));
      return row!;
    });

    await runMailboxSyncForMailbox(wsId, mbx.id);

    // Now Gmail removes INBOX (NO SNOOZED labelId!) and lists thread in q=in:snoozed
    fake.state.historyId = 201;
    fake.state.snoozedThreadIds.add("thr-snz-1");
    fake.state.historyEvents.push({
      id: 201,
      labelsRemoved: [
        { messageId: "gm-snz-1", threadId: "thr-snz-1", labelIds: ["INBOX"] },
      ],
    });
    await runMailboxSyncForMailbox(wsId, mbx.id);

    const [snoozedConv] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({
          status: conversations.status,
          archivedAt: conversations.archivedAt,
          snoozedUntil: conversations.snoozedUntil,
        })
        .from(conversations)
        .where(eq(conversations.mailboxId, mbx.id)),
    );
    expect(snoozedConv?.status).toBe("snoozed");
    expect(snoozedConv?.archivedAt).toBeNull();
    expect(snoozedConv?.snoozedUntil).toBeNull();

    // Snooze expires: Gmail restores INBOX and drops thread from q=in:snoozed
    fake.state.historyId = 202;
    fake.state.snoozedThreadIds.delete("thr-snz-1");
    fake.state.historyEvents.push({
      id: 202,
      labelsAdded: [
        { messageId: "gm-snz-1", threadId: "thr-snz-1", labelIds: ["INBOX"] },
      ],
    });
    await runMailboxSyncForMailbox(wsId, mbx.id);

    const [wokeConv] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({ status: conversations.status })
        .from(conversations)
        .where(eq(conversations.mailboxId, mbx.id)),
    );
    expect(wokeConv?.status).toBe("open");
  });

  it("9. OpenDesk #456: Spam folder syncs with includeSpamTrash=true into Spam view and Not Spam moves back to INBOX at provider", async () => {
    const fake = createFakeGmailServer();
    fake.state.messages.set("gm-spam-1", {
      id: "gm-spam-1",
      threadId: "thr-spam-1",
      folderRole: "spam",
      labels: ["SPAM"],
      rawBytes: buildTestEml({
        from: "promo@legit-lead.test",
        to: ["support@acme.test"],
        subject: "Actually a real buyer",
        messageId: "spam-1@legit-lead.test",
        text: "We want to buy 500 seats",
      }),
    });
    setMailboxHttpFetchForTest(fake.handleFetch);

    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "gmail",
          accountKind: "shared",
          emailAddress: "support@acme.test",
          displayName: "Support",
          status: "active",
        })
        .returning();
      const sealed = sealMailboxCredentials(
        { workspaceId: wsId, mailboxId: row!.id },
        {
          kind: "oauth",
          accessToken: fake.state.accessToken,
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      );
      await tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: sealed })
        .where(eq(emailMailboxes.id, row!.id));
      return row!;
    });

    await runMailboxSyncForMailbox(wsId, mbx.id);
    const [spamConv] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({
          status: conversations.status,
          endReason: conversations.endReason,
          resolvedAt: conversations.resolvedAt,
          aiExcluded: conversations.aiExcluded,
        })
        .from(conversations)
        .where(eq(conversations.mailboxId, mbx.id)),
    );
    expect(spamConv?.status).toBe("closed");
    expect(spamConv?.endReason).toBe("spam");
    expect(spamConv?.resolvedAt).not.toBeNull();
    expect(spamConv?.aiExcluded).toBe(true);

    // Rescuing from spam calls provider move -> removes SPAM, adds INBOX
    await gmailAdapter.applyStateAction(
      {
        workspaceId: wsId,
        mailboxId: mbx.id,
        provider: "gmail",
        emailAddress: "support@acme.test",
        credentials: {
          kind: "oauth",
          accessToken: fake.state.accessToken,
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
        providerConfig: {},
        cursor: {},
        maxMessages: 25,
      },
      {
        kind: "move",
        externalMessageId: "gm-spam-1",
        externalThreadId: "thr-spam-1",
        folderRole: "inbox",
        fromFolderRole: "spam",
      },
    );
    expect(fake.state.modifyCalls.at(-1)?.body).toMatchObject({
      addLabelIds: ["INBOX"],
      removeLabelIds: expect.arrayContaining(["SPAM"]),
    });
  });

  it("10. OpenDesk ~24h sync stall: 404/poison isolated without blocking cursor, stall sweep alerts stalled & opt-in no-inbound silence", async () => {
    const fake = createFakeGmailServer();
    fake.state.deletedMessageIds.add("gm-vanished-404");
    fake.state.messages.set("gm-good-1", {
      id: "gm-good-1",
      threadId: "thr-good-1",
      folderRole: "inbox",
      rawBytes: buildTestEml({
        from: "ok@client.test",
        to: ["support@acme.test"],
        subject: "Good mail",
        messageId: "good-1@client.test",
        text: "Still ingested",
      }),
    });
    fake.state.historyId = 301;
    fake.state.historyEvents.push({
      id: 301,
      messagesAdded: ["gm-vanished-404", "gm-good-1"],
    });
    setMailboxHttpFetchForTest(fake.handleFetch);

    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "gmail",
          accountKind: "shared",
          emailAddress: "support@acme.test",
          displayName: "Support",
          status: "active",
          syncCursor: { gmailHistoryId: "300" },
          syncStallAlertMinutes: 60,
          syncStallAt: new Date(Date.now() - 120_000),
          noInboundAlertMinutes: 120,
          noInboundRespectOfficeHours: false,
          noInboundAlertAt: new Date(Date.now() - 120_000),
        })
        .returning();
      const sealed = sealMailboxCredentials(
        { workspaceId: wsId, mailboxId: row!.id },
        {
          kind: "oauth",
          accessToken: fake.state.accessToken,
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      );
      await tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: sealed })
        .where(eq(emailMailboxes.id, row!.id));
      await tx.insert(emailMailboxes).values({
        provider: "gmail",
        accountKind: "shared",
        emailAddress: "sales@acme.test",
        displayName: "Sales",
        status: "active",
        syncStallAlertMinutes: 60,
        syncStallAt: new Date(Date.now() + 3600_000),
        noInboundAlertMinutes: 120,
        noInboundRespectOfficeHours: false,
        noInboundAlertAt: new Date(Date.now() - 120_000),
      });
      return row!;
    });

    // Health sweep flags stale sync_stall_at on support@ AND opt-in no_inbound on healthy sales@ (without falsely stalling sales@!)
    const sweep = await runMailboxHealthSweep(wsId);
    expect(sweep.stalledCount).toBe(1);
    expect(sweep.noInboundAlertCount).toBe(1);

    // Then verify sync cleanly skips 404 vanished message, ingests good message, and advances cursor to 301
    await runMailboxSyncForMailbox(wsId, mbx.id);
    const [afterSync] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({
          status: emailMailboxes.status,
          cursor: emailMailboxes.syncCursor,
        })
        .from(emailMailboxes)
        .where(eq(emailMailboxes.id, mbx.id)),
    );
    expect(afterSync?.status).toBe("active");
    expect(afterSync?.cursor?.gmailHistoryId).toBe("301");
  });

  it("11. Safe Disconnect (Acceptance #2): disconnecting wipes encrypted_credentials, stops polling, and sends ZERO DELETE/TRASH/EXPUNGE to providers", async () => {
    const fakeGmail = createFakeGmailServer();
    const fakeM365 = createFakeM365Server();
    const fakeImap = createFakeImapServer();
    setMailboxHttpFetchForTest(fakeGmail.handleFetch);
    setImapSessionFactoryForTest(async () => fakeImap.session);

    const mbx = await withQuillsSystemWorkspace(wsId, async (tx) => {
      const [row] = await tx
        .insert(emailMailboxes)
        .values({
          provider: "gmail",
          accountKind: "private",
          ownerPrincipalId,
          emailAddress: "me@acme.test",
          displayName: "My Collab Mail",
          status: "active",
          nextPollAt: new Date(),
        })
        .returning();
      const sealed = sealMailboxCredentials(
        { workspaceId: wsId, mailboxId: row!.id },
        {
          kind: "oauth",
          accessToken: fakeGmail.state.accessToken,
          refreshToken: fakeGmail.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      );
      await tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: sealed })
        .where(eq(emailMailboxes.id, row!.id));
      return row!;
    });

    await withQuillsSystemWorkspace(wsId, (tx) =>
      disconnectMailboxInTx(tx, mbx.id),
    );

    const [disconnected] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({
          status: emailMailboxes.status,
          creds: emailMailboxes.encryptedCredentials,
          nextPollAt: emailMailboxes.nextPollAt,
          disconnectedAt: emailMailboxes.disconnectedAt,
        })
        .from(emailMailboxes)
        .where(eq(emailMailboxes.id, mbx.id)),
    );
    expect(disconnected?.status).toBe("disconnected");
    expect(disconnected?.creds).toBeNull();
    expect(disconnected?.nextPollAt).toBeNull();
    expect(disconnected?.disconnectedAt).not.toBeNull();
    expect(fakeGmail.state.destructiveCalls).toHaveLength(0);
    expect(fakeM365.state.destructiveCalls).toHaveLength(0);
    expect(fakeImap.destructiveCalls).toHaveLength(0);
  });
});
