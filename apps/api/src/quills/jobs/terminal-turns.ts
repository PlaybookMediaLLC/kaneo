import { and, eq, inArray, notExists, ne } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import { events } from "../../database/quills/schema/events";
import { jobQueue } from "../../database/quills/schema/job-queue";
import { abandonTurns } from "../assistant/engine/turn-failure";

// An outbox delivery can fail after it dispatched the AI job. In that case only the AI job owns the turn.
export async function failTerminalTurns(db: Database, eventIds: string[]) {
  const turns = await db
    .select({ messageId: events.entityId })
    .from(events)
    .where(
      and(
        inArray(events.eventId, eventIds),
        eq(events.type, "assistant.turn_requested"),
        notExists(
          db
            .select({ id: jobQueue.id })
            .from(jobQueue)
            .where(
              and(
                eq(jobQueue.dedupeKey, events.eventId),
                eq(jobQueue.queue, "quills.ai"),
                ne(jobQueue.status, "failed"),
              ),
            ),
        ),
      ),
    );
  await abandonTurns(
    db,
    turns.map((row) => row.messageId),
  );
}
