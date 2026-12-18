// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { eq, sql, type SQL, type AnyColumn } from "drizzle-orm";
import { conversations } from "../../database/quills/schema/conversation";
import type { ListFilters } from "./conversation-list";
const rank = sql`(case ${conversations.priority} when 'urgent' then 4 when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end)`;
// ponytail: the coalesce keeps "nobody waiting" last without a NULLS LAST keyset; it skips the waiting index.
const waiting = sql`coalesce(${conversations.waitingSince}, 'infinity'::timestamptz)`;
export const sorts: Record<
  ListFilters["sort"],
  { keys: (AnyColumn | SQL)[]; ascending: boolean }
> = {
  recent: {
    keys: [conversations.lastMessageAt, conversations.id],
    ascending: false,
  },
  oldest: {
    keys: [conversations.lastMessageAt, conversations.id],
    ascending: true,
  },
  created: {
    keys: [conversations.createdAt, conversations.id],
    ascending: false,
  },
  waiting: { keys: [waiting, conversations.id], ascending: true },
  priority: {
    keys: [rank, conversations.lastMessageAt, conversations.id],
    ascending: false,
  },
};

/** Rows strictly after the cursor row in the sort's order. The cursor row is compared in SQL, so sub-millisecond times stay exact. */
export const afterCursor = (
  sort: ListFilters["sort"],
  cursor: NonNullable<ListFilters["cursor"]>,
) => {
  const { keys, ascending } = sorts[sort];
  const list = sql.join(keys, sql`, `);
  return sql`(${list}) ${ascending ? sql`>` : sql`<`} (select ${list} from ${conversations} where ${eq(conversations.id, cursor)})`;
};
