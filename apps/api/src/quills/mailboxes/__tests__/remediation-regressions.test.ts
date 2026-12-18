import { eq, sql } from "drizzle-orm";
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
import {
  conversationDraftFiles,
  conversationDrafts,
  emailMailboxes,
} from "../../../database/quills/schema/email-mailboxes";
import { files } from "../../../database/quills/schema/files";
import { jobQueue } from "../../../database/quills/schema/job-queue";
import { workItemLinks } from "../../../database/quills/schema/work-item-links";
import { recordQuillsChange } from "../../events";
import { gmailAdapter } from "../../framework/mailbox-providers/gmail";
import { setMailboxHttpFetchForTest } from "../../framework/mailbox-providers/http";
import { mintMailboxOAuthState } from "../../framework/signed";
import {
  commitMailboxRawEmail,
  prepareMailboxRawEmail,
} from "../../inbound/mime-ingest";
import { parseRawRfc822 } from "../../inbound/mime-parser";
import { fanOut } from "../../jobs/fanout";
import { resolvePrivateEventRecipients } from "../../jobs/private-recipients";
import { reparentWorkItemLinks } from "../../links/lifecycle";
import { normalizeNodeId } from "../../links/node-ids";
import { isEchoOfLastWrite, recordSyncHop } from "../../links/sync-ledger";
import { scrubCustomerMailboxData } from "../../privacy/erase-mailbox-data";
import { mailboxOAuthCallback } from "../oauth-callback";
import { mailboxOAuthRedirectUri } from "../schemas";
import { buildTestEml, createFakeGmailServer } from "./fake-providers.fixture";
import {
  cleanMailboxTestWorkspace,
  seedMailboxTestWorkspace,
} from "./test-helpers.fixture";

const hasDb = Boolean(process.env.QUILLS_TEST_DATABASE_URL);
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

describe("M10 Remediation Unit Regressions", () => {
  beforeEach(() => {
    process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY =
      "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";
  });

  it("mounts mailbox OAuth callback under a single /signed/ prefix matching mailboxOAuthRedirectUri", () => {
    const paths = mailboxOAuthCallback.routes.map((route) => route.path);
    expect(paths).toContain("/signed/mailboxes/:provider/callback");
    expect(paths.some((p) => p.includes("/signed/signed/"))).toBe(false);
    expect(mailboxOAuthRedirectUri("gmail")).toMatch(
      /\/quills-public\/signed\/mailboxes\/gmail\/callback$/,
    );
  });

  it("encrypts PKCE codeVerifier inside v2 mailbox OAuth state", () => {
    const verifier = "super-secret-pkce-verifier-value-1234567890";
    const state = mintMailboxOAuthState({
      workspaceId: "ws_test",
      userId: "usr_test",
      provider: "gmail",
      accountKind: "shared",
      codeVerifier: verifier,
    });
    expect(state.startsWith("v2.")).toBe(true);
    expect(state).not.toContain(verifier);
    for (const part of state.split(".")) {
      const decoded = Buffer.from(part, "base64url").toString("utf8");
      expect(decoded).not.toContain(verifier);
    }
  });

  it("extracts inline data:image/* URIs before HTML sanitization strips them", async () => {
    const eml = buildTestEml({
      from: "alice@customer.test",
      to: ["support@acme.test"],
      subject: "Inline screenshot",
      messageId: "data-uri-1@customer.test",
      text: "See attached",
      html: `<p>Hi</p><img src="data:image/png;base64,${TINY_PNG_B64}" alt="dot">`,
    });
    const parsed = await parseRawRfc822(eml);
    expect(parsed.extractedDataImages).toHaveLength(1);
    expect(parsed.extractedDataImages[0]?.contentType).toBe("image/png");
    expect(parsed.htmlBody).toContain('src="__QUILLS_INLINE_IMG_0__"');
  });

  it("drains Gmail >maxMessages bursts across ticks without advancing historyId early", async () => {
    const fake = createFakeGmailServer();
    for (let i = 1; i <= 4; i += 1) {
      const raw = buildTestEml({
        from: `user${i}@customer.test`,
        to: ["support@acme.test"],
        subject: `Burst ${i}`,
        messageId: `burst-${i}@customer.test`,
        text: `Body ${i}`,
      });
      fake.state.messages.set(`gm-b-${i}`, {
        id: `gm-b-${i}`,
        threadId: `thr-b-${i}`,
        folderRole: "inbox",
        rawBytes: raw,
      });
      fake.state.historyEvents.push({
        id: 100 + i,
        messagesAdded: [`gm-b-${i}`],
      });
    }
    fake.state.historyId = 104;
    setMailboxHttpFetchForTest(fake.handleFetch);
    try {
      const baseCtx = {
        workspaceId: "ws_gmail",
        mailboxId: "mbx_01h455vb4pex5vsknk084sn02z" as never,
        provider: "gmail" as const,
        emailAddress: "support@acme.test",
        credentials: {
          kind: "oauth" as const,
          accessToken: fake.state.accessToken,
          refreshToken: fake.state.refreshToken,
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
        providerConfig: {},
        maxMessages: 2,
      };
      const tick1 = await gmailAdapter.syncDelta({
        ...baseCtx,
        cursor: { gmailHistoryId: "100" },
      });
      expect(tick1.messages).toHaveLength(2);
      expect(tick1.hasMore).toBe(true);
      expect(tick1.nextCursor.gmailHistoryId).toBe("100");
      expect(tick1.nextCursor.gmailPendingIds).toHaveLength(2);

      const tick2 = await gmailAdapter.syncDelta({
        ...baseCtx,
        cursor: tick1.nextCursor,
      });
      expect(tick2.messages).toHaveLength(2);
      expect(tick2.hasMore).toBe(false);
      expect(tick2.nextCursor.gmailHistoryId).toBe("104");
      expect(tick2.nextCursor.gmailPendingIds).toBeUndefined();
    } finally {
      setMailboxHttpFetchForTest(null);
    }
  });

  it("drains M365 >maxMessages delta pages without livelock and chunks >3 MiB uploads on outlook.office.com", async () => {
    const { microsoft365Adapter } =
      await import("../../framework/mailbox-providers/microsoft365");
    const putRanges: string[] = [];
    const seenIds = new Set<string>();
    let deltaCalls = 0;
    const rawSample = buildTestEml({
      from: "c@example.test",
      to: ["support@acme.test"],
      subject: "M365 Burst",
      messageId: "<m365-burst@example.test>",
      text: "Hello M365",
    });
    setMailboxHttpFetchForTest(async (input, init) => {
      const url = String(input);
      if (url.includes("/mailFolders/inbox/messages/delta")) {
        deltaCalls += 1;
        return new Response(
          JSON.stringify({
            value: Array.from({ length: 4 }, (_, i) => ({
              id: `m365-msg-${i}`,
              conversationId: `conv-${i}`,
              isRead: false,
            })),
            "@odata.deltaLink":
              "https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta?$deltatoken=final",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.endsWith("/$value")) {
        return new Response(Buffer.from(rawSample), { status: 200 });
      }
      if (url.endsWith("/messages") && init?.method === "POST") {
        return new Response(
          JSON.stringify({ id: "draft_big", internetMessageId: "<big@m365>" }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/createUploadSession")) {
        return new Response(
          JSON.stringify({
            uploadUrl:
              "https://outlook.office.com/api/v2.0/me/messages/draft_big/attachments/session1",
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (
        url.startsWith("https://outlook.office.com/") &&
        init?.method === "PUT"
      ) {
        const hdrs = new Headers(init.headers);
        putRanges.push(hdrs.get("content-range") ?? "");
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (url.endsWith("/send")) {
        return new Response(null, { status: 202 });
      }
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    });
    try {
      const baseCtx = {
        workspaceId: "ws_m365",
        mailboxId: "mbx_01h455vb4pex5vsknk084sn02z" as never,
        provider: "microsoft365" as const,
        emailAddress: "support@acme.test",
        credentials: {
          kind: "oauth" as const,
          accessToken: "tok",
          refreshToken: "ref",
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
        providerConfig: { folderOverrides: { inbox: "inbox" } },
        maxMessages: 2,
      };
      const t1 = await microsoft365Adapter.syncDelta({
        ...baseCtx,
        cursor: {},
      });
      for (const m of t1.messages) seenIds.add(m.externalMessageId);
      expect(t1.messages).toHaveLength(2);
      expect(t1.hasMore).toBe(true);
      expect(t1.nextCursor.m365DeltaLinks?.inbox).toBeUndefined();

      const t2 = await microsoft365Adapter.syncDelta({
        ...baseCtx,
        cursor: t1.nextCursor,
      });
      for (const m of t2.messages) seenIds.add(m.externalMessageId);
      expect(t2.messages).toHaveLength(2);
      expect(t2.hasMore).toBe(false);
      expect(seenIds.size).toBe(4);
      expect(deltaCalls).toBe(1);
      expect(t2.nextCursor.m365DeltaLinks?.inbox).toContain("deltatoken=final");

      // Chunked >3 MiB attachment upload against outlook.office.com
      const bigBytes = Buffer.alloc(4 * 1024 * 1024 + 512, 65);
      await microsoft365Adapter.sendMessage(
        { ...baseCtx, cursor: {} },
        {
          from: "support@acme.test",
          to: ["client@example.test"],
          subject: "Large file",
          text: "Attached",
          messageId: "<big@acme.test>",
          attachments: [
            {
              filename: "report.bin",
              contentType: "application/octet-stream",
              content: bigBytes,
            },
          ],
        },
      );
      expect(putRanges).toEqual([
        `bytes 0-${3 * 1024 * 1024 - 1}/${bigBytes.byteLength}`,
        `bytes ${3 * 1024 * 1024}-${bigBytes.byteLength - 1}/${bigBytes.byteLength}`,
      ]);
    } finally {
      setMailboxHttpFetchForTest(null);
    }
  });

  it("advances IMAP lastUid past oversize tail stub and sets secured flag on openSmtpLookupSocket", async () => {
    const net = await import("node:net");
    const { openSmtpLookupSocket } = await import("@kaneo/email/quills");
    const { imapAdapter, setImapSessionFactoryForTest } =
      await import("../../framework/mailbox-providers/imap");

    setImapSessionFactoryForTest(async () => ({
      list: async () => [{ path: "INBOX", specialUse: "\\Inbox" }],
      selectFolder: async () => ({ uidValidity: 1n, uidNext: 42 }),
      fetchRange: async () => [
        {
          uid: 41,
          flags: new Set(),
          rawBytes: new Uint8Array(0),
          oversize: true,
        },
      ],
      moveMessage: async () => {},
      setFlags: async () => {},
      append: async () => 1,
      close: async () => {},
    }));
    try {
      const batch = await imapAdapter.syncDelta({
        workspaceId: "ws_imap",
        mailboxId: "mbx_01h455vb4pex5vsknk084sn02z" as never,
        provider: "imap",
        emailAddress: "ops@acme.test",
        credentials: {
          kind: "imap",
          username: "ops@acme.test",
          password: "secret",
        },
        providerConfig: { imapHost: "imap.acme.test", imapPort: 993 },
        cursor: {
          imapFolders: {
            inbox: { providerFolderId: "INBOX", uidValidity: "1", lastUid: 40 },
          },
        },
        maxMessages: 25,
      });
      expect(batch.nextCursor.imapFolders?.inbox?.lastUid).toBe(41);
      expect(batch.poisonMessages).toEqual([
        { externalMessageId: "INBOX:1:41", errorCode: "oversize" },
      ]);
    } finally {
      setImapSessionFactoryForTest(null);
    }

    const server = net.createServer();
    await new Promise<void>((res) =>
      server.listen(0, "127.0.0.1", () => res()),
    );
    const addr = server.address() as { port: number };
    try {
      const result = await new Promise<{
        secured: boolean;
        sock: { destroy: () => void };
      }>((resolve, reject) => {
        openSmtpLookupSocket(
          {
            host: "127.0.0.1",
            port: addr.port,
            secure: false,
            lookup: (_h, _o, cb) => cb(null, "127.0.0.1", 4),
          },
          (err, res) => {
            if (err || !res) reject(err ?? new Error("missing socket"));
            else resolve({ secured: res.secured, sock: res.connection });
          },
        );
      });
      expect(result.secured).toBe(false);
      result.sock.destroy();
    } finally {
      await new Promise<void>((res) => server.close(() => res()));
    }
  });
});

describe.skipIf(!hasDb)("M10 Remediation DB Regressions", () => {
  let wsId: string;
  let ownerUserId: string;
  let memberUserId: string;
  let ownerPrincipalId: typeof conversations.$inferSelect.ownerPrincipalId;
  let memberPrincipalId: typeof conversations.$inferSelect.ownerPrincipalId;

  beforeEach(async () => {
    const seeded = await seedMailboxTestWorkspace();
    wsId = seeded.workspaceId;
    ownerUserId = seeded.ownerUserId;
    memberUserId = seeded.memberUserId;
    ownerPrincipalId = seeded.ownerPrincipalId;
    memberPrincipalId = seeded.memberPrincipalId;
  });

  afterEach(async () => {
    if (wsId) await cleanMailboxTestWorkspace(wsId);
  });

  it("treats spoofed own-address inbox email as visitor and marks unverifiedSender", async () => {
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
      return row!;
    });
    const seedEml = buildTestEml({
      from: "alice@customer.test",
      to: ["support@acme.test"],
      subject: "Account help",
      messageId: "seed-1@customer.test",
      text: "Hello",
    });
    const spoofEml = buildTestEml({
      from: "support@acme.test",
      to: ["support@acme.test"],
      subject: "Re: Account help",
      messageId: "spoof-1@evil.test",
      inReplyTo: "seed-1@customer.test",
      text: "Fake agent message",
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
    const p1 = await prepareMailboxRawEmail(wsId, seedEml);
    await withQuillsSystemWorkspace(wsId, (tx) =>
      commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: p1,
        externalMessageId: "ext-1",
        folderRole: "inbox",
        trustedAuthIds: ["mx.google.com"],
      }),
    );
    const p2 = await prepareMailboxRawEmail(wsId, spoofEml);
    const res = await withQuillsSystemWorkspace(wsId, (tx) =>
      commitMailboxRawEmail(tx, {
        mailbox: target,
        prepared: p2,
        externalMessageId: "ext-2",
        folderRole: "inbox",
        trustedAuthIds: ["mx.google.com"],
      }),
    );
    if (res.status !== "ingested")
      throw new Error(
        `Expected spoofed mail to be ingested, got ${res.status}`,
      );
    const [msg] = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx
        .select({
          senderType: conversationMessages.senderType,
          metadata: conversationMessages.metadata,
        })
        .from(conversationMessages)
        .where(eq(conversationMessages.id, res.messageId)),
    );
    expect(msg?.senderType).toBe("visitor");
    expect(msg?.metadata?.unverifiedSender).toBe(true);
  });

  it("routes private message.created to quills.mail only and targets share_revoked eviction only to revoked users", async () => {
    const { convId, msgEventId, revokeEventId } =
      await withQuillsSystemWorkspace(wsId, async (tx) => {
        const [conv] = await tx
          .insert(conversations)
          .values({
            visitorPrincipalId: ownerPrincipalId!,
            visitorEmail: "vip@external.test",
            channel: "email",
            source: "email",
            visibility: "private",
            ownerPrincipalId: ownerPrincipalId!,
            aiExcluded: true,
          })
          .returning({ id: conversations.id });
        const [msg] = await tx
          .insert(conversationMessages)
          .values({
            conversationId: conv!.id,
            principalId: ownerPrincipalId!,
            senderType: "agent",
            content: "Private reply",
          })
          .returning({ id: conversationMessages.id });
        const actor = {
          principalId: ownerPrincipalId!,
          userId: ownerUserId,
          kind: "teammate" as const,
        };
        const ev1 = await recordQuillsChange(tx, actor, {
          type: "message.created",
          entityType: "conversation_message",
          entityId: msg!.id,
          payload: { conversationId: conv!.id },
        });
        const ev2 = await recordQuillsChange(tx, actor, {
          type: "conversation.share_revoked",
          entityType: "conversation",
          entityId: conv!.id,
          payload: {
            conversationId: conv!.id,
            revokedPrincipalId: memberPrincipalId!,
          },
        });
        return { convId: conv!.id, msgEventId: ev1, revokeEventId: ev2 };
      });

    await fanOut(wsId, msgEventId);
    const queued = await withQuillsSystemWorkspace(wsId, (tx) =>
      tx.select({ queue: jobQueue.queue }).from(jobQueue),
    );
    expect(
      queued.map((q) => q.queue).filter((q) => q !== "quills.event"),
    ).toEqual(["quills.mail"]);

    const target = await resolvePrivateEventRecipients(wsId, revokeEventId);
    expect(target.kind).toBe("private");
    if (target.kind === "private") {
      expect(target.authorizedUserIds.has(ownerUserId)).toBe(true);
      expect(target.revokedUserIds.has(ownerUserId)).toBe(false);
      expect(target.revokedUserIds.has(memberUserId)).toBe(true);
    }
    expect(convId).toBeTruthy();
  });

  it("reparents and dedupes work_item_links without UUID cast errors and scrubs draft files/emails", async () => {
    const { survivingId, draftFileId, otherDraftId } =
      await withQuillsSystemWorkspace(wsId, async (tx) => {
        const [convA] = await tx
          .insert(conversations)
          .values({
            visitorPrincipalId: ownerPrincipalId!,
            visitorEmail: "erase@customer.test",
            channel: "email",
            source: "email",
          })
          .returning({ id: conversations.id });
        const [convB] = await tx
          .insert(conversations)
          .values({
            visitorPrincipalId: ownerPrincipalId!,
            visitorEmail: "other@customer.test",
            channel: "email",
            source: "email",
          })
          .returning({ id: conversations.id });
        const [surviving] = await tx
          .insert(workItemLinks)
          .values({
            sourceType: "conversation",
            sourceId: normalizeNodeId("conversation", convB!.id),
            targetType: "task",
            targetId: "task_dedupe_1",
            relation: "tracks",
          })
          .returning({ id: workItemLinks.id });
        await tx.insert(workItemLinks).values({
          sourceType: "conversation",
          sourceId: normalizeNodeId("conversation", convA!.id),
          targetType: "task",
          targetId: "task_dedupe_1",
          relation: "tracks",
        });

        const reparented = await reparentWorkItemLinks(
          tx,
          "conversation",
          convA!.id,
          convB!.id,
        );
        expect(reparented[0]?.action).toBe("deduped");

        const [fileRow] = await tx
          .insert(files)
          .values({
            storageKey: `draft-${convA!.id}.txt`,
            name: "draft.txt",
            contentType: "text/plain",
            declaredType: "text/plain",
            family: "text",
            size: 10,
            sha256: "a".repeat(64),
            source: "upload",
            kind: "attachment",
            uploadedById: ownerPrincipalId!,
          })
          .returning({ id: files.id });
        const [draftA] = await tx
          .insert(conversationDrafts)
          .values({
            conversationId: convA!.id,
            authorPrincipalId: ownerPrincipalId!,
            toAddresses: ["erase@customer.test"],
            bodyText: "Draft A",
          })
          .returning({ id: conversationDrafts.id });
        await tx.insert(conversationDraftFiles).values({
          draftId: draftA!.id,
          fileId: fileRow!.id,
        });
        const [draftB] = await tx
          .insert(conversationDrafts)
          .values({
            conversationId: convB!.id,
            authorPrincipalId: ownerPrincipalId!,
            toAddresses: ["other@customer.test"],
            ccAddresses: ["ERASE@customer.test", "keep@customer.test"],
            bodyText: "Draft B",
          })
          .returning({ id: conversationDrafts.id });

        await scrubCustomerMailboxData(
          tx,
          [convA!.id],
          ["erase@customer.test"],
        );

        await recordSyncHop(tx, {
          hopKey: "echo-test-old",
          eventId: "ev-echo-1",
          entityType: "task",
          entityId: "task_echo_1",
          entityVersion: "1",
          origin: "quills:post:p1",
          direction: "outbound",
          status: "applied",
        });
        expect(
          await isEchoOfLastWrite(tx, {
            entityType: "task",
            entityId: "task_echo_1",
            incomingOrigin: "quills:post:p1",
            incomingVersion: "1",
          }),
        ).toBe(true);
        await tx.execute(
          sql`UPDATE quills.sync_ledger SET created_at = now() - interval '5 minutes' WHERE hop_key = 'echo-test-old'`,
        );
        expect(
          await isEchoOfLastWrite(tx, {
            entityType: "task",
            entityId: "task_echo_1",
            incomingOrigin: "quills:post:p1",
            incomingVersion: "1",
          }),
        ).toBe(false);

        return {
          survivingId: surviving!.id,
          draftFileId: fileRow!.id,
          otherDraftId: draftB!.id,
        };
      });

    const [linkRow, fileRows, draftBRow] = await withQuillsSystemWorkspace(
      wsId,
      async (tx) => {
        const [l] = await tx
          .select({ metadata: workItemLinks.metadata })
          .from(workItemLinks)
          .where(eq(workItemLinks.id, survivingId));
        const f = await tx
          .select({ id: files.id })
          .from(files)
          .where(eq(files.id, draftFileId));
        const [d] = await tx
          .select({ ccAddresses: conversationDrafts.ccAddresses })
          .from(conversationDrafts)
          .where(eq(conversationDrafts.id, otherDraftId));
        return [l, f, d] as const;
      },
    );
    expect(linkRow?.metadata?.mergedFromIds?.length).toBe(1);
    expect(fileRows).toHaveLength(0);
    expect(draftBRow?.ccAddresses).toEqual(["keep@customer.test"]);
  });
});
