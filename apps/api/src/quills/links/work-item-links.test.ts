import { and, eq } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { toUuid } from "@kaneo/ids";
import { boards } from "../../database/quills/schema/boards";
import { events } from "../../database/quills/schema/events";
import { postTasks } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import { projectStatusMap } from "../../database/quills/schema/project-status-map";
import { postStatuses } from "../../database/quills/schema/statuses";
import { syncLedger } from "../../database/quills/schema/sync-ledger";
import { tickets, ticketStatuses } from "../../database/quills/schema/tickets";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import * as kaneo from "../../database/schema";
import { recordQuillsChange } from "../events";
import { mergePosts } from "../feedback/merge";
import { harness } from "../jobs/handlers/harness.fixture";
import { wipeQuillsData } from "../jobs/handlers/wipe";
import { assignWorkspaceEventSeq } from "../jobs/worker";
import { reparentWorkItemLinks, restoreReparentedLinks } from "./lifecycle";
import { canonicalizeLinkEndpoints, formatNodeId } from "./node-ids";
import { insertWorkItemLink } from "./service";
import { resolveProjectStatusMappings } from "./status-map";
import { isEchoOfLastWrite, recordSyncHop } from "./sync-ledger";

const url = process.env.QUILLS_TEST_DATABASE_URL;
const h = harness("wil");
let pool: Pool;

vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
}));

async function seedProjectWithColumns(workspaceId: string, suffix: string) {
  const projectId = `${workspaceId}_proj_${suffix}`;
  const todoColId = `${projectId}_todo`;
  const doneColId = `${projectId}_done`;
  const taskId = `${projectId}_task_1`;
  await h
    .db()
    .insert(kaneo.projectTable)
    .values({
      id: projectId,
      workspaceId,
      name: `Proj ${suffix}`,
      slug: projectId,
    });
  await h
    .db()
    .insert(kaneo.columnTable)
    .values([
      {
        id: todoColId,
        projectId,
        name: "To Do",
        slug: "to-do",
        position: 0,
        isFinal: false,
      },
      {
        id: doneColId,
        projectId,
        name: "Done",
        slug: "done",
        position: 1,
        isFinal: true,
      },
    ]);
  await h
    .db()
    .insert(kaneo.taskTable)
    .values({
      id: taskId,
      projectId,
      columnId: todoColId,
      status: "to-do",
      title: `Task ${suffix}`,
      number: 1,
    });
  return { projectId, todoColId, doneColId, taskId };
}

async function seedPostAndTicket(
  workspaceId: string,
  userId: string,
  suffix: string,
) {
  return h.as(workspaceId, userId, async (db, actor) => {
    const [board] = await db
      .insert(boards)
      .values({ name: `Board ${suffix}`, slug: `board-${suffix}` })
      .returning({ id: boards.id });
    const [postStatus] = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .limit(1);
    const [ticketStatus] = await db
      .select({ id: ticketStatuses.id })
      .from(ticketStatuses)
      .limit(1);
    const [post] = await db
      .insert(posts)
      .values({
        title: `Post ${suffix}`,
        content: "Customer request",
        boardId: board!.id,
        principalId: actor.principalId,
        statusId: postStatus!.id,
      })
      .returning({ id: posts.id });
    const [ticket] = await db
      .insert(tickets)
      .values({
        title: `Ticket ${suffix}`,
        number: Math.floor(Math.random() * 100000) + 1,
        type: "customer",
        statusId: ticketStatus!.id,
        requesterPrincipalId: actor.principalId,
      })
      .returning({ id: tickets.id });
    return {
      boardId: board!.id,
      postId: post!.id,
      ticketId: ticket!.id,
      principalId: actor.principalId,
    };
  });
}

describe.skipIf(!url)(
  "M10-01 (#297) unified work_item_link, sync_ledger, status map & event seq",
  () => {
    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 4 });
      await h.start(pool, url!);
    }, 120000);

    afterAll(async () => {
      await h.stop();
      await pool?.end();
    });

    it("enforces two-workspace RLS isolation on work_item_link, sync_ledger, and project_status_map", async () => {
      const projA = await seedProjectWithColumns(h.a, "iso_a");
      const projB = await seedProjectWithColumns(h.b, "iso_b");
      const entA = await seedPostAndTicket(h.a, h.owner, "iso_a");
      const entB = await seedPostAndTicket(h.b, h.outsider, "iso_b");

      await h.as(h.a, h.owner, async (db, actor) => {
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: entA.ticketId,
            targetType: "task",
            targetId: projA.taskId,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        await recordSyncHop(db, {
          hopKey: "iso:a:hop1",
          eventId: "evt_00000000000000000000000001",
          entityType: "task",
          entityId: projA.taskId,
          entityVersion: "1",
          origin: "kaneo:task",
          providerRef: "github:org/repo#1",
          direction: "outbound",
        });
        await db.insert(projectStatusMap).values({
          projectId: projA.projectId,
          columnId: projA.doneColId,
        });
      });

      await h.as(h.b, h.outsider, async (db, actor) => {
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: entB.ticketId,
            targetType: "task",
            targetId: projB.taskId,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        await recordSyncHop(db, {
          hopKey: "iso:b:hop1",
          eventId: "evt_00000000000000000000000002",
          entityType: "task",
          entityId: projB.taskId,
          entityVersion: "1",
          origin: "kaneo:task",
          providerRef: "github:org/repo#2",
          direction: "outbound",
        });
      });

      // Workspace A must see zero rows from Workspace B under quills_runtime RLS.
      await h.as(h.a, h.owner, async (db) => {
        const links = await db.select().from(workItemLinks);
        expect(links.every((l) => l.workspaceId === h.a)).toBe(true);
        expect(links.some((l) => l.targetId === projB.taskId)).toBe(false);

        const ledger = await db.select().from(syncLedger);
        expect(ledger.every((r) => r.workspaceId === h.a)).toBe(true);
        expect(ledger.some((r) => r.hopKey === "iso:b:hop1")).toBe(false);

        // Cross-project column guard trigger rejects projB's column mapped onto projA.
        let crossErr: unknown;
        try {
          await db.insert(projectStatusMap).values({
            projectId: projA.projectId,
            columnId: projB.doneColId,
          });
        } catch (err) {
          crossErr = err;
        }
        expect(crossErr).toBeDefined();
        const causeMsg =
          (crossErr as { cause?: { message?: string }; message?: string })
            ?.cause?.message ?? String(crossErr);
        expect(causeMsg).toMatch(/Column must belong to the mapped project/i);
      });
    });

    it("mirrors legacy post_tasks into work_item_link and detaches direct links on native task delete", async () => {
      const proj = await seedProjectWithColumns(h.a, "mirror");
      const ent = await seedPostAndTicket(h.a, h.owner, "mirror");

      // Legacy write to post_tasks automatically mirrors into work_item_link with seeded task revision.
      await h.as(h.a, h.owner, async (db, actor) => {
        await db.insert(postTasks).values({
          postId: ent.postId,
          taskId: proj.taskId,
          source: "manual",
        });
        // Direct ticket <-> task link (no post_tasks row).
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: ent.ticketId,
            targetType: "task",
            targetId: proj.taskId,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });

        const mirrored = await db
          .select()
          .from(workItemLinks)
          .where(eq(workItemLinks.targetId, proj.taskId));
        expect(mirrored).toHaveLength(2);
        const postMirror = mirrored.find((m) => m.sourceType === "post");
        expect(postMirror?.lastSyncedRevision).toBe(0n);
        expect(postMirror?.targetIsFinal).toBe(false);
      });

      // Deleting the native task detaches BOTH post_tasks-mirrored and direct ticket<->task links
      // without deleting the post or ticket.
      await h
        .db()
        .delete(kaneo.taskTable)
        .where(eq(kaneo.taskTable.id, proj.taskId));

      await h.as(h.a, h.owner, async (db) => {
        const remaining = await db
          .select()
          .from(workItemLinks)
          .where(eq(workItemLinks.targetId, proj.taskId));
        expect(remaining).toHaveLength(0);

        const [stillPost] = await db
          .select({ id: posts.id })
          .from(posts)
          .where(eq(posts.id, ent.postId));
        const [stillTicket] = await db
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.id, ent.ticketId));
        expect(stillPost?.id).toBe(ent.postId);
        expect(stillTicket?.id).toBe(ent.ticketId);
      });
    });

    it("canonicalizes symmetric links, detects echoes by canonical providerRef, and reparents/restores on merge", async () => {
      const proj = await seedProjectWithColumns(h.a, "merge");
      const ent1 = await seedPostAndTicket(h.a, h.owner, "merge_1");
      const ent2 = await seedPostAndTicket(h.a, h.owner, "merge_2");

      await h.as(h.a, h.owner, async (db, actor) => {
        // Symmetric duplicates canonicalize (B, A) === (A, B).
        const first = await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "post",
            sourceId: ent1.postId,
            targetType: "post",
            targetId: ent2.postId,
            relation: "duplicates",
          }),
          syncMode: "none",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        const reversed = await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "post",
            sourceId: ent2.postId,
            targetType: "post",
            targetId: ent1.postId,
            relation: "duplicates",
          }),
          syncMode: "none",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        expect(first.created).toBe(true);
        expect(reversed.created).toBe(false);
        expect(reversed.row.id).toBe(first.row.id);

        // Link ent2.postId -> task, then merge ent2.postId into ent1.postId.
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "post",
            sourceId: ent2.postId,
            targetType: "task",
            targetId: proj.taskId,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });

        await mergePosts(db, actor, ent2.postId, ent1.postId, [proj.projectId]);
        const linksAfterMerge = await db
          .select()
          .from(workItemLinks)
          .where(
            and(
              eq(workItemLinks.targetType, "task"),
              eq(workItemLinks.targetId, proj.taskId),
            ),
          );
        expect(
          linksAfterMerge.some(
            (l) => formatNodeId("post", l.sourceId) === ent1.postId,
          ),
        ).toBe(true);

        // Ticket reparent + lossless restore.
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: ent2.ticketId,
            targetType: "task",
            targetId: proj.taskId,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        const rec = await reparentWorkItemLinks(
          db,
          "ticket",
          ent2.ticketId,
          ent1.ticketId,
        );
        expect(rec).toHaveLength(1);
        await restoreReparentedLinks(
          db,
          "ticket",
          ent2.ticketId,
          ent1.ticketId,
          rec,
        );
        const restored = await db
          .select()
          .from(workItemLinks)
          .where(
            and(
              eq(workItemLinks.sourceType, "ticket"),
              eq(workItemLinks.sourceId, toUuid(ent2.ticketId).toLowerCase()),
            ),
          );
        expect(restored).toHaveLength(1);

        // Canonical providerRef echo detection.
        await recordSyncHop(db, {
          hopKey: "echo:outbound:gh:42",
          eventId: "evt_00000000000000000000000042",
          entityType: "task",
          entityId: proj.taskId,
          entityVersion: "2026-12-01T10:00:00Z",
          origin: "kaneo:github:int_1",
          providerRef: "github:acme/app#42",
          direction: "outbound",
        });
        expect(
          await isEchoOfLastWrite(db, {
            entityType: "post",
            entityId: ent1.postId,
            incomingOrigin: "quills:github:int_99",
            incomingVersion: "2026-12-01T10:00:00Z",
            providerRef: "github:acme/app#42",
          }),
        ).toBe(true);
      });
    });

    it("derives column.is_final defaults in project_status_map and assigns gap-free events.seq across wipes", async () => {
      const proj = await seedProjectWithColumns(h.a, "seq");
      await h.as(h.a, h.owner, async (db) => {
        const resolved = await resolveProjectStatusMappings(
          db,
          proj.projectId,
          [
            {
              id: proj.todoColId,
              name: "To Do",
              slug: "to-do",
              position: 0,
              isFinal: false,
            },
            {
              id: proj.doneColId,
              name: "Done",
              slug: "done",
              position: 1,
              isFinal: true,
            },
          ],
        );
        const doneMap = resolved.find((m) => m.columnId === proj.doneColId);
        expect(doneMap?.isDefault).toBe(true);
        expect(doneMap?.postStatusId).toBeTruthy();
        expect(doneMap?.ticketStatusId).toBeTruthy();
      });

      await h.system(h.b, async (db) => {
        await recordQuillsChange(db, null, {
          type: "link.created",
          entityType: "work_item_link",
          entityId: "wil_test_1",
        });
        await recordQuillsChange(db, null, {
          type: "link.state_changed",
          entityType: "work_item_link",
          entityId: "wil_test_1",
        });
      });

      const assigned = await assignWorkspaceEventSeq(h.b);
      expect(assigned).toBeGreaterThanOrEqual(2);

      const beforeWipeSeqs = await h.system(h.b, async (db) =>
        (await db.select({ seq: events.seq }).from(events).orderBy(events.seq))
          .map((r) => r.seq)
          .filter((s): s is bigint => s !== null),
      );
      expect(beforeWipeSeqs.length).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < beforeWipeSeqs.length; i++) {
        expect(beforeWipeSeqs[i]).toBe(beforeWipeSeqs[i - 1]! + 1n);
      }

      // Wipe keeps workspace_event_seq so post-wipe event gets prevMaxSeq + 1 without unique violation!
      const prevMax = beforeWipeSeqs.at(-1)!;
      await h.system(h.b, async (db) => {
        await wipeQuillsData(db, h.b);
        await recordQuillsChange(db, null, {
          type: "workspace.wiped",
          entityType: "workspace",
          entityId: h.b,
        });
      });
      await assignWorkspaceEventSeq(h.b);
      const afterWipeMax = await h.system(h.b, async (db) => {
        const rows = await db
          .select({ seq: events.seq })
          .from(events)
          .orderBy(events.seq);
        return rows.at(-1)?.seq;
      });
      expect(afterWipeMax).toBe(prevMax + 1n);
    });
  },
);
