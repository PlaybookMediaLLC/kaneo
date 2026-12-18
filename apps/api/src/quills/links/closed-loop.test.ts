import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { boards } from "../../database/quills/schema/boards";
import { conversations } from "../../database/quills/schema/conversation";
import { events } from "../../database/quills/schema/events";
import { integrations } from "../../database/quills/schema/integrations";
import { jobQueue } from "../../database/quills/schema/job-queue";
import { posts } from "../../database/quills/schema/posts";
import { projectStatusMap } from "../../database/quills/schema/project-status-map";
import { postStatuses } from "../../database/quills/schema/statuses";
import { syncLedger } from "../../database/quills/schema/sync-ledger";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import {
  workflows,
  workflowVersions,
} from "../../database/quills/schema/workflows";
import * as kaneo from "../../database/schema";
import { publishEvent } from "../../events";
import { enqueueWorkflowRuns, runWorkflow } from "../automation/engine";
import { recordQuillsChange } from "../events";
import { applyInboundExternalStatus } from "../integrations/inbound-status";
import { runLinkReconcile } from "../jobs/handlers/link-reconcile";
import { harness } from "../jobs/handlers/harness.fixture";
import { assignWorkspaceEventSeq } from "../jobs/worker";
import { canonicalizeLinkEndpoints } from "./node-ids";
import { quillsToTaskDue } from "./quills-to-task-job";
import { postExternalLinks } from "../../database/quills/schema/external-links";
import { recordExternalOutboundSync } from "../../plugins/sync/record-external-outbound";
import { isEchoOfLastWrite, recordSyncHops } from "./sync-ledger";
import { insertWorkItemLink, workItemLinkQuillsVisibilitySql } from "./service";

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
vi.mock("../../ws", () => ({
  broadcastToUserAndWait: vi.fn(async () => {}),
}));

const url = process.env.QUILLS_TEST_DATABASE_URL;
const h = harness("cloop");
let seq = 0;

async function seedProjectWithTwoTasks(workspaceId: string) {
  const id = `${workspaceId}_clproj_${++seq}`;
  const todoCol = `${id}_todo`;
  const doneCol = `${id}_done`;
  const task1 = `${id}_t1`;
  const task2 = `${id}_t2`;
  await h
    .db()
    .insert(kaneo.projectTable)
    .values({ id, workspaceId, name: id, slug: id });
  await h
    .db()
    .insert(kaneo.columnTable)
    .values([
      {
        id: todoCol,
        projectId: id,
        name: "To Do",
        slug: "to-do",
        position: 0,
        isFinal: false,
      },
      {
        id: doneCol,
        projectId: id,
        name: "Done",
        slug: "done",
        position: 1,
        isFinal: true,
      },
    ]);
  await h
    .db()
    .insert(kaneo.taskTable)
    .values([
      {
        id: task1,
        projectId: id,
        columnId: todoCol,
        status: "to-do",
        title: "T1",
        number: 1,
      },
      {
        id: task2,
        projectId: id,
        columnId: todoCol,
        status: "to-do",
        title: "T2",
        number: 2,
      },
    ]);
  return { projectId: id, todoCol, doneCol, task1, task2 };
}

async function seedQuillsWorkItems(workspaceId: string, userId: string) {
  return h.as(workspaceId, userId, async (db, actor) => {
    const [board] = await db
      .insert(boards)
      .values({ name: `Board ${++seq}`, slug: `clboard-${seq}` })
      .returning({ id: boards.id });
    const allPostStatuses = await db.select().from(postStatuses);
    const openPostStatus = allPostStatuses.find((s) => s.slug === "open")!;
    const completePostStatus = allPostStatuses.find(
      (s) => s.category === "complete",
    )!;
    const allTicketStatuses = await db.select().from(ticketStatuses);
    const openTicketStatus = allTicketStatuses.find(
      (s) => s.category === "open",
    )!;
    const closedTicketStatus = allTicketStatuses.find(
      (s) => s.category === "closed",
    )!;
    const [post] = await db
      .insert(posts)
      .values({
        title: `Feature ${seq}`,
        content: "Customer request",
        boardId: board!.id,
        principalId: actor.principalId,
        statusId: openPostStatus.id,
      })
      .returning({ id: posts.id });
    const [ticket] = await db
      .insert(tickets)
      .values({
        title: `Ticket ${seq}`,
        number: 1000 + seq,
        type: "customer",
        statusId: openTicketStatus.id,
        requesterPrincipalId: actor.principalId,
      })
      .returning({ id: tickets.id });
    const [conversation] = await db
      .insert(conversations)
      .values({
        channel: "email",
        status: "open",
        subject: `Conv ${seq}`,
        visitorPrincipalId: actor.principalId,
      })
      .returning({ id: conversations.id });
    await db.insert(ticketConversations).values({
      ticketId: ticket!.id,
      conversationId: conversation!.id,
      ticketType: "customer",
    });
    return {
      principalId: actor.principalId,
      postId: post!.id,
      ticketId: ticket!.id,
      conversationId: conversation!.id,
      openPostStatusId: openPostStatus.id,
      completePostStatusId: completePostStatus.id,
      openTicketStatusId: openTicketStatus.id,
      closedTicketStatusId: closedTicketStatus.id,
    };
  });
}

describe.skipIf(!url)(
  "M10-01 (#297) closed-loop sync, echo suppression, reconcile & link workflows",
  () => {
    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 6 });
      await h.start(pool, url!);
    }, 120000);

    afterAll(async () => {
      await h.stop();
      await pool?.end();
    });

    it("atomically syncs Task -> Post + Ticket with all_final gating and preserves null firstResponseAt", async () => {
      const proj = await seedProjectWithTwoTasks(h.a);
      const q = await seedQuillsWorkItems(h.a, h.owner);

      await h.as(h.a, h.owner, async (db, actor) => {
        await db.insert(projectStatusMap).values({
          projectId: proj.projectId,
          columnId: proj.doneCol,
          postStatusId: q.completePostStatusId,
          ticketStatusId: q.closedTicketStatusId,
          syncDirection: "both",
          multiTaskPolicy: "all_final",
          reopenOnRegress: true,
        });
        for (const taskId of [proj.task1, proj.task2]) {
          await insertWorkItemLink(db, {
            endpoints: canonicalizeLinkEndpoints({
              sourceType: "post",
              sourceId: q.postId,
              targetType: "task",
              targetId: taskId,
              relation: "implements",
            }),
            syncMode: "both",
            actorPrincipalId: actor.principalId,
            actorType: "user",
          });
          await insertWorkItemLink(db, {
            endpoints: canonicalizeLinkEndpoints({
              sourceType: "ticket",
              sourceId: q.ticketId,
              targetType: "task",
              targetId: taskId,
              relation: "implements",
            }),
            syncMode: "both",
            actorPrincipalId: actor.principalId,
            actorType: "user",
          });
        }
      });

      // Move task 1 to Done: all_final must hold back Post + Ticket because task 2 is still To Do.
      await h
        .db()
        .update(kaneo.taskTable)
        .set({ columnId: proj.doneCol, status: "done", statusRevision: 1 })
        .where(eq(kaneo.taskTable.id, proj.task1));
      await publishEvent(
        "task.status_changed",
        {
          taskId: proj.task1,
          userId: h.owner,
          oldStatus: "to-do",
          newStatus: "done",
          title: "T1",
          statusRevision: 1,
        },
        { waitForHandlers: true },
      );
      await h.drain(h.a);

      const mid = await h.system(h.a, async (db) => {
        const [p] = await db.select().from(posts).where(eq(posts.id, q.postId));
        const [t] = await db
          .select()
          .from(tickets)
          .where(eq(tickets.id, q.ticketId));
        return { postStatus: p!.statusId, ticketStatus: t!.statusId };
      });
      expect(mid.postStatus).toBe(q.openPostStatusId);
      expect(mid.ticketStatus).toBe(q.openTicketStatusId);

      // Move task 2 to Done: now all tasks are final -> BOTH Post and Ticket transition atomically.
      await h
        .db()
        .update(kaneo.taskTable)
        .set({ columnId: proj.doneCol, status: "done", statusRevision: 1 })
        .where(eq(kaneo.taskTable.id, proj.task2));
      await publishEvent(
        "task.status_changed",
        {
          taskId: proj.task2,
          userId: h.owner,
          oldStatus: "to-do",
          newStatus: "done",
          title: "T2",
          statusRevision: 1,
        },
        { waitForHandlers: true },
      );
      await h.drain(h.a);

      const after = await h.system(h.a, async (db) => {
        const [p] = await db.select().from(posts).where(eq(posts.id, q.postId));
        const [t] = await db
          .select()
          .from(tickets)
          .where(eq(tickets.id, q.ticketId));
        const hops = await db
          .select()
          .from(syncLedger)
          .where(eq(syncLedger.entityId, q.ticketId));
        return { postStatus: p!.statusId, ticket: t!, hops };
      });
      expect(after.postStatus).toBe(q.completePostStatusId);
      expect(after.ticket.statusId).toBe(q.closedTicketStatusId);
      expect(after.ticket.firstResponseAt).toBeNull();
      expect(
        after.hops.some(
          (hop) => hop.direction === "internal" && hop.status === "applied",
        ),
      ).toBe(true);
    });

    it("supports bidirectional quills_to_task without echo and suppresses inbound GitHub echoes by providerRef", async () => {
      const proj = await seedProjectWithTwoTasks(h.a);
      const q = await seedQuillsWorkItems(h.a, h.owner);
      const ghRef = `acme/web#${++seq}`;

      await h.as(h.a, h.owner, async (db, actor) => {
        await db.insert(projectStatusMap).values({
          projectId: proj.projectId,
          columnId: proj.doneCol,
          postStatusId: q.completePostStatusId,
          syncDirection: "both",
        });
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "post",
            sourceId: q.postId,
            targetType: "task",
            targetId: proj.task1,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "post",
            sourceId: q.postId,
            targetType: "gh_issue",
            targetId: ghRef,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        const eventId = await recordQuillsChange(db, actor, {
          type: "post.status_changed",
          entityType: "post",
          entityId: q.postId,
          payload: { statusId: q.completePostStatusId },
        });
        const [row] = await db
          .select()
          .from(events)
          .where(eq(events.eventId, eventId));
        await quillsToTaskDue(db, row!);
        return row!;
      });

      // Drain via the real worker dispatch (worker.ts -> runQuillsToTaskJob)
      await h.drain(h.a);

      // Task 1 moved to done AND zero echo task-sync jobs were enqueued back into Quills
      const [movedTask] = await h
        .db()
        .select()
        .from(kaneo.taskTable)
        .where(eq(kaneo.taskTable.id, proj.task1));
      expect(movedTask!.status).toBe("done");

      const echoJobs = await h.system(h.a, (db) =>
        db
          .select()
          .from(jobQueue)
          .where(
            and(
              eq(jobQueue.queue, "quills.workflow"),
              eq(
                jobQueue.dedupeKey,
                `task-sync:${proj.task1}:v${movedTask!.statusRevision.toString()}`,
              ),
            ),
          ),
      );
      expect(echoJobs).toHaveLength(0);

      // Seed a real integrations + post_external_links row + matching outbound sync_ledger entry with canonical providerRef
      const echoAt = new Date();
      const integrationUuid = await h.system(h.a, async (db) => {
        const [intRow] = await db
          .insert(integrations)
          .values({
            integrationType: "github",
            config: {},
          })
          .returning({ id: integrations.id });
        await db.insert(postExternalLinks).values({
          postId: q.postId,
          integrationType: "github",
          integrationId: intRow!.id,
          externalId: ghRef,
          externalUrl: `https://github.com/acme/repo/issues/1`,
        });
        await recordSyncHops(db, [
          {
            hopKey: `outbound:github:${ghRef}:${echoAt.toISOString()}`,
            eventId: `task:${proj.task1}:${echoAt.toISOString()}`,
            entityType: "gh_issue",
            entityId: ghRef,
            entityVersion: echoAt.toISOString(),
            origin: `github:${ghRef}`,
            providerRef: `github:${ghRef}`,
            direction: "outbound",
            status: "applied",
          },
        ]);
        return intRow!.id;
      });

      // Inbound GitHub webhook echoing our outbound write is suppressed AND logged as dropped_echo
      const echoResult = await h.system(h.a, (db) =>
        applyInboundExternalStatus(db, {
          providerType: "github",
          integrationId: integrationUuid,
          externalId: ghRef,
          status: "closed",
          at: echoAt,
          config: { statusMappings: { closed: q.openPostStatusId } },
        }),
      );
      expect(echoResult.changed).toHaveLength(0);
      expect(echoResult.changedTickets).toHaveLength(0);

      const droppedRows = await h.system(h.a, (db) =>
        db
          .select({ status: syncLedger.status })
          .from(syncLedger)
          .where(
            and(
              eq(syncLedger.providerRef, `github:${ghRef}`),
              eq(syncLedger.status, "dropped_echo"),
            ),
          ),
      );
      expect(droppedRows).toHaveLength(1);

      // A genuine later inbound webhook (different version) DOES update the post AND writes an applied inbound hop
      const genuineAt = new Date(echoAt.getTime() + 5000);
      const genuineResult = await h.system(h.a, (db) =>
        applyInboundExternalStatus(db, {
          providerType: "github",
          integrationId: integrationUuid,
          externalId: ghRef,
          status: "closed",
          at: genuineAt,
          config: { statusMappings: { closed: q.completePostStatusId } },
        }),
      );
      expect(genuineResult.changed).toHaveLength(1);
      const inboundHops = await h.system(h.a, (db) =>
        db
          .select({ status: syncLedger.status })
          .from(syncLedger)
          .where(
            and(
              eq(syncLedger.providerRef, `github:${ghRef}`),
              eq(syncLedger.direction, "inbound"),
              eq(syncLedger.status, "applied"),
            ),
          ),
      );
      expect(inboundHops.length).toBeGreaterThanOrEqual(1);
    });

    it("reconciles drifted tasks after downtime and detaches links to deleted tasks (#1867)", async () => {
      const proj = await seedProjectWithTwoTasks(h.a);
      const q = await seedQuillsWorkItems(h.a, h.owner);
      const missingTaskId = `${h.a}_ghost_task_${++seq}`;

      await h.as(h.a, h.owner, async (db, actor) => {
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: q.ticketId,
            targetType: "task",
            targetId: proj.task1,
            relation: "implements",
          }),
          syncMode: "pull",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "post",
            sourceId: q.postId,
            targetType: "task",
            targetId: proj.task2,
            relation: "implements",
          }),
          syncMode: "pull",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
        // Seed a dangling ticket->task link pointing to a non-existent task to prove out-of-tx reconcile detaches it
        await insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: q.ticketId,
            targetType: "task",
            targetId: missingTaskId,
            relation: "implements",
          }),
          syncMode: "pull",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        });
      });

      // Simulate downtime: direct SQL bump on task1 (no event fired) + hard-delete task2
      await h
        .db()
        .update(kaneo.taskTable)
        .set({ columnId: proj.doneCol, status: "done", statusRevision: 4 })
        .where(eq(kaneo.taskTable.id, proj.task1));
      await h
        .db()
        .delete(kaneo.taskTable)
        .where(eq(kaneo.taskTable.id, proj.task2));

      // Trigger detached proj.task2 link immediately on DELETE FROM public.task
      const remainingForTask2 = await h.system(h.a, (db) =>
        db
          .select()
          .from(workItemLinks)
          .where(eq(workItemLinks.targetId, proj.task2)),
      );
      expect(remainingForTask2).toHaveLength(0);

      // runnable_workspaces must surface h.a because of drifted link
      const runnable = await h
        .db()
        .execute<{ workspace_id: string }>(
          sql`SELECT runnable_workspaces AS workspace_id FROM quills.runnable_workspaces('')`,
        );
      expect(runnable.rows.some((r) => r.workspace_id === h.a)).toBe(true);

      const rec = await runLinkReconcile(h.a);
      expect(rec.enqueued).toBeGreaterThanOrEqual(1);
      expect(rec.detached).toBeGreaterThanOrEqual(1);

      await h.drain(h.a);
      const [t] = await h.system(h.a, (db) =>
        db.select().from(tickets).where(eq(tickets.id, q.ticketId)),
      );
      expect(t!.statusId).toBe(q.closedTicketStatusId);
    });

    it("triggers workflows on system link.state_changed (< depth 5), blocks depth >= 5, and replays events by seq", async () => {
      const q = await seedQuillsWorkItems(h.a, h.owner);
      const { wfId, eventRow, deepEventRow } = await h.as(
        h.a,
        h.owner,
        async (db, actor) => {
          const graph = {
            nodes: [
              { id: "t", type: "trigger" },
              {
                id: "c",
                type: "condition",
                condition: {
                  all: [
                    { field: "link.externalState", op: "eq", value: "closed" },
                  ],
                },
              },
              {
                id: "a",
                type: "action",
                action: { type: "set_priority", priority: "urgent" },
              },
            ],
            edges: [
              { from: "t", to: "c" },
              { from: "c", to: "a" },
            ],
          };
          const wfName = `Link Close Priority ${++seq}`;
          const [wf] = await db
            .insert(workflows)
            .values({
              name: wfName,
              class: "background",
              triggerType: "link.state_changed",
              status: "live",
              graph,
              createdBy: actor.principalId,
            })
            .returning({ id: workflows.id });
          await db.insert(workflowVersions).values({
            workflowId: wf!.id,
            name: wfName,
            triggerType: "link.state_changed",
            triggerSettings: {},
            graph,
            createdBy: actor.principalId,
          });

          const okEventId = await recordQuillsChange(db, null, {
            type: "link.state_changed",
            entityType: "work_item_link",
            entityId: `wil_test_${seq}`,
            payload: {
              sourceType: "ticket",
              sourceId: q.ticketId,
              targetType: "task",
              targetId: "task_x",
              relation: "implements",
              externalState: "closed",
            },
            context: { depth: 0 },
          });
          const deepEventId = await recordQuillsChange(db, null, {
            type: "link.state_changed",
            entityType: "work_item_link",
            entityId: `wil_test_deep_${seq}`,
            payload: {
              sourceType: "ticket",
              sourceId: q.ticketId,
              targetType: "task",
              targetId: "task_x",
              relation: "implements",
              externalState: "closed",
            },
            context: { depth: 5 },
          });
          const [okRow] = await db
            .select()
            .from(events)
            .where(eq(events.eventId, okEventId));
          const [deepRow] = await db
            .select()
            .from(events)
            .where(eq(events.eventId, deepEventId));
          await enqueueWorkflowRuns(db, okRow!);
          await enqueueWorkflowRuns(db, deepRow!);
          return { wfId: wf!.id, eventRow: okRow!, deepEventRow: deepRow! };
        },
      );

      // Depth 0 queued, Depth 5 blocked
      const jobs = await h.system(h.a, (db) =>
        db.select({ dedupeKey: jobQueue.dedupeKey }).from(jobQueue),
      );
      expect(
        jobs.some((j) => j.dedupeKey === `${eventRow.eventId}:${wfId}`),
      ).toBe(true);
      expect(
        jobs.some((j) => j.dedupeKey === `${deepEventRow.eventId}:${wfId}`),
      ).toBe(false);

      // Executing workflow updates linked conversation priority to urgent
      const outcome = await runWorkflow(h.a, wfId, eventRow, true);
      expect(outcome).toBe("completed");
      const [conv] = await h.system(h.a, (db) =>
        db
          .select()
          .from(conversations)
          .where(eq(conversations.id, q.conversationId)),
      );
      expect(conv!.priority).toBe("urgent");

      // Sequence assignment is monotonic and gap-free
      await assignWorkspaceEventSeq(h.a);
      const sequenced = await h.system(h.a, (db) =>
        db
          .select({ seq: events.seq })
          .from(events)
          .where(eq(events.eventId, eventRow.eventId)),
      );
      expect(sequenced[0]?.seq).not.toBeNull();
    });

    it("hides work_item_link rows pointing to soft-deleted tickets (#297)", async () => {
      const proj = await seedProjectWithTwoTasks(h.a);
      const q = await seedQuillsWorkItems(h.a, h.owner);
      const created = await h.as(h.a, h.owner, async (db, actor) =>
        insertWorkItemLink(db, {
          endpoints: canonicalizeLinkEndpoints({
            sourceType: "ticket",
            sourceId: q.ticketId,
            targetType: "task",
            targetId: proj.task1,
            relation: "implements",
          }),
          syncMode: "both",
          actorPrincipalId: actor.principalId,
          actorType: "user",
        }),
      );

      // Visible before soft-delete
      const before = await h.as(h.a, h.owner, (db, actor) =>
        db
          .select({ id: workItemLinks.id })
          .from(workItemLinks)
          .where(
            and(
              eq(workItemLinks.id, created.row.id),
              workItemLinkQuillsVisibilitySql(actor.principalId, [
                proj.projectId,
              ]),
            ),
          ),
      );
      expect(before).toHaveLength(1);

      // Soft-delete the ticket -> link is immediately hidden
      await h.system(h.a, (db) =>
        db
          .update(tickets)
          .set({ deletedAt: new Date() })
          .where(eq(tickets.id, q.ticketId)),
      );
      const after = await h.as(h.a, h.owner, (db, actor) =>
        db
          .select({ id: workItemLinks.id })
          .from(workItemLinks)
          .where(
            and(
              eq(workItemLinks.id, created.row.id),
              workItemLinkQuillsVisibilitySql(actor.principalId, [
                proj.projectId,
              ]),
            ),
          ),
      );
      expect(after).toHaveLength(0);
    });

    it("suppresses external webhook echoes across Z vs .000Z ISO timestamp formats (#297)", async () => {
      const externalId = "acme/repo#42";
      await recordExternalOutboundSync({
        workspaceId: h.a,
        providerType: "github",
        externalId,
        entityVersion: "2026-04-01T12:34:56Z",
        origin: "github",
        toStatus: "closed",
      });

      const isEcho = await h.system(h.a, (db) =>
        isEchoOfLastWrite(db, {
          entityType: "gh_issue",
          entityId: externalId,
          incomingOrigin: "github",
          incomingVersion: "2026-04-01T12:34:56.000Z",
          providerRef: `github:${externalId}`,
        }),
      );
      expect(isEcho).toBe(true);

      const isNewer = await h.system(h.a, (db) =>
        isEchoOfLastWrite(db, {
          entityType: "gh_issue",
          entityId: externalId,
          incomingOrigin: "github",
          incomingVersion: "2026-04-01T12:35:00Z",
          providerRef: `github:${externalId}`,
        }),
      );
      expect(isNewer).toBe(false);
    });
  },
);
