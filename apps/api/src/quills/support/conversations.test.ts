import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { createId, toUuid } from "@kaneo/ids";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { localStorageRoutes, putLocalObject } from "../../storage/local-driver";
import { boards } from "../../database/quills/schema/boards";
import {
  conversationMessages,
  conversations,
  conversationTagAssignments,
  conversationTags,
} from "../../database/quills/schema/conversation";
import { conversationAttributeDefinitions } from "../../database/quills/schema/conversation-attributes";
import { conversationShares } from "../../database/quills/schema/email-mailboxes";
import { events } from "../../database/quills/schema/events";
import { files } from "../../database/quills/schema/files";
import { boardProjects } from "../../database/quills/schema/platform-links";
import { postComments, posts } from "../../database/quills/schema/posts";
import { segments, userSegments } from "../../database/quills/schema/segments";
import { postStatuses } from "../../database/quills/schema/statuses";
import { teams } from "../../database/quills/schema/teams";
import * as kaneo from "../../database/schema";
import { startFeature } from "../feedback/harness.fixture";
import { pruneQuillsWorkspace } from "../jobs/retention";
import { conversation, customer } from "./conversation-seed.fixture";
import { insertVisitorMessage } from "./customer/model";

let pool: Pool;
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return kaneo;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: kaneo });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));
const url = process.env.QUILLS_TEST_DATABASE_URL;
let world: Awaited<ReturnType<typeof startFeature>>;
let made = 0;
const unique = (label: string) =>
  `${label}-${Date.now().toString(36)}-${++made}`;

type Ids = Awaited<ReturnType<typeof seedA>>;
let ids: Ids;
let foreign: Awaited<ReturnType<typeof seedB>>;

async function seedA() {
  const { a, users } = world;
  // The member's actor exists before any request.
  const memberId = await world.scoped(
    a,
    users.member,
    async (_db, actor) => actor.principalId,
  );
  // A former member: the actor stays after the membership ends.
  await world.db.insert(kaneo.workspaceUserTable).values({
    workspaceId: a,
    userId: users.outsider,
    role: "member",
    joinedAt: new Date(),
  });
  const formerId = await world.scoped(
    a,
    users.outsider,
    async (_db, actor) => actor.principalId,
  );
  await world.db
    .delete(kaneo.workspaceUserTable)
    .where(
      and(
        eq(kaneo.workspaceUserTable.workspaceId, a),
        eq(kaneo.workspaceUserTable.userId, users.outsider),
      ),
    );
  return world.scoped(a, users.owner, async (db, actor) => {
    const visitor = await customer(db, `${unique("visitor")}@example.test`);
    const other = await customer(db, `${unique("other")}@example.test`);
    const tester = await customer(
      db,
      `${unique("tester")}@example.test`,
      actor.principalId,
    );
    const open = await conversation(db, actor.principalId, visitor);
    const mine = await conversation(db, actor.principalId, visitor, {
      assignedAgentPrincipalId: actor.principalId,
    });
    const test = await conversation(db, actor.principalId, tester, {
      assignedAgentPrincipalId: actor.principalId,
    });
    const spam = await conversation(db, actor.principalId, visitor, {
      status: "closed",
      endReason: "spam",
    });
    const [tag] = await db
      .insert(conversationTags)
      .values({ name: unique("tag") })
      .returning({ id: conversationTags.id });
    await db.insert(conversationTagAssignments).values([
      { conversationId: open.conversationId, conversationTagId: tag!.id },
      { conversationId: test.conversationId, conversationTagId: tag!.id },
    ]);
    const [board, hiddenBoard] = await db
      .insert(boards)
      .values([
        { name: "Open", slug: unique("open") },
        { name: "Hidden", slug: unique("hidden") },
      ])
      .returning({ id: boards.id });
    await db
      .insert(boardProjects)
      .values({ boardId: hiddenBoard!.id, projectId: world.projects.hidden });
    const [status] = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .where(eq(postStatuses.isDefault, true));
    const [hiddenPost, openPost] = await db
      .insert(posts)
      .values([
        {
          title: "Hidden",
          content: "Hidden",
          boardId: hiddenBoard!.id,
          principalId: actor.principalId,
          statusId: status!.id,
        },
        {
          title: "Open",
          content: "Open",
          boardId: board!.id,
          principalId: actor.principalId,
          statusId: status!.id,
        },
      ])
      .returning({ id: posts.id });
    return {
      ownerId: actor.principalId,
      memberId,
      formerId,
      visitor,
      other,
      open,
      mine,
      test,
      spam,
      tagId: tag!.id,
      boardId: board!.id,
      hiddenBoardId: hiddenBoard!.id,
      hiddenPostId: hiddenPost!.id,
      openPostId: openPost!.id,
    };
  });
}

async function seedB() {
  const { b, users } = world;
  return world.scoped(b, users.outsider, async (db, actor) => {
    const email = `${unique("foreign")}@example.test`;
    const visitor = await customer(db, email);
    const thread = await conversation(db, actor.principalId, visitor);
    const [tag] = await db
      .insert(conversationTags)
      .values({ name: unique("tag") })
      .returning({ id: conversationTags.id });
    const [team] = await db
      .insert(teams)
      .values({ name: unique("team") })
      .returning({ id: teams.id });
    const [board] = await db
      .insert(boards)
      .values({ name: "Foreign", slug: unique("foreign") })
      .returning({ id: boards.id });
    const [post] = await db
      .insert(posts)
      .values({
        title: "Foreign",
        content: "Foreign",
        boardId: board!.id,
        principalId: actor.principalId,
      })
      .returning({ id: posts.id });
    return {
      ...thread,
      visitor,
      email,
      teammateId: actor.principalId,
      tagId: tag!.id,
      teamId: team!.id,
      postId: post!.id,
    };
  });
}

const owner = (method: string, path: string, body?: unknown) =>
  world.request(world.users.owner, method, path, body);
const member = (method: string, path: string, body?: unknown) =>
  world.request(world.users.member, method, path, body);
const row = (id: string) =>
  world.scoped(world.a, world.users.owner, async (db) => {
    const [found] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id as never));
    return found;
  });
const eventCount = (type: string, entityId?: string) =>
  world.scoped(
    world.a,
    world.users.owner,
    async (db) =>
      (
        await db
          .select({ id: events.eventId })
          .from(events)
          .where(
            and(
              eq(events.type, type),
              entityId ? eq(events.entityId, entityId) : undefined,
            ),
          )
      ).length,
  );
const requiredAttribute = () =>
  world.scoped(world.a, world.users.owner, async (db) => {
    const key = unique("required").replaceAll("-", "_");
    const [definition] = await db
      .insert(conversationAttributeDefinitions)
      .values({
        key,
        label: "Root cause",
        fieldType: "text",
        requiredToClose: true,
      })
      .returning({ id: conversationAttributeDefinitions.id });
    return { key, id: definition!.id };
  });
const archive = (id: string) =>
  world.scoped(world.a, world.users.owner, (db) =>
    db
      .update(conversationAttributeDefinitions)
      .set({ archivedAt: new Date() })
      .where(eq(conversationAttributeDefinitions.id, id as never)),
  );

describe.skipIf(!url)("Support conversations", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 5 });
    world = await startFeature(pool, url!, "support");
    ids = await seedA();
    foreign = await seedB();
  }, 120000);
  afterAll(() => world?.stop());

  it("hides test conversations from lists and counts, and the counts match the lists", async () => {
    const list = await owner("GET", "/conversations?limit=100");
    expect(list.status).toBe(200);
    const listed = list.body.items.map((item: { id: string }) => item.id);
    expect(listed).toEqual(
      expect.arrayContaining([
        ids.open.conversationId,
        ids.mine.conversationId,
      ]),
    );
    expect(listed).not.toContain(ids.test.conversationId);
    // Spam leaves every triage view and appears only in the spam view.
    expect(listed).not.toContain(ids.spam.conversationId);
    const spamView = await owner("GET", "/conversations?view=spam");
    expect(spamView.body.items.map((item: { id: string }) => item.id)).toEqual([
      ids.spam.conversationId,
    ]);

    const counts = await owner("GET", "/inbox/counts");
    const mine = await owner(
      "GET",
      "/inbox?facet=open&assignee=mine&limit=100",
    );
    const unassigned = await owner(
      "GET",
      "/inbox?facet=open&assignee=unassigned&limit=100",
    );
    // The inbox also lists tickets; the two queue counts are conversation counts.
    const conversationsOf = (page: {
      body: { items: { kind: string; conversation?: { id: string } }[] };
    }) => page.body.items.filter((item) => item.kind === "conversation");
    expect(counts.body).toMatchObject({
      mine: conversationsOf(mine).length,
      unassigned: conversationsOf(unassigned).length,
    });
    expect(counts.body.mine).toBe(1);
    expect(counts.body.test).toBe(1);
    expect(conversationsOf(mine).map((item) => item.conversation!.id)).toEqual([
      ids.mine.conversationId,
    ]);

    const tags = await owner("GET", "/conversation-tags?counts=true");
    expect(
      tags.body.items.find((tag: { id: string }) => tag.id === ids.tagId)
        ?.count,
    ).toBe(1);

    // A test conversation still opens by ID for the teammate trying it out.
    const test = await owner(
      "GET",
      `/conversations/${ids.test.conversationId}`,
    );
    expect(test.status).toBe(200);
    expect(test.body.isTest).toBe(true);
  });

  it("returns internal notes only when asked, marked as internal", async () => {
    const path = `/conversations/${ids.open.conversationId}/messages`;
    const plain = await owner("GET", path);
    expect(plain.body.items.map((m: { id: string }) => m.id)).not.toContain(
      ids.open.noteId,
    );
    expect(
      plain.body.items.every((m: { isInternal: boolean }) => !m.isInternal),
    ).toBe(true);
    const all = await owner("GET", `${path}?includeInternal=true`);
    const note = all.body.items.find(
      (m: { id: string }) => m.id === ids.open.noteId,
    );
    expect(note).toMatchObject({
      isInternal: true,
      content: "Private context",
    });
  });

  it("exports matching Markdown and PDF transcripts, with ordered notes and Unicode across pages", async () => {
    const thread = await world.scoped(world.a, world.users.owner, (db) =>
      conversation(db, ids.ownerId, ids.visitor, { subject: "Héllo 世界" }),
    );
    const c = thread.conversationId;
    const transcript = `/conversations/${c}/transcript`;
    const note = await owner("POST", `/conversations/${c}/note`, {
      content: "Καλημέρα\n" + "Another line\n".repeat(100) + "Final note",
    });
    expect(note.status).toBe(200);
    const deleted = await owner("POST", `/conversations/${c}/reply`, {
      content: "Do not share",
    });
    await owner("DELETE", `/conversation-messages/${deleted.body.message.id}`);
    const markdown = await owner("GET", transcript);
    expect(markdown.body).toMatchObject({
      filename: `conversation-${c}.md`,
      mimeType: "text/markdown",
      truncated: false,
    });
    const pdf = await owner("GET", transcript + "?format=pdf");
    expect(pdf.status).toBe(200);
    expect(pdf.body).toMatchObject({
      filename: `conversation-${c}.pdf`,
      mimeType: "application/pdf",
      truncated: false,
    });
    const bytes = Buffer.from(pdf.body.content, "base64");
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const { extractText } = await import("unpdf");
    const { text, totalPages } = await extractText(Uint8Array.from(bytes), {
      mergePages: true,
    });
    expect(totalPages).toBeGreaterThan(1);
    for (const result of [text, markdown.body.content]) {
      expect(result).toContain("Héllo 世界");
      expect(result).toContain("Support Customer (visitor)");
      expect(result).toContain("internal note");
      expect(result).toContain("UTC");
      expect(result).toContain("Καλημέρα");
      expect(result).toContain("Final note");
      expect(result.indexOf("Help")).toBeLessThan(result.indexOf("Final note"));
      expect(result).not.toContain("Do not share");
    }
    expect(await eventCount("conversation.transcript_exported", c)).toBe(2);
    expect((await owner("GET", transcript + "?format=html")).status).toBe(400);
  });

  it("hides private transcripts and refuses unsafe PDF pagination without losing Markdown", async () => {
    const thread = await world.scoped(
      world.a,
      world.users.owner,
      async (db) => {
        const result = await conversation(db, ids.ownerId, ids.visitor, {
          visibility: "private",
          ownerPrincipalId: ids.ownerId,
        });
        await db.insert(conversationMessages).values(
          [1, 2].map(() => ({
            conversationId: result.conversationId,
            senderType: "visitor" as const,
            principalId: ids.visitor,
            content: "first" + "\n".repeat(5500) + "last",
          })),
        );
        return result;
      },
    );
    const path = `/conversations/${thread.conversationId}/transcript`;
    for (const format of ["markdown", "pdf"]) {
      expect((await member("GET", path + "?format=" + format)).status).toBe(
        404,
      );
    }
    expect((await owner("GET", path + "?format=pdf")).status).toBe(409);
    expect(
      (await owner("GET", path + "?format=markdown")).body.content,
    ).toContain("last");
  });

  it("shows the transcript cap in both documents and omits later messages", async () => {
    const c = await world.scoped(world.a, world.users.owner, async (db) => {
      const { conversationId } = await conversation(
        db,
        ids.ownerId,
        ids.visitor,
      );
      await db.insert(conversationMessages).values(
        Array.from({ length: 4998 }, (_, i) => ({
          conversationId,
          principalId: ids.visitor,
          senderType: "visitor" as const,
          createdAt: new Date(Date.now() + 1000 + i),
          content: `part-${i}`,
        })),
      );
      return conversationId;
    });
    const path = `/conversations/${c}/transcript`;
    const markdown = await owner("GET", path);
    const pdf = await owner("GET", path + "?format=pdf");
    expect(markdown.body.truncated).toBe(true);
    expect(pdf.body.truncated).toBe(true);
    const { extractText } = await import("unpdf");
    const { text } = await extractText(
      Uint8Array.from(Buffer.from(pdf.body.content, "base64")),
      { mergePages: true },
    );
    for (const output of [text, markdown.body.content]) {
      expect(output).toContain("part-4996");
      expect(output).not.toContain("part-4997");
      expect(output).toContain("Transcript truncated");
    }
  }, 60000);

  it("keeps notes out of the preview, and deleted text leaves it", async () => {
    const thread = await world.scoped(world.a, world.users.owner, (db) =>
      conversation(db, ids.ownerId, ids.visitor),
    );
    const c = thread.conversationId;
    const preview = async () =>
      (await owner("GET", `/conversations/${c}`)).body.lastMessagePreview;
    const reply = await owner("POST", `/conversations/${c}/reply`, {
      content: "Visible reply",
    });
    expect(await preview()).toBe("Visible reply");
    const note = await owner("POST", `/conversations/${c}/note`, {
      content: "Secret note",
    });
    expect(note.body.message.isInternal).toBe(true);
    expect(await preview()).toBe("Visible reply");
    await owner("PATCH", `/conversation-messages/${note.body.message.id}`, {
      content: "Secret edit",
    });
    expect(await preview()).toBe("Visible reply");
    await owner("PATCH", `/conversation-messages/${reply.body.message.id}`, {
      content: "Edited reply",
    });
    expect(await preview()).toBe("Edited reply");
    // Deleting the latest visible message drops its text from the inbox.
    await owner("DELETE", `/conversation-messages/${reply.body.message.id}`);
    expect(await preview()).toBe("On it");
    const transcript = await owner("GET", `/conversations/${c}/transcript`);
    expect(transcript.body.content).toContain("· internal note");
    expect(transcript.body.content).not.toContain("Edited reply");
  });

  it("refuses foreign and unrelated child IDs and changes nothing", async () => {
    const c = ids.open.conversationId;
    const before = await row(c);
    const denied = await Promise.all([
      owner("PATCH", `/conversation-messages/${foreign.agentMessageId}`, {
        content: "x",
      }),
      owner(
        "PUT",
        `/conversation-messages/${foreign.visitorMessageId}/reactions?emoji=${encodeURIComponent("👍")}`,
      ),
      owner("POST", `/conversations/${c}/unread`, {
        messageId: foreign.visitorMessageId,
      }),
      // Same workspace, other conversation: the message must belong to this conversation.
      owner("POST", `/conversations/${c}/unread`, {
        messageId: ids.mine.visitorMessageId,
      }),
      owner("POST", `/conversations/${c}/tags`, { tagId: foreign.tagId }),
      owner("DELETE", `/conversations/${c}/tags/${foreign.tagId}`),
      owner("POST", `/conversations/${c}/participants`, {
        principalId: foreign.visitor,
      }),
      owner("POST", `/conversations/${c}/participants`, {
        email: foreign.email,
      }),
      // A teammate is never a customer participant.
      owner("POST", `/conversations/${c}/participants`, {
        principalId: ids.memberId,
      }),
      owner("DELETE", `/conversations/${c}/participants/${foreign.visitor}`),
      owner("POST", `/conversations/${c}/note`, {
        content: "Hi",
        mentionPrincipalIds: [foreign.teammateId],
      }),
      // A body principal ID is not membership proof: the former member is refused.
      owner("POST", `/conversations/${c}/assign`, {
        assigneePrincipalId: ids.formerId,
      }),
      owner("POST", `/conversations/${c}/note`, {
        content: "Hi",
        mentionPrincipalIds: [ids.formerId],
      }),
      owner("POST", `/conversations/${c}/assign`, {
        assigneePrincipalId: foreign.teammateId,
      }),
      owner("PUT", `/conversations/${c}/team`, { teamId: foreign.teamId }),
      owner("POST", `/conversation-views`, {
        name: "Foreign",
        filters: { rules: [{ field: "tag", value: foreign.tagId }] },
      }),
    ]);
    expect(denied.map((res) => res.status)).toEqual(denied.map(() => 404));
    expect(await row(c)).toEqual(before);
    const notes = await world.scoped(world.a, world.users.owner, (db) =>
      db
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(
          and(
            eq(conversationMessages.conversationId, c),
            eq(conversationMessages.isInternal, true),
          ),
        ),
    );
    expect(notes).toHaveLength(1);
  });

  it("prevents read-only shares from snoozing, reopening or closing a private conversation", async () => {
    const id = await world.scoped(
      world.a,
      world.users.owner,
      async (db, actor) => {
        const { conversationId } = await conversation(
          db,
          actor.principalId,
          ids.visitor,
          { visibility: "private", ownerPrincipalId: actor.principalId },
        );
        await db.insert(conversationShares).values({
          conversationId,
          sharedByPrincipalId: actor.principalId,
          sharedWithPrincipalId: ids.memberId,
          canReply: false,
        });
        return conversationId;
      },
    );
    const path = `/conversations/` + id;
    expect((await member("GET", path)).status).toBe(200);
    const before = await eventCount("conversation.status_changed", id);
    expect(
      (
        await member("POST", path + "/snooze", {
          until: new Date(Date.now() + 60000).toISOString(),
        })
      ).status,
    ).toBe(403);
    expect(
      (await member("POST", path + "/status", { status: "snoozed" })).status,
    ).toBe(403);
    expect(
      (await member("POST", path + "/status", { status: "closed" })).status,
    ).toBe(403);
    expect((await row(id))!.status).toBe("open");
    expect(await eventCount("conversation.status_changed", id)).toBe(before);
    expect(
      (await owner("POST", path + "/snooze", { until: null })).status,
    ).toBe(200);
    expect(
      (await member("POST", path + "/status", { status: "open" })).status,
    ).toBe(403);
  });

  it("allows business conflicts only after authorizing every row and reports no-ops separately", async () => {
    const ids20 = await world.scoped(world.a, world.users.owner, async (db) =>
      (
        await db
          .insert(conversations)
          .values(
            Array.from({ length: 20 }, (_, i) => ({
              visitorPrincipalId: ids.visitor,
              channel: "messenger" as const,
              subject: "Bulk " + i,
            })),
          )
          .returning({ id: conversations.id })
      ).map((r) => r.id),
    );
    const bulk = (conversationIds: string[]) =>
      owner("POST", "/conversations/bulk", {
        conversationIds,
        allowPartial: true,
        action: { type: "close" },
      });
    const before = await eventCount("conversation.bulk_updated");
    const first = ids20[0]!;
    expect((await bulk([])).status).toBe(400);
    expect((await bulk([first, first])).status).toBe(400);
    expect(
      (await bulk(Array.from({ length: 101 }, () => createId("conversation"))))
        .status,
    ).toBe(400);
    expect(
      (await bulk(Array.from({ length: 100 }, () => createId("conversation"))))
        .status,
    ).toBe(404);
    expect((await bulk([first, foreign.conversationId])).status).toBe(404);
    expect((await row(first))!.status).toBe("open");
    const requirement = await requiredAttribute();
    try {
      const ready = ids20.slice(0, 18);
      await world.scoped(world.a, world.users.owner, async (db) => {
        await db
          .update(conversations)
          .set({
            customAttributes: {
              [requirement.key]: {
                v: "Done",
                src: "agent",
                at: new Date().toISOString(),
              },
            },
          })
          .where(inArray(conversations.id, ready));
      });
      const response = await bulk(ids20);
      expect(response.status).toBe(200);
      expect(response.body.changedIds).toEqual([...ready].sort());
      expect(response.body.failures).toEqual(
        ids20
          .slice(18)
          .sort()
          .map((id) => ({ id, reason: "required_attributes" })),
      );
      expect((await row(first))!.status).toBe("closed");
      expect((await row(ids20[19]!))!.status).toBe("open");
      expect((await bulk([first])).body).toMatchObject({
        changedIds: [],
        failures: [],
      });
      expect((await bulk(ids20)).body.changedIds).toEqual([]);
      expect(await eventCount("conversation.bulk_updated")).toBe(before + 1);
    } finally {
      await archive(requirement.id);
    }
  });

  it("applies a bulk update to every conversation or to none", async () => {
    const both = [ids.open.conversationId, ids.mine.conversationId];
    const foreignBatch = await owner("POST", "/conversations/bulk", {
      conversationIds: [ids.open.conversationId, foreign.conversationId],
      action: { type: "priority", priority: "urgent" },
    });
    expect(foreignBatch.status).toBe(404);
    expect((await row(ids.open.conversationId))!.priority).toBe("none");

    const required = await requiredAttribute();
    try {
      // The batch locks in ID order: the first row closes (and gets a notice), the second blocks.
      const [first, second] = await world.scoped(
        world.a,
        world.users.owner,
        async (db) =>
          (
            await db
              .select({ id: conversations.id })
              .from(conversations)
              .where(inArray(conversations.id, both))
              .orderBy(conversations.id)
          ).map((r) => r.id),
      );
      expect(
        (
          await owner(
            "PUT",
            `/conversations/${first}/attributes/${required.key}`,
            {
              value: "Fixed",
            },
          )
        ).status,
      ).toBe(200);
      const notices = await world.scoped(world.a, world.users.owner, (db) =>
        db
          .select({ id: conversationMessages.id })
          .from(conversationMessages)
          .where(eq(conversationMessages.conversationId, first!)),
      );
      const close = await owner("POST", "/conversations/bulk", {
        conversationIds: both,
        action: { type: "close" },
      });
      expect(close.status).toBe(409);
      expect(close.body.message).toContain("Root cause");
      expect((await row(first!))!.status).toBe("open");
      expect((await row(second!))!.status).toBe("open");
      // The first row's "Conversation ended" notice was rolled back too.
      expect(
        await world.scoped(world.a, world.users.owner, (db) =>
          db
            .select({ id: conversationMessages.id })
            .from(conversationMessages)
            .where(eq(conversationMessages.conversationId, first!)),
        ),
      ).toHaveLength(notices.length);
    } finally {
      await archive(required.id);
    }

    const events = await eventCount("conversation.bulk_updated");
    const ok = await owner("POST", "/conversations/bulk", {
      conversationIds: both,
      action: { type: "priority", priority: "high" },
    });
    expect(ok.status).toBe(200);
    expect(ok.body.changedIds.sort()).toEqual([...both].sort());
    expect((await row(ids.open.conversationId))!.priority).toBe("high");
    expect((await row(ids.mine.conversationId))!.priority).toBe("high");
    expect(await eventCount("conversation.bulk_updated")).toBe(events + 1);

    const mixed = await owner("POST", "/conversations/bulk-delete", {
      conversationIds: [ids.spam.conversationId, ids.open.conversationId],
    });
    expect(mixed.status).toBe(409);
    expect(await row(ids.spam.conversationId)).toBeDefined();
    const foreignDelete = await owner("POST", "/conversations/bulk-delete", {
      conversationIds: [ids.spam.conversationId, foreign.conversationId],
    });
    expect(foreignDelete.status).toBe(404);
    expect(await row(ids.spam.conversationId)).toBeDefined();
  });

  it("checks the close guard and records no event for a no-op", async () => {
    const c = ids.open.conversationId;
    const assign = await owner("POST", `/conversations/${c}/assign`, {
      assigneePrincipalId: ids.memberId,
    });
    expect(assign.status).toBe(200);
    expect(assign.body).toMatchObject({
      assignedAgentPrincipalId: ids.memberId,
      changed: true,
    });
    const assigned = await eventCount("conversation.assigned", c);
    const again = await owner("POST", `/conversations/${c}/assign`, {
      assigneePrincipalId: ids.memberId,
    });
    expect(again.body.changed).toBe(false);
    expect(await eventCount("conversation.assigned", c)).toBe(assigned);

    const junk = (
      await world.scoped(world.a, world.users.owner, (db) =>
        conversation(db, ids.ownerId, ids.visitor),
      )
    ).conversationId;
    const required = await requiredAttribute();
    try {
      const blocked = await owner("POST", `/conversations/${c}/status`, {
        status: "closed",
      });
      expect(blocked.status).toBe(409);
      // Ending with a reason needs the required attributes too; filing spam does not.
      expect(
        (await owner("POST", `/conversations/${c}/end`, { reason: "resolved" }))
          .status,
      ).toBe(409);
      expect((await row(c))!.status).toBe("open");
      const spam = await owner("POST", `/conversations/${junk}/end`, {
        reason: "spam",
      });
      expect(spam.body).toMatchObject({ status: "closed", endReason: "spam" });
      await owner("PUT", `/conversations/${c}/attributes/${required.key}`, {
        value: "Done",
      });
      const closed = await owner("POST", `/conversations/${c}/status`, {
        status: "closed",
      });
      expect(closed.status).toBe(200);
      expect(closed.body).toMatchObject({ status: "closed", changed: true });
    } finally {
      await archive(required.id);
    }
    // A reply reopens it and stops the wait clock.
    const reply = await owner("POST", `/conversations/${c}/reply`, {
      content: "Back again",
    });
    expect(reply.body.conversation).toMatchObject({
      status: "open",
      lastMessagePreview: "Back again",
    });
    // A spam-ended thread that is reopened is no longer spam: it is back in the lists.
    const reopened = await owner("POST", `/conversations/${junk}/status`, {
      status: "open",
    });
    expect(reopened.body).toMatchObject({
      status: "open",
      endReason: null,
      spamReason: null,
    });
    const listed = await owner("GET", "/conversations?status=open&limit=100");
    expect(listed.body.items.map((item: { id: string }) => item.id)).toContain(
      junk,
    );
  });

  it("names the teammate who resolved or reopened in the notice", async () => {
    const thread = () =>
      world.scoped(world.a, world.users.owner, (db) =>
        conversation(db, ids.ownerId, ids.visitor),
      );
    const c = (await thread()).conversationId;
    expect(
      (await member("POST", `/conversations/${c}/status`, { status: "closed" }))
        .status,
    ).toBe(200);
    await owner("POST", `/conversations/${c}/status`, { status: "open" });
    const bulk = (await thread()).conversationId;
    await owner("POST", "/conversations/bulk", {
      conversationIds: [bulk],
      action: { type: "close" },
    });
    const spam = (await thread()).conversationId;
    await owner("POST", `/conversations/${spam}/end`, { reason: "spam" });
    const notices = async (id: string) =>
      (await owner("GET", `/conversations/${id}/messages?limit=100`)).body.items
        .filter((m: { senderType: string }) => m.senderType === "system")
        .map((m: { systemKind: string; systemActorPrincipalId: string }) => [
          m.systemKind,
          m.systemActorPrincipalId,
        ]);
    expect(await notices(c)).toEqual([
      ["chat_reopened", ids.ownerId],
      ["chat_ended", ids.memberId],
    ]);
    expect(await notices(bulk)).toEqual([["chat_ended", ids.ownerId]]);
    // Filing spam is not a resolve: its notice names nobody.
    expect(await notices(spam)).toEqual([["chat_ended", null]]);
  });

  it("lists only conversations with customer messages the team has not read", async () => {
    const { read, later, neverRead, who } = await world.scoped(
      world.a,
      world.users.owner,
      async (db) => {
        const who = await customer(db, `${unique("unread")}@example.test`);
        const make = async () =>
          (await conversation(db, ids.ownerId, who)).conversationId;
        const neverRead = await make();
        // The seed marks a thread read; this one the team never opened.
        await db
          .update(conversations)
          .set({ agentLastReadAt: null })
          .where(eq(conversations.id, neverRead as never));
        return { read: await make(), later: await make(), neverRead, who };
      },
    );
    for (const id of [read, later])
      expect((await owner("POST", `/conversations/${id}/read`)).status).toBe(
        200,
      );
    // A customer message after the read makes the conversation unread again.
    await world.scoped(world.a, world.users.owner, (db) =>
      db.insert(conversationMessages).values({
        conversationId: later as never,
        principalId: who as never,
        senderType: "visitor",
        content: "One more thing",
        createdAt: new Date(Date.now() + 60_000),
      }),
    );
    const listed = await owner(
      "GET",
      `/conversations?unreadOnly=true&visitorPrincipalId=${who}&limit=100`,
    );
    expect(listed.status).toBe(200);
    expect(
      listed.body.items.map((item: { id: string }) => item.id).sort(),
    ).toEqual([later, neverRead].sort());
    expect(
      listed.body.items.every(
        (item: { unreadCount: number }) => item.unreadCount > 0,
      ),
    ).toBe(true);
    // A foreign workspace's conversation never lists, unread or not.
    const scoped = await owner(
      "GET",
      `/conversations?unreadOnly=true&visitorPrincipalId=${foreign.visitor}&limit=100`,
    );
    expect(scoped.body.items).toEqual([]);
  });

  it("archives apart from the status and lists an archived thread only in the archived view", async () => {
    const { c, who } = await world.scoped(
      world.a,
      world.users.owner,
      async (db) => {
        const who = await customer(db, `${unique("archive")}@example.test`);
        return {
          c: (await conversation(db, ids.ownerId, who)).conversationId,
          who,
        };
      },
    );
    const listed = async (query: string) =>
      (
        await owner("GET", `/conversations?visitorPrincipalId=${who}&${query}`)
      ).body.items.map((item: { id: string }) => item.id);
    const counts = async () =>
      (await owner("GET", "/reporting/team-counts")).body;
    const before = await counts();
    const updated = await eventCount("conversation.updated", c);
    const archived = await owner("POST", `/conversations/${c}/archive`);
    expect(archived.status).toBe(200);
    expect(archived.body).toMatchObject({ status: "open", changed: true });
    expect(archived.body.archivedAt).not.toBeNull();
    expect(await eventCount("conversation.updated", c)).toBe(updated + 1);
    expect(
      (await owner("POST", `/conversations/${c}/archive`)).body.changed,
    ).toBe(false);
    expect(await listed("status=open")).toEqual([]);
    expect(await listed("view=archived")).toEqual([c]);
    const after = await counts();
    expect(after.openConversations).toBe(before.openConversations - 1);
    // Another workspace's thread cannot be archived through this one.
    expect(
      (await owner("POST", `/conversations/${foreign.conversationId}/archive`))
        .status,
    ).toBe(404);
    const back = await owner("POST", `/conversations/${c}/unarchive`);
    expect(back.body).toMatchObject({ archivedAt: null, changed: true });
    expect(await listed("status=open")).toEqual([c]);
    // A new customer message brings an archived thread back.
    await owner("POST", `/conversations/${c}/archive`);
    await world.scoped(world.a, world.users.owner, (db) =>
      insertVisitorMessage(
        db,
        who as never,
        { id: c, status: "open", endReason: null } as never,
        createId("conversation_message") as never,
        "Still there?",
      ),
    );
    expect((await row(c))!.archivedAt).toBeNull();
    expect(await listed("view=archived")).toEqual([]);
  });

  it("only signs original email for a live, visible, unredacted message", async ({
    onTestFinished,
  }) => {
    vi.stubEnv("STORAGE_DRIVER", "local");
    vi.stubEnv("BETTER_AUTH_SECRET", "quills-disposable-storage-test-secret");
    const root = await mkdtemp(join(tmpdir(), "quills-eml-"));
    vi.stubEnv("LOCAL_STORAGE_DIR", root);
    onTestFinished(async () => {
      vi.unstubAllEnvs();
      await rm(root, { recursive: true, force: true });
    });
    const storageKey = `quills/${world.a}/${unique("original")}.eml`;
    const original = Buffer.from(
      "From: sender@example.test\r\nTo: support@example.test\r\nSubject: Help\r\nMessage-ID: <one@example.test>\r\nX-Trace: abc\r\n\r\nCan you help?\r\n",
    );
    await putLocalObject(storageKey, original, "message/rfc822");
    const { visitorMessageId, agentMessageId } = await world.scoped(
      world.a,
      world.users.owner,
      (db) =>
        conversation(db, ids.ownerId, ids.visitor, {
          channel: "email",
          visibility: "private",
          ownerPrincipalId: ids.ownerId,
        }),
    );
    const raw = (id: string) => `/conversation-messages/${id}/raw`;
    expect((await owner("GET", raw(visitorMessageId))).status).toBe(404);
    const [file] = await world.scoped(world.a, world.users.owner, (db) =>
      db
        .insert(files)
        .values({
          name: "message.eml",
          contentType: "message/rfc822",
          family: "other",
          size: original.length,
          sha256: createHash("sha256").update(original).digest("hex"),
          storageKey,
          kind: "raw_eml",
          source: "email",
          messageId: visitorMessageId,
          previewStatus: "none",
        })
        .returning({ id: files.id }),
    );
    expect((await member("GET", raw(visitorMessageId))).status).toBe(404);
    expect((await owner("GET", raw(foreign.visitorMessageId))).status).toBe(
      404,
    );
    expect((await owner("GET", raw(agentMessageId))).status).toBe(404);
    const result = await owner("GET", raw(visitorMessageId));
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      fileId: file!.id,
      filename: "message.eml",
      contentType: "message/rfc822",
      size: original.length,
    });
    const token = new URL(result.body.downloadUrl).pathname.split("/").at(-1)!;
    const download = await localStorageRoutes.request(`/object/${token}`);
    expect(download.headers.get("content-type")).toBe("message/rfc822");
    expect(download.headers.get("content-disposition")).toContain(
      'attachment; filename="message.eml"',
    );
    expect(Buffer.from(await download.arrayBuffer())).toEqual(original);
    expect((await owner("GET", `/files/${file!.id}`)).status).toBe(404);
    expect(Date.parse(result.body.downloadExpiresAt)).toBeGreaterThan(
      Date.now(),
    );
    await world.scoped(world.a, world.users.owner, (db) =>
      db
        .update(conversationMessages)
        .set({ redactedAt: new Date() })
        .where(eq(conversationMessages.id, visitorMessageId)),
    );
    expect((await owner("GET", raw(visitorMessageId))).status).toBe(404);
    expect((await owner("GET", `/files/${file!.id}`)).status).toBe(404);
  });

  it("attaches only the caller's own unattached uploads to a reply, or nothing", async () => {
    const file = (workspace: string, user: string, source = "agent") =>
      world.scoped(workspace, user, async (db, actor) => {
        const [row] = await db
          .insert(files)
          .values({
            storageKey: `quills/file/${unique("key")}.pdf`,
            name: "invoice.pdf",
            contentType: "application/pdf",
            family: "pdf",
            size: 1200,
            sha256: unique("sha"),
            source,
            uploadedById: actor.principalId,
            previewStatus: "none",
          })
          .returning({ id: files.id });
        return row!.id;
      });
    const c = (
      await world.scoped(world.a, world.users.owner, (db) =>
        conversation(db, ids.ownerId, ids.visitor),
      )
    ).conversationId;
    const messages = async () =>
      (await owner("GET", `/conversations/${c}/messages?limit=100`)).body.items
        .length;
    const before = await messages();
    const others = await file(world.a, world.users.member);
    const customerUpload = await file(world.a, world.users.owner, "portal");
    const foreignFile = await file(world.b, world.users.outsider);
    const mine = await file(world.a, world.users.owner);
    const removed = await file(world.a, world.users.owner);
    await world.scoped(world.a, world.users.owner, (db) =>
      db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(eq(files.id, removed)),
    );
    for (const refused of [others, customerUpload, foreignFile, removed])
      expect(
        (
          await owner("POST", `/conversations/${c}/reply`, {
            content: "Here it is",
            attachmentIds: [mine, refused],
          })
        ).status,
      ).toBe(404);
    // A refused attachment rolls the whole reply back.
    expect(await messages()).toBe(before);
    const sent = await owner("POST", `/conversations/${c}/reply`, {
      content: "Here it is",
      attachmentIds: [mine],
    });
    expect(sent.status).toBe(200);
    expect(sent.body.message.attachments).toEqual([
      {
        fileId: mine,
        name: "invoice.pdf",
        contentType: "application/pdf",
        size: 1200,
      },
    ]);
    // An attached file cannot ride on a second message.
    expect(
      (
        await owner("POST", `/conversations/${c}/note`, {
          content: "Again",
          attachmentIds: [mine],
        })
      ).status,
    ).toBe(404);
    const [stored] = await world.scoped(world.a, world.users.owner, (db) =>
      db
        .select({ messageId: files.messageId })
        .from(files)
        .where(eq(files.id, mine)),
    );
    expect(stored!.messageId).toBe(sent.body.message.id);
  });

  it("sweeps a day-old teammate reply upload that never attached, and keeps the rest", async () => {
    const stale = new Date(Date.now() - 2 * 86_400_000);
    const kept = await world.scoped(
      world.a,
      world.users.owner,
      async (db, actor) => {
        const message = (await conversation(db, ids.ownerId, ids.visitor))
          .agentMessageId;
        const add = async (
          purpose: string,
          values: Partial<typeof files.$inferInsert> = {},
        ) =>
          (
            await db
              .insert(files)
              .values({
                storageKey: `workspace/${world.a}/quills/${purpose}/${unique("key")}.pdf`,
                name: "a.pdf",
                contentType: "application/pdf",
                family: "pdf",
                size: 10,
                sha256: unique("sha"),
                source: "agent",
                uploadedById: actor.principalId,
                previewStatus: "none",
                createdAt: stale,
                ...values,
              })
              .returning({ id: files.id })
          )[0]!.id;
        return {
          abandoned: await add("file"),
          sent: await add("file", {
            messageId: message as never,
            attachedAt: stale,
          }),
          image: await add("post_image"),
          fresh: await add("file", { createdAt: new Date() }),
        };
      },
    );
    await world.scoped(world.a, world.users.owner, (db) =>
      pruneQuillsWorkspace(db),
    );
    const left = await world.scoped(world.a, world.users.owner, (db) =>
      db
        .select({ id: files.id })
        .from(files)
        .where(inArray(files.id, Object.values(kept) as never[])),
    );
    expect(left.map((row) => row.id).sort()).toEqual(
      [kept.sent, kept.image, kept.fresh].sort(),
    );
  });

  it("lets only the author edit a message and keeps note events team-only", async () => {
    const edit = await member(
      "PATCH",
      `/conversation-messages/${ids.mine.agentMessageId}`,
      {
        content: "Not mine",
      },
    );
    expect(edit.status).toBe(403);
    const removed = await owner(
      "DELETE",
      `/conversation-messages/${ids.mine.noteId}`,
    );
    expect(removed.status).toBe(200);
    expect(await eventCount("message.note_deleted", ids.mine.noteId)).toBe(1);
    expect(await eventCount("message.deleted", ids.mine.noteId)).toBe(0);
    const system = await world.scoped(
      world.a,
      world.users.owner,
      async (db) => {
        const [notice] = await db
          .insert(conversationMessages)
          .values({
            conversationId: ids.mine.conversationId,
            senderType: "system",
            content: "Notice",
          })
          .returning({ id: conversationMessages.id });
        return notice!.id;
      },
    );
    expect(
      (await owner("DELETE", `/conversation-messages/${system}`)).status,
    ).toBe(409);
  });

  it("saves the unread and archived lists as views", async () => {
    for (const field of ["unread", "archived"]) {
      const saved = await owner("POST", "/conversation-views", {
        name: unique(field),
        filters: { rules: [{ field, value: true }] },
      });
      expect(saved.status).toBe(200);
      expect(saved.body.filters.rules).toEqual([{ field, value: true }]);
      expect(
        (
          await owner("POST", "/conversation-views", {
            name: unique(field),
            filters: { rules: [{ field, value: false }] },
          })
        ).status,
      ).toBe(400);
    }
  });

  it("counts only the caller's pins with the same visibility and rules as the inbox", async () => {
    const saved = await owner("POST", "/conversation-views", {
      name: unique("Pinned"),
      filters: { rules: [{ field: "status", value: "open" }] },
    });
    const path = `/conversation-views/${saved.body.id}`;
    expect((await owner("PUT", `${path}/pin`)).status).toBe(200);
    const pinned = await owner("GET", "/conversation-views");
    const list = await owner("GET", "/conversations?status=open&limit=100");
    expect(list.body.items.length).toBeGreaterThan(0);
    expect(pinned.body.items).toContainEqual(
      expect.objectContaining({
        id: saved.body.id,
        isPinned: true,
        conversationCount: list.body.items.length,
      }),
    );
    const other = await member("GET", "/conversation-views");
    expect(
      other.body.items.find(
        (item: { id: string }) => item.id === saved.body.id,
      ),
    ).not.toHaveProperty("conversationCount");
    expect(
      (
        await owner("PATCH", path, {
          filters: {
            rules: [
              { field: "assignee", value: "me" },
              { field: "unread", value: true },
            ],
          },
        })
      ).status,
    ).toBe(200);
    const mine = await owner(
      "GET",
      "/conversations?assignee=mine&unreadOnly=true&limit=100",
    );
    expect(
      (await owner("GET", "/conversation-views")).body.items,
    ).toContainEqual(
      expect.objectContaining({
        id: saved.body.id,
        conversationCount: mine.body.items.length,
      }),
    );
    expect((await owner("DELETE", path)).status).toBe(200);
    expect(
      (await owner("GET", "/conversation-views")).body.items,
    ).not.toContainEqual(expect.objectContaining({ id: saved.body.id }));
  });

  it("keeps a private view to its creator", async () => {
    const created = await member("POST", "/conversation-views", {
      name: "Mine only",
      filters: { rules: [{ field: "assignee", value: "me" }] },
      isShared: false,
    });
    expect(created.status).toBe(200);
    const listed = await owner("GET", "/conversation-views");
    expect(listed.body.items.map((v: { id: string }) => v.id)).not.toContain(
      created.body.id,
    );
    expect(
      (
        await owner("PATCH", `/conversation-views/${created.body.id}`, {
          name: "Taken",
        })
      ).status,
    ).toBe(404);
    expect(
      (await owner("PUT", `/conversation-views/${created.body.id}/pin`)).status,
    ).toBe(404);
    const renamed = await member(
      "PATCH",
      `/conversation-views/${created.body.id}`,
      { name: "Renamed" },
    );
    expect(renamed.body.name).toBe("Renamed");

    // Rule IDs are checked on update too, for every kind, and stored in their canonical form.
    const shared = await owner("POST", "/conversation-views", {
      name: "By tag",
      filters: { rules: [{ field: "tag", value: toUuid(ids.tagId) }] },
    });
    expect(shared.body.filters.rules).toEqual([
      { field: "tag", value: ids.tagId },
    ]);
    const denied = await Promise.all([
      owner("PATCH", `/conversation-views/${shared.body.id}`, {
        filters: { rules: [{ field: "team", value: foreign.teamId }] },
      }),
      owner("PATCH", `/conversation-views/${shared.body.id}`, {
        filters: { rules: [{ field: "assignee", value: foreign.teammateId }] },
      }),
      owner("POST", "/conversation-views", {
        name: "Foreign teammate",
        filters: { rules: [{ field: "assignee", value: foreign.teammateId }] },
      }),
    ]);
    expect(denied.map((res) => res.status)).toEqual([404, 404, 404]);
    // Only the creator shares or unshares a view.
    const unshare = await member(
      "PATCH",
      `/conversation-views/${shared.body.id}`,
      {
        isShared: false,
      },
    );
    expect(unshare.status).toBe(403);
  });

  it("tracks feedback only on boards the caller can see", async () => {
    const c = ids.mine.conversationId;
    const hidden = await member("POST", `/conversations/${c}/posts`, {
      boardId: ids.hiddenBoardId,
      title: "From support",
    });
    expect(hidden.status).toBe(404);
    expect(
      (
        await member("POST", `/conversations/${c}/share-post`, {
          postId: ids.hiddenPostId,
        })
      ).status,
    ).toBe(404);
    const tracked = await owner("POST", `/conversations/${c}/posts`, {
      boardId: ids.hiddenBoardId,
      title: "From support",
    });
    expect(tracked.status).toBe(200);
    expect(tracked.body.created).toBe(true);
    const post = await world.scoped(world.a, world.users.owner, async (db) => {
      const [found] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, tracked.body.postId));
      return found!;
    });
    // The post is the visitor's, tracked by the teammate.
    expect(post).toMatchObject({
      principalId: ids.visitor,
      trackedByPrincipalId: ids.ownerId,
      voteCount: 1,
    });
    const ownerLinks = await owner("GET", `/conversations/${c}/posts`);
    expect(
      ownerLinks.body.items.map((p: { postId: string }) => p.postId),
    ).toContain(post.id);
    const memberLinks = await member("GET", `/conversations/${c}/posts`);
    expect(
      memberLinks.body.items.map((p: { postId: string }) => p.postId),
    ).not.toContain(post.id);
    expect(
      (await member("GET", `/posts/${post.id}/conversations`)).status,
    ).toBe(404);
    const linked = await owner("GET", `/posts/${post.id}/conversations`);
    expect(
      linked.body.items.map(
        (x: { conversationId: string }) => x.conversationId,
      ),
    ).toEqual([c]);
    const test = await owner(
      "POST",
      `/conversations/${ids.test.conversationId}/posts`,
      {
        boardId: ids.boardId,
        title: "Test",
      },
    );
    expect(test.status).toBe(409);
  });

  it("adds the visitor's vote to a visible post once, with the team-only context", async () => {
    const c = ids.open.conversationId;
    const votes = async () =>
      world.scoped(world.a, world.users.owner, async (db) => {
        const [post] = await db
          .select({ voteCount: posts.voteCount })
          .from(posts)
          .where(eq(posts.id, ids.openPostId));
        const comments = await db
          .select({
            isPrivate: postComments.isPrivate,
            content: postComments.content,
          })
          .from(postComments)
          .where(eq(postComments.postId, ids.openPostId));
        return { voteCount: post!.voteCount, comments };
      });
    const before = await votes();
    const denied = await Promise.all([
      member("POST", `/conversations/${c}/posts`, {
        asUpvoteOfPostId: ids.hiddenPostId,
      }),
      owner("POST", `/conversations/${c}/posts`, {
        asUpvoteOfPostId: foreign.postId,
      }),
    ]);
    expect(denied.map((res) => res.status)).toEqual([404, 404]);
    expect(await votes()).toEqual(before);

    const voted = await owner("POST", `/conversations/${c}/posts`, {
      asUpvoteOfPostId: ids.openPostId,
      sourceMessageContent: "I need this export",
    });
    expect(voted.body).toMatchObject({
      postId: ids.openPostId,
      created: false,
      voted: true,
    });
    const after = await votes();
    expect(after.voteCount).toBe(before.voteCount + 1);
    expect(after.comments).toContainEqual({
      isPrivate: true,
      content: "Tracked from a support conversation:\n\nI need this export",
    });
    expect(await eventCount("post.voted", ids.openPostId)).toBe(1);

    // The visitor already voted: no second vote; the request records the shared message.
    const again = await owner("POST", `/conversations/${c}/posts`, {
      asUpvoteOfPostId: ids.openPostId,
    });
    expect(again.body).toMatchObject({ created: false, voted: false });
    expect((await votes()).voteCount).toBe(before.voteCount + 1);
    expect(await eventCount("message.created", again.body.messageId)).toBe(1);
  });

  it("lists flags, files and value and segment counts without test conversations", async () => {
    const flag = await owner(
      "PUT",
      `/conversation-messages/${ids.mine.visitorMessageId}/flag`,
    );
    expect(flag.body.flaggedAt).not.toBeNull();
    const flagged = await owner("GET", "/conversation-messages/flagged");
    expect(flagged.body.items).toContainEqual(
      expect.objectContaining({
        messageId: ids.mine.visitorMessageId,
        conversationId: ids.mine.conversationId,
      }),
    );
    // Flags are personal.
    const memberFlags = await member("GET", "/conversation-messages/flagged");
    expect(memberFlags.body.items).toEqual([]);

    await world.scoped(world.a, world.users.owner, (db) =>
      db.insert(conversationMessages).values({
        conversationId: ids.mine.conversationId,
        principalId: ids.visitor,
        senderType: "visitor",
        content: "See attached",
        attachments: [
          {
            url: "https://files.example/a.png",
            name: "a.png",
            contentType: "image/png",
            size: 12,
          },
        ],
      }),
    );
    const files = await owner(
      "GET",
      `/conversations/${ids.mine.conversationId}/files`,
    );
    expect(files.body.items).toEqual([
      expect.objectContaining({
        name: "a.png",
        contentType: "image/png",
        size: 12,
        fileId: null,
      }),
    ]);

    const select = await owner("POST", "/conversation-attributes", {
      key: unique("topic").replaceAll("-", "_"),
      label: "Topic",
      fieldType: "select",
      options: [{ label: "Billing" }],
    });
    const option = select.body.options[0].id;
    for (const id of [ids.mine.conversationId, ids.test.conversationId])
      expect(
        (
          await owner(
            "PUT",
            `/conversations/${id}/attributes/${select.body.key}`,
            { value: option },
          )
        ).status,
      ).toBe(200);
    const counts = await owner(
      "GET",
      `/conversation-attributes/${select.body.id}/value-counts`,
    );
    expect(counts.body.items[0]).toEqual({
      optionId: option,
      label: "Billing",
      count: 1,
    });

    const segment = await world.scoped(
      world.a,
      world.users.owner,
      async (db) => {
        const tester = (await row(ids.test.conversationId))!.visitorPrincipalId;
        const [created] = await db
          .insert(segments)
          .values({
            name: unique("segment"),
            slug: unique("segment"),
            type: "manual",
          })
          .returning({ id: segments.id });
        await db.insert(userSegments).values([
          { segmentId: created!.id, principalId: ids.visitor },
          { segmentId: created!.id, principalId: tester },
        ]);
        return created!.id;
      },
    );
    const open = await owner(
      "GET",
      `/conversations?status=open&visitorPrincipalId=${ids.visitor}&limit=100`,
    );
    const listed = await owner("GET", "/inbox/segments");
    expect(
      listed.body.items.find((s: { id: string }) => s.id === segment)?.count,
    ).toBe(open.body.items.length);
  });

  it("looks up a saved message without exposing other conversations, workspaces, or hidden notes", async () => {
    const thread = await world.scoped(
      world.a,
      world.users.owner,
      async (db, actor) => conversation(db, actor.principalId, ids.visitor),
    );
    const read = (id: string, internal = false) =>
      owner(
        "GET",
        `/conversations/${thread.conversationId}/messages?messageId=${id}&includeInternal=${internal}`,
      );
    expect((await read(thread.visitorMessageId)).body.items).toMatchObject([
      { id: thread.visitorMessageId },
    ]);
    expect((await read(thread.noteId)).status).toBe(404);
    expect((await read(thread.noteId, true)).body.items).toMatchObject([
      { id: thread.noteId },
    ]);
    expect((await read(ids.open.visitorMessageId, true)).status).toBe(404);
    expect((await read(foreign.visitorMessageId, true)).status).toBe(404);
  });

  it("pages messages past a cursor that was deleted", async () => {
    const path = `/conversations/${ids.mine.conversationId}/messages`;
    const first = await owner("GET", `${path}?limit=1`);
    const cursor = first.body.nextCursor;
    expect(cursor).not.toBeNull();
    await owner("DELETE", `/conversation-messages/${first.body.items[0].id}`);
    const next = await owner("GET", `${path}?limit=1&before=${cursor}`);
    expect(next.status).toBe(200);
    expect(next.body.items.map((m: { id: string }) => m.id)).not.toContain(
      cursor,
    );
  });

  it("pages every sort without duplicates or gaps", async () => {
    await world.scoped(world.a, world.users.owner, async (db) => {
      for (let n = 0; n < 5; n++) {
        const visitor = await customer(db, `${unique("page")}@example.test`);
        await conversation(db, ids.ownerId, visitor, {
          priority: (["low", "high", "urgent", "none", "medium"] as const)[n],
          waitingSince: n % 2 ? new Date(Date.now() - n * 1000) : null,
        });
      }
    });
    for (const sort of ["recent", "oldest", "created", "waiting", "priority"]) {
      const full = await owner("GET", `/conversations?sort=${sort}&limit=100`);
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const page: {
          body: { items: { id: string }[]; nextCursor: string | null };
        } = await owner(
          "GET",
          `/conversations?sort=${sort}&limit=2${cursor ? `&cursor=${cursor}` : ""}`,
        );
        seen.push(...page.body.items.map((item) => item.id));
        cursor = page.body.nextCursor;
      } while (cursor);
      expect(seen).toEqual(
        full.body.items.map((item: { id: string }) => item.id),
      );
      if (sort === "priority") {
        const rank = { urgent: 4, high: 3, medium: 2, low: 1, none: 0 };
        const ranks = full.body.items.map(
          (item: { priority: keyof typeof rank }) => rank[item.priority],
        );
        expect(ranks).toEqual([...ranks].sort((x, y) => y - x));
      }
    }
    expect(
      (await owner("GET", `/conversations?cursor=${foreign.conversationId}`))
        .status,
    ).toBe(404);
  });

  it("deletes only spam-ended conversations and their thread", async () => {
    const deleted = await owner("POST", "/conversations/bulk-delete", {
      conversationIds: [ids.spam.conversationId],
    });
    expect(deleted.status).toBe(200);
    expect(await row(ids.spam.conversationId)).toBeUndefined();
    const left = await world.scoped(world.a, world.users.owner, (db) =>
      db
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(
          inArray(conversationMessages.id, [
            ids.spam.visitorMessageId,
            ids.spam.noteId,
          ]),
        ),
    );
    expect(left).toEqual([]);
  });
});
