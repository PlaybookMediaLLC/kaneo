import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { type TypeId, isValidTypeId } from "@kaneo/ids";
import type { z } from "zod";
import {
  withQuillsSystemWorkspace,
  withQuillsWorkspace,
  type Database,
  type QuillsActor,
} from "../../database/quills/client";
import { conversations } from "../../database/quills/schema/conversation";
import type { EventRow } from "../../database/quills/schema/events";
import { hookDeliveries } from "../../database/quills/schema/hook-deliveries";
import {
  workflowRunEvents,
  workflowRuns,
  workflows,
} from "../../database/quills/schema/workflows";
import { recordQuillsChange, type changeSchema } from "../events";
import { memberUserIds, teammateMayAct } from "../framework/platform-reads";
import { enqueueQuillsJob } from "../jobs/queue";
import { findConversation } from "../support/conversation-model";
import {
  assignAgent,
  assignTeam,
  attachTag,
  requireClosable,
  resolveAssignee,
  resolveLiveTag,
  resolveTeam,
  setPriority,
  setStatus,
  snooze,
} from "../support/conversation-ops";
import { walk } from "./graph";
import {
  LINK_TRIGGERS,
  MAX_WORKFLOW_DEPTH,
  linkContextOf,
  resolveWorkflowRunTarget,
} from "./link-subject";
import {
  actingPrincipal,
  loadContext,
  TRIGGERS,
  type WorkflowAction,
} from "./model";

/**
 * Workflow engine. Actor model: a run acts as the teammate who authored the workflow's newest
 * version (who published it, or last changed it while live). Before each run that teammate's
 * CURRENT Kaneo role must grant quills:update, the action every workflow action needs on its
 * route; a removed, banned or downgraded teammate makes the run fail as denied. The actions then
 * run in that teammate's own scoped transaction (withQuillsWorkspace re-checks the membership)
 * through the conversation domain code the routes use. Nothing runs through a system scope.
 */

type Event = Pick<
  EventRow,
  "eventId" | "type" | "entityType" | "entityId" | "payload"
> & { context?: EventRow["context"] };
type Change = {
  type: z.input<typeof changeSchema>["type"];
  payload: Record<string, string>;
};
export type RunOutcome =
  | "skipped"
  | "duplicate"
  | "no_actions"
  | "completed"
  | "denied"
  | "failed";

const payloadOf = (event: Pick<Event, "payload">) =>
  event.payload as Record<string, string | undefined>;
const contextOf = (event: Pick<Event, "context">) =>
  (event.context ?? {}) as { depth?: number; private?: boolean };
/** Whether a stored graph can assign a teammate, so the run needs the member roster. */
const assigns = (graph: unknown) =>
  JSON.stringify(graph).includes('"assign_agent"');

/**
 * Queues the runs an event starts, in run order: every live workflow on its trigger, or the one
 * workflow a teammate asked to run. Call it inside the fan-out transaction; deduplication keys
 * make a repeat queue nothing. System events are blocked for conversation/message triggers and
 * allowed specifically for `link.*` triggers when `depth < 5` and non-private (#297).
 */
export async function enqueueWorkflowRuns(
  db: Database,
  event: Event & Pick<EventRow, "actorType">,
) {
  const ctx = contextOf(event);
  if (payloadOf(event).workflowRunId || ctx.private === true) return;
  const isLinkEvent = LINK_TRIGGERS.has(event.type);
  if (
    event.actorType === "system" &&
    (!isLinkEvent || (ctx.depth ?? 0) >= MAX_WORKFLOW_DEPTH)
  ) {
    return;
  }
  const ids =
    event.type === "workflow.run_requested"
      ? [event.entityId]
      : (TRIGGERS as readonly string[]).includes(event.type)
        ? (
            await db
              .select({ id: workflows.id })
              .from(workflows)
              .where(
                and(
                  eq(workflows.triggerType, event.type),
                  eq(workflows.status, "live"),
                  isNull(workflows.deletedAt),
                ),
              )
              .orderBy(asc(workflows.sortOrder), asc(workflows.createdAt))
              // ponytail: 100 workflows per trigger; raise it if a workspace builds more.
              .limit(100)
          ).map((row) => row.id)
        : [];
  for (const workflowId of ids)
    await enqueueQuillsJob(
      db,
      "quills.workflow",
      { eventId: event.eventId, workflowId },
      `${event.eventId}:${workflowId}`,
      3,
    );
}

/** The conversation an event names, and the message when it is about one. */
function subjectOf(event: Event) {
  const conversationId = (
    event.entityType === "conversation"
      ? event.entityId
      : payloadOf(event).conversationId
  ) as TypeId<"conversation"> | undefined;
  const first = payloadOf(event).messageId;
  const messageId =
    event.type === "conversation.created" &&
    typeof first === "string" &&
    isValidTypeId(first, "conversation_msg")
      ? (first as TypeId<"conversation_msg">)
      : event.entityType === "conversation_message"
        ? (event.entityId as TypeId<"conversation_msg">)
        : undefined;
  return { conversationId, messageId };
}

/** Applies one action through the route's domain code. Returns the change to record, or false. */
async function apply(
  db: Database,
  actor: QuillsActor,
  members: readonly string[],
  conversationId: TypeId<"conversation">,
  action: WorkflowAction,
): Promise<Change | false> {
  const conversation = await findConversation(db, conversationId, true);
  if (conversation.visibility === "private") return false;
  const status = (value: string) => ({
    type: "conversation.status_changed" as const,
    payload: { status: value },
  });
  switch (action.type) {
    case "assign_agent": {
      const assignee = await resolveAssignee(
        db,
        actor,
        members,
        action.principalId,
      );
      return (
        (await assignAgent(db, actor, conversation, assignee)) && {
          type: "conversation.assigned",
          payload: { field: "agent", cleared: "false" },
        }
      );
    }
    case "assign_team": {
      const team = await resolveTeam(db, action.teamId);
      return (
        (await assignTeam(db, actor, conversation, team)) && {
          type: "conversation.assigned",
          payload: { field: "team", cleared: "false" },
        }
      );
    }
    case "add_tag": {
      const tagId = await resolveLiveTag(db, action.tagId);
      return (
        (await attachTag(db, conversation, tagId)) && {
          type: "conversation.tags_changed",
          payload: {},
        }
      );
    }
    case "set_priority":
      return (
        (await setPriority(db, actor, conversation, action.priority)) && {
          type: "conversation.priority_changed",
          payload: { priority: action.priority },
        }
      );
    case "snooze": {
      const until = new Date(Date.now() + action.seconds * 1000);
      return (
        (await snooze(db, actor, conversation, until)) && status("snoozed")
      );
    }
    case "close":
      if (conversation.status !== "closed")
        await requireClosable(db, conversation);
      return (await setStatus(db, conversation, "closed")) && status("closed");
    case "reopen":
      return (await setStatus(db, conversation, "open")) && status("open");
  }
}

/** Claims the run's ledger key in this transaction. False: an earlier attempt already settled it. */
async function claim(db: Database, key: string) {
  const rows = await db
    .insert(hookDeliveries)
    .values({ jobId: key, hookType: "workflow", outcome: "completed" })
    .onConflictDoNothing()
    .returning({ key: hookDeliveries.jobId });
  return rows.length > 0;
}

/** Records a run that did nothing: `denied` (the acting teammate may not act) or `failed`. */
async function recordStopped(
  workspaceId: string,
  key: string,
  run: {
    eventId: string;
    workflowId: TypeId<"workflow">;
    conversationId?: TypeId<"conversation">;
  },
  kind: "denied" | "failed",
) {
  await withQuillsSystemWorkspace(workspaceId, async (db) => {
    if (!(await claim(db, key))) return;
    const [conversation] = run.conversationId
      ? await db
          .select({ id: conversations.id })
          .from(conversations)
          .where(eq(conversations.id, run.conversationId))
      : [];
    const [row] = await db
      .insert(workflowRuns)
      .values({
        workflowId: run.workflowId,
        conversationId: conversation?.id ?? null,
        state: "interrupted",
        cursor: { eventId: run.eventId },
        endedAt: new Date(),
      })
      .returning({ id: workflowRuns.id });
    await db.insert(workflowRunEvents).values(
      ["started", kind].map((eventKind) => ({
        runId: row!.id,
        workflowId: run.workflowId,
        kind: eventKind,
        at: sql`clock_timestamp()`,
      })),
    );
  });
  return kind;
}

/**
 * Runs one workflow for one event, once. A retry after a crash finds the ledger key that the
 * committed attempt wrote and does nothing. A 404 or 409 from an action (a removed teammate,
 * an archived tag, a required attribute) rolls back every action and records a failed run.
 * Other errors propagate, so the job retries; the last attempt records a failed run first.
 */
export async function runWorkflow(
  workspaceId: string,
  workflowId: TypeId<"workflow">,
  event: Event,
  lastAttempt: boolean,
): Promise<RunOutcome> {
  const { conversationId: initialConvId, messageId } = subjectOf(event);
  const isLinkEvent = LINK_TRIGGERS.has(event.type);
  if (!initialConvId && !isLinkEvent) return "skipped";
  const key = `workflow:${event.eventId}:${workflowId}`;
  const target = await withQuillsSystemWorkspace(workspaceId, (db) =>
    resolveWorkflowRunTarget(db, workflowId, event, initialConvId, isLinkEvent),
  );
  if (!target) return "skipped";
  const { conversationId } = target;
  const run = { eventId: event.eventId, workflowId, conversationId };
  if (
    !target.userId ||
    !(await teammateMayAct(workspaceId, target.userId, "update"))
  )
    return recordStopped(workspaceId, key, run, "denied");
  const members = target.assigns ? await memberUserIds(workspaceId) : [];
  const nextDepth = (contextOf(event).depth ?? 0) + 1;
  const linkCtx = linkContextOf(event);
  try {
    return await withQuillsWorkspace(
      { workspaceId, userId: target.userId },
      async (db, teammate): Promise<RunOutcome> => {
        const [workflow] = await db
          .select({ graph: workflows.graph })
          .from(workflows)
          .where(
            and(
              eq(workflows.id, workflowId),
              eq(workflows.status, "live"),
              isNull(workflows.deletedAt),
            ),
          );
        if (!workflow) return "skipped";
        // Edited since the check (another acting teammate, or the roster is now needed): retry.
        if (
          (await actingPrincipal(db, workflowId)) !== teammate.principalId ||
          assigns(workflow.graph) !== target.assigns
        )
          throw new Error("The workflow changed during the run");
        const plan = async (lock: boolean) => {
          const conversation = await findConversation(db, conversationId, lock);
          const baseCtx = await loadContext(db, conversation, messageId);
          return walk(workflow.graph, { ...baseCtx, link: linkCtx });
        };
        if (!(await plan(false)).actions.length) return "no_actions";
        if (!(await claim(db, key))) return "duplicate";
        const { actions, status } = await plan(true);
        if (!actions.length) return "no_actions";
        const [row] = await db
          .insert(workflowRuns)
          .values({
            workflowId,
            conversationId,
            state: "done",
            cursor: { eventId: event.eventId },
            endedAt: new Date(),
          })
          .returning({ id: workflowRuns.id });
        const kinds = ["started"];
        for (const action of actions) {
          const change = await apply(
            db,
            teammate,
            members,
            conversationId,
            action,
          );
          kinds.push(`${change ? "action" : "unchanged"}:${action.type}`);
          if (change)
            await recordQuillsChange(db, teammate, {
              type: change.type,
              entityType: "conversation",
              entityId: conversationId,
              payload: { ...change.payload, workflowRunId: row!.id },
              context: { depth: nextDepth },
            });
        }
        kinds.push(status);
        await db.insert(workflowRunEvents).values(
          kinds.map((kind) => ({
            runId: row!.id,
            workflowId,
            kind,
            at: sql`clock_timestamp()`,
          })),
        );
        return "completed";
      },
    );
  } catch (error) {
    if (error instanceof HTTPException || lastAttempt)
      await recordStopped(workspaceId, key, run, "failed");
    if (error instanceof HTTPException) return "failed";
    throw error;
  }
}
