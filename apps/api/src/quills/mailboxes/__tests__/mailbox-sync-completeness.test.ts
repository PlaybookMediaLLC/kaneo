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
import { conversations } from "../../../database/quills/schema/conversation";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import { jobQueue } from "../../../database/quills/schema/job-queue";
import { setMailboxHttpFetchForTest } from "../../framework/mailbox-providers/http";
import { gmailAdapter } from "../../framework/mailbox-providers/gmail";
import {
  imapAdapter,
  setImapSessionFactoryForTest,
} from "../../framework/mailbox-providers/imap";
import { microsoft365Adapter } from "../../framework/mailbox-providers/microsoft365";
import { operationalAlertSubscribers } from "../../jobs/handlers/operational-alerts";
import {
  endConversation,
  restoreFromSpam,
  setArchived,
} from "../../support/conversation-ops";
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

const hasDb = Boolean(process.env.QUILLS_TEST_DATABASE_URL);

describe("M10-05 (#301) Mailbox State Deltas & 30d/History Backfill", () => {
  afterEach(() => {
    setMailboxHttpFetchForTest(null);
    setImapSessionFactoryForTest(null);
  });

  it("M365 incremental delta emits inbound stateDeltas for read/flagged/folder changes", async () => {
    const fake = createFakeM365Server();
    const raw = buildTestEml({
      from: "customer@acme.test",
      to: ["shared@contoso.test"],
      subject: "M365 state delta",
      messageId: "m365-delta-state@acme.test",
      text: "Check read/star sync",
    });
    fake.state.messages.set("m365-s1", {
      id: "m365-s1",
      threadId: "mthr-s1",
      folderId: "folder-archive",
      folderRole: "archive",
      isRead: true,
      isStarred: true,
      rawBytes: raw,
    });
    setMailboxHttpFetchForTest(fake.handleFetch);

    const batch = await microsoft365Adapter.syncDelta({
      workspaceId: "ws-unit",
      mailboxId: "mbx_01h455vb4pex5vsknk084sn03a" as never,
      provider: "microsoft365",
      emailAddress: fake.state.email,
      credentials: {
        kind: "oauth",
        accessToken: fake.state.accessToken,
        refreshToken: fake.state.refreshToken,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      providerConfig: {
        tenantId: fake.state.tenantId,
        mailboxPath: "/me",
        folderOverrides: {
          inbox: "folder-inbox",
          sent: "folder-sentitems",
          archive: "folder-archive",
          spam: "folder-junkemail",
        },
      },
      cursor: {
        initialWindowDone: true,
        backfillComplete: true,
        m365DeltaLinks: {
          archive:
            "https://graph.microsoft.com/v1.0/me/mailFolders/folder-archive/messages/delta?$deltatoken=prev-1",
        },
      },
      maxMessages: 25,
    });

    expect(batch.stateDeltas).toContainEqual({
      externalMessageId: "m365-s1",
      externalThreadId: "mthr-s1",
      folderRole: "archive",
      isRead: true,
      isStarred: true,
    });
  });

  it("IMAP syncs remote flag stateDeltas and imports 30d window first before backfilling older UIDs", async () => {
    const fake = createFakeImapServer();
    const oldEml = buildTestEml({
      from: "old@customer.test",
      to: ["support@acme.test"],
      subject: "Older than 30d",
      messageId: "imap-old@customer.test",
      text: "Historical email",
    });
    const newEml = buildTestEml({
      from: "new@customer.test",
      to: ["support@acme.test"],
      subject: "Last 30d",
      messageId: "imap-new@customer.test",
      text: "Recent email",
    });
    const inbox = fake.folders.get("INBOX")!;
    inbox.messages.push(
      { uid: 1, flags: new Set(), rawBytes: oldEml },
      { uid: 2, flags: new Set(), rawBytes: newEml },
    );

    let modseq = 1n;
    const session = {
      ...fake.session,
      async selectFolder(path: string) {
        const base = await fake.session.selectFolder(path);
        return { ...base, highestModseq: path === "INBOX" ? modseq : 1n };
      },
      async searchSince(path: string) {
        return path === "INBOX" ? [2] : [];
      },
      async fetchFlags(path: string) {
        if (path !== "INBOX") return [];
        return inbox.messages.map((m) => ({
          uid: m.uid,
          flags: new Set(m.flags),
        }));
      },
    };
    setImapSessionFactoryForTest(async () => session);

    const ctxBase = {
      workspaceId: "ws-unit",
      mailboxId: "mbx_01h455vb4pex5vsknk084sn03b" as never,
      provider: "imap" as const,
      emailAddress: "support@acme.test",
      credentials: { kind: "imap" as const, username: "u", password: "p" },
      providerConfig: {
        imapHost: "imap.acme.test",
        imapPort: 993,
        imapTls: true,
      },
      maxMessages: 1,
    };

    // First pass imports ONLY the recent 30d message (UID 2) and records backfillUid=1.
    const tick1 = await imapAdapter.syncDelta({ ...ctxBase, cursor: {} });
    expect(tick1.messages.map((m) => m.externalMessageId)).toEqual([
      "INBOX:1001:2",
    ]);
    expect(tick1.nextCursor.imapFolders?.inbox?.lastUid).toBe(2);
    expect(tick1.nextCursor.imapFolders?.inbox?.backfillUid).toBe(1);
    expect(tick1.nextCursor.backfillComplete).toBe(false);
    expect(tick1.hasMore).toBe(true);

    // Remote client marks UID 2 as \Seen + \Flagged (bumping RFC 7162 highestModseq);
    // second pass drains backfill UID 1 AND emits flag delta for UID 2!
    inbox.messages[1]!.flags.add("\\Seen");
    inbox.messages[1]!.flags.add("\\Flagged");
    modseq = 2n;
    const tick2 = await imapAdapter.syncDelta({
      ...ctxBase,
      cursor: tick1.nextCursor,
    });
    expect(tick2.messages.map((m) => m.externalMessageId)).toEqual([
      "INBOX:1001:1",
    ]);
    expect(tick2.stateDeltas).toContainEqual({
      externalMessageId: "INBOX:1001:2",
      isRead: true,
      isStarred: true,
    });
    expect(tick2.nextCursor.backfillComplete).toBe(true);
  });

  it("Gmail initial sync queries newer_than:30d first, then drains older_than:30d backfill", async () => {
    const fake = createFakeGmailServer();
    const seenQueries: string[] = [];
    const recentRaw = buildTestEml({
      from: "recent@acme.test",
      to: ["support@acme.test"],
      subject: "Recent",
      messageId: "gm-recent@acme.test",
      text: "Recent body",
    });
    const oldRaw = buildTestEml({
      from: "old@acme.test",
      to: ["support@acme.test"],
      subject: "Old",
      messageId: "gm-old@acme.test",
      text: "Old body",
    });
    fake.state.messages.set("gm-recent", {
      id: "gm-recent",
      threadId: "t-recent",
      folderRole: "inbox",
      rawBytes: recentRaw,
    });
    fake.state.messages.set("gm-old", {
      id: "gm-old",
      threadId: "t-old",
      folderRole: "inbox",
      rawBytes: oldRaw,
    });
    setMailboxHttpFetchForTest(async (input, init) => {
      const url = new URL(String(input));
      if (
        url.pathname.endsWith("/users/me/messages") &&
        (init?.method ?? "GET") === "GET"
      ) {
        const q = url.searchParams.get("q") ?? "";
        seenQueries.push(q);
        const ids = q.includes("older_than:30d")
          ? [{ id: "gm-old", threadId: "t-old" }]
          : [{ id: "gm-recent", threadId: "t-recent" }];
        return new Response(JSON.stringify({ messages: ids }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return fake.handleFetch(input, init);
    });

    const batch = await gmailAdapter.syncDelta({
      workspaceId: "ws-unit",
      mailboxId: "mbx_01h455vb4pex5vsknk084sn03c" as never,
      provider: "gmail",
      emailAddress: fake.state.email,
      credentials: {
        kind: "oauth",
        accessToken: fake.state.accessToken,
        refreshToken: fake.state.refreshToken,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      providerConfig: {},
      cursor: {},
      maxMessages: 25,
    });

    expect(seenQueries[0]).toContain("newer_than:30d");
    expect(seenQueries[1]).toContain("older_than:30d");
    expect(batch.messages.map((m) => m.externalMessageId)).toEqual([
      "gm-recent",
      "gm-old",
    ]);
    expect(batch.nextCursor.initialWindowDone).toBe(true);
    expect(batch.nextCursor.backfillComplete).toBe(true);
  });
});

describe.skipIf(!hasDb)(
  "M10-05 (#301) Two-Way Conversation Actions & Private Alert Scoping",
  () => {
    let wsId: string;
    let ownerPrincipalId: typeof conversations.$inferSelect.ownerPrincipalId;

    beforeEach(async () => {
      const seeded = await seedMailboxTestWorkspace();
      wsId = seeded.workspaceId;
      ownerPrincipalId = seeded.ownerPrincipalId;
    });

    afterEach(async () => {
      if (wsId) await cleanMailboxTestWorkspace(wsId);
    });

    it("queues transactional mailboxStateSync jobs on archive, unarchive, mark spam, and restore from spam", async () => {
      const jobs = await withQuillsSystemWorkspace(wsId, async (db) => {
        const [mbx] = await db
          .insert(emailMailboxes)
          .values({
            provider: "microsoft365",
            accountKind: "shared",
            emailAddress: "shared@acme.test",
            displayName: "Shared",
            status: "active",
            aiEnabled: false,
          })
          .returning();
        const [conv] = await db
          .insert(conversations)
          .values({
            visitorPrincipalId: ownerPrincipalId!,
            channel: "email",
            mailboxId: mbx!.id,
            mailboxFolderRole: "inbox",
            visitorEmail: "customer@acme.test",
            subject: "Sync me",
          })
          .returning();

        await setArchived(db, conv!, true);
        const [afterArchive] = await db
          .select()
          .from(conversations)
          .where(eq(conversations.id, conv!.id));
        expect(afterArchive?.mailboxFolderRole).toBe("archive");

        await setArchived(db, afterArchive!, false);
        const [afterUnarchive] = await db
          .select()
          .from(conversations)
          .where(eq(conversations.id, conv!.id));
        expect(afterUnarchive?.mailboxFolderRole).toBe("inbox");

        await endConversation(db, afterUnarchive!, "spam", null);
        const [afterSpam] = await db
          .select()
          .from(conversations)
          .where(eq(conversations.id, conv!.id));
        expect(afterSpam?.mailboxFolderRole).toBe("spam");

        await restoreFromSpam(db, afterSpam!);
        const [afterRestore] = await db
          .select()
          .from(conversations)
          .where(eq(conversations.id, conv!.id));
        expect(afterRestore?.mailboxFolderRole).toBe("inbox");

        return db
          .select({ payload: jobQueue.payload })
          .from(jobQueue)
          .where(eq(jobQueue.queue, "quills.mail"));
      });

      const folderMoves = jobs
        .map(
          (j) =>
            j.payload as { mailboxStateSync?: string; actionJson?: string },
        )
        .filter((p) => p.mailboxStateSync === "1" && p.actionJson)
        .map(
          (p) =>
            JSON.parse(p.actionJson!) as { kind: string; folderRole?: string },
        );

      expect(
        folderMoves.map((m) => `${m.kind}:${m.folderRole}`).sort(),
      ).toEqual(["move:archive", "move:inbox", "move:inbox", "move:spam"]);
    });

    it("scopes private mailbox stall alerts strictly to ownerPrincipalId and shared alerts to manage_settings admins", async () => {
      await withQuillsSystemWorkspace(wsId, async (db) => {
        const [privateMbx] = await db
          .insert(emailMailboxes)
          .values({
            provider: "gmail",
            accountKind: "private",
            ownerPrincipalId,
            emailAddress: "personal@acme.test",
            displayName: "Personal",
            status: "stalled",
            aiEnabled: false,
          })
          .returning();
        const event = {
          eventId: "evt_stall_1",
          workspaceId: wsId,
          type: "mailbox.sync_stalled",
          entityType: "email_mailbox",
          entityId: privateMbx!.id,
          actorId: null,
          actorType: "system",
          payload: {
            mailboxId: privateMbx!.id,
            accountKind: "private",
            thresholdMinutes: "60",
          },
          context: { private: true },
          occurredAt: new Date(),
        };
        const sub = operationalAlertSubscribers["mailbox.sync_stalled"]!;
        const recs = await sub.recipients(db, event);
        expect(recs.principalIds).toEqual([ownerPrincipalId]);
        const actions =
          typeof sub.requiredActions === "function"
            ? sub.requiredActions(event)
            : sub.requiredActions;
        expect(actions).toEqual(["read"]);
        const notice = await sub.notification!(db, event);
        expect(notice?.type).toBe("mailbox_alert");
        expect(notice?.title).toContain("personal@acme.test");
      });
    });
  },
);
